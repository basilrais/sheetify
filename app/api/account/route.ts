import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const AccountUpdateSchema = z.object({
  full_name: z.string().trim().max(120).nullable().optional(),
  study_focus: z.string().trim().max(120).nullable().optional(),
});

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = AccountUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile values" }, { status: 400 });
  }

  const fullName =
    parsed.data.full_name === undefined
      ? undefined
      : parsed.data.full_name
      ? parsed.data.full_name
      : null;

  const studyFocus =
    parsed.data.study_focus === undefined
      ? undefined
      : parsed.data.study_focus
      ? parsed.data.study_focus
      : null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .update({
      ...(fullName !== undefined ? { full_name: fullName } : {}),
      ...(studyFocus !== undefined ? { study_focus: studyFocus } : {}),
    })
    .eq("id", user.id)
    .select("*")
    .single();

  if (error || !profile) {
    return NextResponse.json({ error: "Could not save profile changes" }, { status: 500 });
  }

  return NextResponse.json({ profile });
}
