import { revalidatePath } from "next/cache";
import { type NextRequest } from "next/server";
import { createRouteSupabaseClient, resolveRequestOrigin } from "@/lib/supabase/route-client";

export async function POST(request: NextRequest) {
  const { supabase, redirectWithCookies } = createRouteSupabaseClient(request);
  const { data: claimsData } = await supabase.auth.getClaims();

  if (claimsData?.claims) {
    await supabase.auth.signOut({ scope: "local" });
  }

  revalidatePath("/", "layout");
  const origin = resolveRequestOrigin(request);
  return redirectWithCookies(`${origin}/login`, 302);
}
