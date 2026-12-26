import { type NextRequest } from "next/server";
import { z } from "zod";
import { createRouteSupabaseClient, resolveRequestOrigin } from "@/lib/supabase/route-client";
import { resolveSafeNextPath } from "@/lib/safe-redirect";

const ResendSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  next: z.string().optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = ResendSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message || "Invalid email address." },
      { status: 400 }
    );
  }

  const { supabase, jsonWithCookies } = createRouteSupabaseClient(request);
  const { email, next } = parsed.data;
  const origin = resolveRequestOrigin(request);
  const safeNext = resolveSafeNextPath(next ?? null, origin, "/dashboard");
  const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo },
  });

  if (error) {
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 400;
    return jsonWithCookies(
      {
        error: error.message,
        code: (error as { code?: string }).code || "resend_error",
      },
      { status }
    );
  }

  return jsonWithCookies({
    ok: true,
    message: `Confirmation email resent to ${email}. Check your inbox (and spam folder).`,
  });
}
