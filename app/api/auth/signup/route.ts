import { type NextRequest } from "next/server";
import { z } from "zod";
import { createRouteSupabaseClient, resolveRequestOrigin } from "@/lib/supabase/route-client";
import { resolveSafeNextPath } from "@/lib/safe-redirect";

const SignupSchema = z.object({
  fullName: z.string().trim().max(120).optional(),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  next: z.string().optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = SignupSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message || "Invalid sign-up details." },
      { status: 400 }
    );
  }

  const { supabase, jsonWithCookies } = createRouteSupabaseClient(request);
  const { fullName, email, password, next } = parsed.data;
  const origin = resolveRequestOrigin(request);
  const safeNext = resolveSafeNextPath(next ?? null, origin, "/dashboard");
  const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: fullName ? { full_name: fullName } : undefined,
    },
  });

  if (error) {
    const code = (error as { code?: string }).code || "signup_error";
    const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 400;
    return jsonWithCookies(
      {
        error: error.message,
        code,
      },
      { status }
    );
  }

  // Supabase returns identities: [] when the email is already registered and confirmation is enabled
  const alreadyExists =
    Array.isArray(data.user?.identities) && data.user.identities.length === 0;

  if (alreadyExists) {
    return jsonWithCookies(
      {
        error:
          "An account with this email already exists. Try signing in instead, or resend the confirmation email if you haven't confirmed yet.",
        code: "user_already_exists",
      },
      { status: 409 }
    );
  }

  if (data.session) {
    return jsonWithCookies(
      {
        ok: true,
        needsConfirmation: false,
        redirectTo: safeNext,
        user: {
          id: data.user?.id ?? null,
          email: data.user?.email ?? email,
        },
      },
      { status: 201 }
    );
  }

  return jsonWithCookies(
    {
      ok: true,
      needsConfirmation: true,
      message: `Account created! Check ${email} for your confirmation link to finish signing in.`,
    },
    { status: 201 }
  );
}
