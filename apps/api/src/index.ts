import { cors } from '@elysiajs/cors';
import { Elysia } from 'elysia';
import { rateLimit } from 'elysia-rate-limit';
import { authModule } from './modules/auth';
import { CandidateService, candidateModule } from './modules/candidate';
import { FeedbackService, feedbackModule } from './modules/feedback';
import { KioskService, kioskModule } from './modules/kiosk';
import { QRService, qrModule } from './modules/qr';
import { UserService, userModule } from './modules/user';
import { SessionService, sessionModule } from './modules/voting-session';
import { errorMiddleware } from './shared/middlewares/error.middleware';

const app = new Elysia({ prefix: '/api' })
  .use(
    cors({
      origin: [
        process.env.FRONTEND_URL || 'http://localhost:3000',
        process.env.SCANNER_URL || 'http://localhost:3002',
      ],
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Scanner-Secret', 'Cookie'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    })
  )
  .use(
    rateLimit({
      duration: 60 * 1000,
      max: 100,
      responseCode: 429,
      responseMessage: 'Too many requests. Please try again later.',
    })
  )
  .get('/health', () => ({ status: 'ok', timestamp: new Date().toISOString() }))
  .use(errorMiddleware)
  .use(authModule)
  .use(qrModule(new QRService()))
  .use(candidateModule(new CandidateService()))
  .use(sessionModule(new SessionService()))
  .use(kioskModule(new KioskService()))
  .use(userModule(new UserService()))
  .use(feedbackModule(new FeedbackService()))
  .listen(process.env.PORT || 3001);

console.log(
  `🦊 Elysia Modular Monolith running at http://${app.server?.hostname}:${app.server?.port}`
);

// EXPORT TYPE FOR EDEN TREATY CONSUMPTION
export type App = typeof app;
