import { createServerClient } from "@supabase/auth-helpers-nextjs";
import { NextResponse, type NextRequest } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const publicRoutes = ["/", "/auth", "/auth/callback", "/help"] as const;
const publicApiPrefixes = ["/api/webhooks/mt4", "/api/webhooks/mt5", "/api/webhooks/tradingview"] as const;
const protectedRoutePrefixes = [
  "/dashboard",
  "/journal",
  "/analytics",
  "/import",
  "/connections",
  "/trades",
  "/settings",
  "/api/trades",
  "/api/analytics",
  "/api/ai",
  "/api/connections",
  "/api/broker-connections",
] as const;

function matchesPath(pathname: string, target: string): boolean {
  return pathname === target || pathname.startsWith(`${target}/`);
}

export async function middleware(req: NextRequest) {
  try {
    const pathname = req.nextUrl.pathname;
    const isPublicApi = publicApiPrefixes.some((prefix) => matchesPath(pathname, prefix));
    if (isPublicApi) {
      return NextResponse.next();
    }

    const isHomeRoute = pathname === "/";
    const isAuthRoute = pathname === "/auth";
    const isProtectedRoute = protectedRoutePrefixes.some((route) => matchesPath(pathname, route));
    const isPublicRoute = publicRoutes.some((route) => matchesPath(pathname, route));

    // Keep home and other public routes accessible to everyone.
    if (isHomeRoute || (!isAuthRoute && !isProtectedRoute)) {
      return NextResponse.next();
    }

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.next();
    }

    const res = NextResponse.next();
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
          cookiesToSet.forEach(({ name, value, options }) => {
            res.cookies.set(name, value, options);
          });
        },
      },
    });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (isProtectedRoute && !session) {
      const redirectUrl = req.nextUrl.clone();
      redirectUrl.pathname = "/auth";
      redirectUrl.searchParams.set("redirectedFrom", pathname);
      return NextResponse.redirect(redirectUrl);
    }

    if (isAuthRoute && session) {
      const redirectUrl = req.nextUrl.clone();
      redirectUrl.pathname = "/dashboard";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }

    if (!isPublicRoute && !isProtectedRoute) {
      return res;
    }

    return res;
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    "/",
    "/auth",
    "/auth/callback",
    "/help",
    "/dashboard/:path*",
    "/journal/:path*",
    "/analytics/:path*",
    "/import/:path*",
    "/connections/:path*",
    "/trades/:path*",
    "/settings/:path*",
    "/api/trades/:path*",
    "/api/analytics/:path*",
    "/api/ai/:path*",
    "/api/connections/:path*",
    "/api/broker-connections/:path*",
    "/api/webhooks/mt4/:path*",
    "/api/webhooks/mt5/:path*",
    "/api/webhooks/tradingview/:path*",
  ],
};
