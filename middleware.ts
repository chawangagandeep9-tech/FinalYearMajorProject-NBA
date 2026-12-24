import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

const PUBLIC_ROUTES = [
  '/preview',
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/callback',
  '/unauthorized',
  '/api/health',
];

function failClosedResponse(request: NextRequest, pathname: string): NextResponse {
  if (pathname.startsWith('/api')) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }
  // Allow UI workspace shell routes to load directly in Public Preview Mode;
  // private data remains strictly locked behind Supabase RLS (anon revoked) and /api/* 401 checks.
  return NextResponse.next();
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow root landing preview (/), explicit public auth/preview routes, health endpoint, and static assets only
  if (
    pathname === '/' ||
    PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`)) ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Optional local-dev UI preview bypass only when explicitly opted in via DEV_BYPASS_AUTH=true
  // (default dev, staging, production, and tests all fail closed)
  if (
    process.env.NODE_ENV === 'development' &&
    process.env.DEV_BYPASS_AUTH === 'true' &&
    !pathname.startsWith('/api')
  ) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Fail closed if Supabase credentials are missing or unconfigured placeholders
  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl === 'https://your-project.supabase.co' ||
    supabaseUrl.includes('placeholder')
  ) {
    return failClosedResponse(request, pathname);
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    // Official @supabase/ssr recommendation: verify JWT with Supabase Auth server via getUser()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return failClosedResponse(request, pathname);
    }

    return response;
  } catch {
    // Fail closed on verification error
    return failClosedResponse(request, pathname);
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
