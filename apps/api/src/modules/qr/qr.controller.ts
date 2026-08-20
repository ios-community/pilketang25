import { Elysia, t } from 'elysia';
import { authGuard } from '../../shared/middlewares/auth.guard';
import { errorMiddleware } from '../../shared/middlewares/error.middleware';
import type { SuccessResponse } from '../../shared/types/custom_types';
import type { GenerateQRResult, QRService, SimpleQRResult } from './qr.service';
import { type QRStatusEvent, qrEventEmitter } from './qr.service';

export const qrModule = (service: QRService) =>
  new Elysia({ prefix: '/qr' })
    .use(errorMiddleware)
    .use(authGuard)
    .post(
      '/generate',
      async ({ user, set }): Promise<SuccessResponse<SimpleQRResult>> => {
        const result = await service.generateSimpleQR(user.id);
        set.status = 200;
        return { code: 200, message: 'Generate QR successful', result };
      },
      {
        detail: {
          tags: ['QR'],
          description: 'Generate QR token for authenticated user (auto-detect active session)',
        },
      }
    )
    .post(
      '/generate-qr',
      async ({ user, body, set }): Promise<SuccessResponse<GenerateQRResult>> => {
        const result = await service.generateQR(user.id, body.sessionId);
        set.status = 200;
        return { code: 200, message: 'Generate QR successful', result };
      },
      {
        body: t.Object({ sessionId: t.String() }),
        detail: { tags: ['QR'], description: 'Generate QR code for specific session' },
      }
    )
    .get(
      '/status/:token',
      async ({
        params,
        set,
      }): Promise<SuccessResponse<{ isUsed: boolean; isExpired: boolean }>> => {
        const result = await service.getQRStatus(params.token);
        set.status = 200;
        return { code: 200, message: 'QR status retrieved successfully', result };
      },
      {
        params: t.Object({ token: t.String() }),
        detail: { tags: ['QR'], description: 'Check if QR code has been used' },
      }
    )
    .get(
      '/stream/:token',
      async ({ params, set }) => {
        set.headers['Content-Type'] = 'text/event-stream';
        set.headers['Cache-Control'] = 'no-cache';
        set.headers.Connection = 'keep-alive';

        const encoder = new TextEncoder();

        const stream = new ReadableStream({
          start(controller) {
            // Send initial status
            const sendEvent = async () => {
              try {
                const status = await service.getQRStatus(params.token);
                const event: QRStatusEvent = {
                  token: params.token,
                  isUsed: status.isUsed,
                  isExpired: status.isExpired,
                  timestamp: new Date(),
                };
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
              } catch {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ error: 'QR not found' })}\n\n`)
                );
                controller.close();
              }
            };

            sendEvent();

            // Subscribe to QR status changes
            const unsubscribe = qrEventEmitter.subscribe(params.token, (event) => {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
              if (event.isUsed) {
                controller.close();
                unsubscribe();
              }
            });

            // Send heartbeat every 15 seconds
            const heartbeat = setInterval(async () => {
              try {
                const status = await service.getQRStatus(params.token);
                const event: QRStatusEvent = {
                  token: params.token,
                  isUsed: status.isUsed,
                  isExpired: status.isExpired,
                  timestamp: new Date(),
                };
                controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
                if (status.isUsed || status.isExpired) {
                  clearInterval(heartbeat);
                  unsubscribe();
                  controller.close();
                }
              } catch {
                clearInterval(heartbeat);
                unsubscribe();
                controller.close();
              }
            }, 15000);

            // Cleanup on close
            return () => {
              clearInterval(heartbeat);
              unsubscribe();
            };
          },
        });

        return new Response(stream, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          },
        });
      },
      {
        params: t.Object({ token: t.String() }),
        detail: { tags: ['QR'], description: 'SSE stream for real-time QR status updates' },
      }
    );
