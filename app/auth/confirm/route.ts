import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest } from "next/server";
import { createRouteSupabaseClient, resolveRequestOrigin } from "@/lib/supabase/route-client";
import { resolveSafeNextPath } from "@/lib/safe-redirect";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = resolveRequestOrigin(request);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = resolveSafeNextPath(searchParams.get("next"), origin, "/dashboard");

  const { supabase, redirectWithCookies } = createRouteSupabaseClient(request);

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return redirectWithCookies(`${origin}${next}`, 302);
    }
  }

  return redirectWithCookies(`${origin}/auth/auth-code-error`, 302);
}
