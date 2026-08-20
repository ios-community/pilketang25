import { type NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

async function proxyRequest(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  const pathString = resolvedParams.path.join('/');
  const url = new URL(request.url);
  const targetUrl = `${BACKEND_URL}/api/${pathString}${url.search}`;

  const token = request.cookies.get('token')?.value;
  const refreshToken = request.cookies.get('refresh_token_cookie')?.value;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'host' && key.toLowerCase() !== 'cookie') {
      headers.set(key, value);
    }
  });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (refreshToken) headers.set('Cookie', `refresh_token_cookie=${refreshToken}`);

  const body =
    request.method !== 'GET' && request.method !== 'HEAD' ? await request.arrayBuffer() : undefined;

  let response = await fetch(targetUrl, {
    method: request.method,
    headers,
    body,
    cache: 'no-store',
  });

  if (
    response.status === 401 &&
    !pathString.includes('auth/refresh') &&
    !pathString.includes('auth/google')
  ) {
    const newAccessToken = await tryRefreshToken(refreshToken);
    if (newAccessToken) {
      headers.set('Authorization', `Bearer ${newAccessToken}`);
      response = await fetch(targetUrl, {
        method: request.method,
        headers,
        body,
        cache: 'no-store',
      });
    }
  }

  const responseHeaders = new Headers(response.headers);
  const nextResponse = new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });

  const setCookie = response.headers.get('set-cookie');
  if (setCookie) nextResponse.headers.set('set-cookie', setCookie);

  return nextResponse;
}

async function tryRefreshToken(refreshToken: string | undefined): Promise<string | null> {
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${BACKEND_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `refresh_token_cookie=${refreshToken}`,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.result?.access_token || null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}
export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}
export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}
export async function OPTIONS(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(request, context);
}
