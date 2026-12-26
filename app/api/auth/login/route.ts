import { type NextRequest } from "next/server";
import { z } from "zod";
import { createRouteSupabaseClient } from "@/lib/supabase/route-client";
import { resolveSafeNextPath } from "@/lib/safe-redirect";

const LoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  next: z.string().optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message || "Invalid email or password." },
      { status: 400 }
    );
  }

  const { supabase, jsonWithCookies } = createRouteSupabaseClient(request);
  const { email, password, next } = parsed.data;
  const safeNext = resolveSafeNextPath(next ?? null, request.nextUrl.origin, "/dashboard");

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const msgLower = error.message.toLowerCase();
    const isUnconfirmed =
      msgLower.includes("email not confirmed") ||
      (error as { code?: string }).code === "email_not_confirmed";

    return jsonWithCookies(
      {
        error: isUnconfirmed
          ? "Your email address has not been confirmed yet. Check your inbox or click Resend confirmation below."
          : error.message,
        code: isUnconfirmed ? "email_not_confirmed" : (error as { code?: string }).code || "auth_error",
      },
      { status: isUnconfirmed ? 403 : 401 }
    );
  }

  return jsonWithCookies({
    ok: true,
    redirectTo: safeNext,
    user: {
      id: data.user.id,
      email: data.user.email ?? null,
    },
  });
}
