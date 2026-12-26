import { type NextRequest } from "next/server";
import { z } from "zod";
import { createRouteSupabaseClient, resolveRequestOrigin } from "@/lib/supabase/route-client";
import { resolveSafeNextPath } from "@/lib/safe-redirect";

const OAuthSchema = z.object({
  provider: z.enum(["google"]),
  next: z.string().optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = OAuthSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Unsupported OAuth provider." }, { status: 400 });
  }

  const { supabase, jsonWithCookies } = createRouteSupabaseClient(request);
  const origin = resolveRequestOrigin(request);
  const safeNext = resolveSafeNextPath(parsed.data.next ?? null, origin, "/dashboard");
  const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: parsed.data.provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error || !data?.url) {
    const msg = error?.message || "Could not start Google sign-in.";
    const notEnabled = msg.toLowerCase().includes("provider is not enabled");
    return jsonWithCookies(
      {
        error: notEnabled
          ? "Google OAuth is not enabled yet in Supabase Dashboard (Authentication → Providers → Google). Use Email & Password or Magic Link below."
          : msg,
        code: notEnabled ? "provider_not_enabled" : "oauth_error",
      },
      { status: 400 }
    );
  }

  return jsonWithCookies({ ok: true, url: data.url });
}
