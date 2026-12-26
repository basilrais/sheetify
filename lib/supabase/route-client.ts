import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

/**
 * Creates a Supabase server client bound directly to an outgoing NextResponse
 * so Route Handlers can reliably forward all Set-Cookie and anti-cache headers.
 */
export function createRouteSupabaseClient(request: NextRequest) {
  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];
  const cacheHeaders: Record<string, string> = {
    "Cache-Control": "private, no-store, max-age=0",
  };

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach((cookie) => pendingCookies.push(cookie));
          if (headers) {
            Object.entries(headers).forEach(([key, value]) => {
              cacheHeaders[key] = value;
            });
          }
        },
      },
    }
  );

  function applyToResponse(response: NextResponse): NextResponse {
    pendingCookies.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2]);
    });
    Object.entries(cacheHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    return response;
  }

  function jsonWithCookies(body: unknown, init?: ResponseInit): NextResponse {
    return applyToResponse(NextResponse.json(body, init));
  }

  function redirectWithCookies(url: string | URL, status = 307): NextResponse {
    return applyToResponse(NextResponse.redirect(url, { status }));
  }

  return { supabase, jsonWithCookies, redirectWithCookies };
}

export function resolveRequestOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return request.nextUrl.origin;
}
