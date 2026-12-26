import { type NextRequest } from "next/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route-client";

export async function GET(request: NextRequest) {
  const { supabase, jsonWithCookies } = createRouteSupabaseClient(request);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return jsonWithCookies({ authenticated: false, user: null }, { status: 200 });
  }

  return jsonWithCookies(
    {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email ?? null,
      },
    },
    { status: 200 }
  );
}
