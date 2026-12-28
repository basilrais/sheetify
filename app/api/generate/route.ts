import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_GEMINI_MODEL,
  GeminiConfigError,
  GeminiUpstreamError,
  generateStudySheetFromFile,
} from "@/lib/gemini";
import {
  MAX_UPLOAD_BYTES,
  resolveMimeType,
  verifyFileMagicBytes,
} from "@/lib/study-sheet-schema";
import {
  formatRetryAfterMessage,
  getClientIp,
  ipGenerationLimiter,
} from "@/lib/rate-limit";
import { mapStudySheetRow } from "@/lib/data/sheets";
import type { Json } from "@/types/database";

export const maxDuration = 60;

const MULTIPART_OVERHEAD_ALLOWANCE = 262_144; // 256 KB headroom for multipart boundaries/headers

const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.")
  .max(254, "Email address is too long.");

interface QuotaRpcResult {
  allowed: boolean;
  reason: "monthly_limit_reached" | "rate_limited" | null;
  plan_tier: "free" | "pro";
  used: number;
  limit: number;
}

export async function POST(request: Request) {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_ALLOWANCE
    ) {
      return NextResponse.json(
        { error: "File is too large. Please upload an image or PDF up to 10 MB." },
        { status: 413 }
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Could not read your uploaded file. Please try again." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please choose a photo or PDF of your notes." },
      { status: 400 }
    );
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: "The selected file is empty." }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      {
        error: `File is too large (${(file.size / (1024 * 1024)).toFixed(
          1
        )} MB). Please upload an image or PDF up to 10 MB.`,
      },
      { status: 413 }
    );
  }

  const mimeType = resolveMimeType(file.name, file.type);
  if (!mimeType) {
    return NextResponse.json(
      { error: "Unsupported file format. Please upload an image or PDF." },
      { status: 415 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "File is too large. Please upload an image or PDF up to 10 MB." },
      { status: 413 }
    );
  }

  if (!verifyFileMagicBytes(buffer, mimeType)) {
    return NextResponse.json(
      { error: "This file does not appear to be a valid image or PDF." },
      { status: 400 }
    );
  }

  // Optional signed-in user check (for dashboard users)
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  let signedInUserId: string | null = null;
  let signedInEmail: string | null = null;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    try {
      supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      signedInUserId = user?.id ?? null;
      signedInEmail = user?.email ?? null;
    } catch {
      supabase = null;
    }
  }

  const rawEmail = formData.get("email");
  const emailCandidate =
    typeof rawEmail === "string" && rawEmail.trim()
      ? rawEmail
      : signedInEmail ?? "";

  const parsedEmail = EmailSchema.safeParse(emailCandidate);
  if (!parsedEmail.success) {
    return NextResponse.json(
      { error: parsedEmail.error.issues[0]?.message || "Please enter a valid email address." },
      { status: 400 }
    );
  }
  const normalizedEmail = parsedEmail.data;

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: "Study sheet generation is temporarily unavailable. Please try again soon." },
      { status: 503 }
    );
  }

  // Guest / waitlist path (uses server-only SUPABASE_SERVICE_ROLE_KEY)
  if (!signedInUserId || typeof rawEmail === "string") {
    const admin = createAdminClient();
    if (!admin) {
      console.error("Missing SUPABASE_SERVICE_ROLE_KEY in server environment.");
      return NextResponse.json(
        { error: "Generator service is finishing setup. Please try again shortly." },
        { status: 503 }
      );
    }

    // 1. Check existing waitlist entry
    const { data: existing, error: lookupError } = await admin
      .from("waitlist")
      .select("id, used_free_sheet")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (lookupError) {
      console.error("Waitlist lookup failed:", lookupError.message);
      return NextResponse.json(
        { error: "Could not verify your free sheet status. Please try again shortly." },
        { status: 503 }
      );
    }

    if (existing?.used_free_sheet) {
      return NextResponse.json(
        {
          error: "You've already used your 1 free sheet with this email.",
          code: "free_sheet_used",
        },
        { status: 429 }
      );
    }

    // 2. Ensure row exists (safe under concurrent requests)
    if (!existing) {
      const { error: upsertError } = await admin
        .from("waitlist")
        .upsert(
          { email: normalizedEmail, used_free_sheet: false },
          { onConflict: "email", ignoreDuplicates: true }
        );

      if (upsertError) {
        console.error("Waitlist insert failed:", upsertError.message);
        return NextResponse.json(
          { error: "Could not start your study sheet. Please try again shortly." },
          { status: 503 }
        );
      }
    }

    // 3. Enforce per-IP hourly rate limit before claiming & calling Gemini
    const clientIp = getClientIp(request);
    const ipRateLimit = ipGenerationLimiter.consume(clientIp);
    if (!ipRateLimit.allowed) {
      return NextResponse.json(
        {
          error: formatRetryAfterMessage(ipRateLimit.retryAfterSeconds),
          code: "ip_rate_limited",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(ipRateLimit.retryAfterSeconds),
            "X-RateLimit-Limit": String(ipRateLimit.limit),
            "X-RateLimit-Remaining": "0",
          },
        }
      );
    }

    // 4. Atomically claim free sheet slot so concurrent submits with the same email cannot bypass
    const { data: claimed, error: claimError } = await admin
      .from("waitlist")
      .update({ used_free_sheet: true })
      .eq("email", normalizedEmail)
      .eq("used_free_sheet", false)
      .select("id")
      .maybeSingle();

    if (claimError) {
      console.error("Waitlist claim failed:", claimError.message);
      return NextResponse.json(
        { error: "Could not start your study sheet. Please try again." },
        { status: 500 }
      );
    }

    if (!claimed) {
      return NextResponse.json(
        {
          error: "You've already used your 1 free sheet with this email.",
          code: "free_sheet_used",
        },
        { status: 429 }
      );
    }

    const rollbackClaim = async () => {
      await admin
        .from("waitlist")
        .update({ used_free_sheet: false })
        .eq("id", claimed.id);
    };

    try {
      const { sheet } = await generateStudySheetFromFile({
        base64Data: buffer.toString("base64"),
        mimeType,
      });

      return NextResponse.json(
        {
          saved: false,
          sheet: {
            ...sheet,
            source_filename: file.name.slice(0, 255),
            source_mime_type: mimeType,
            source_size_bytes: file.size,
          },
        },
        {
          status: 200,
          headers: {
            "X-RateLimit-Limit": String(ipRateLimit.limit),
            "X-RateLimit-Remaining": String(ipRateLimit.remaining),
          },
        }
      );
    } catch (err) {
      await rollbackClaim();
      const message = err instanceof Error ? err.message : "Failed to generate study sheet.";
      if (err instanceof GeminiConfigError) {
        return NextResponse.json(
          { error: "Study sheet generation is temporarily unavailable." },
          { status: 503 }
        );
      }
      if (err instanceof GeminiUpstreamError) {
        return NextResponse.json({ error: message }, { status: err.status });
      }
      return NextResponse.json(
        { error: "Something went wrong generating your study sheet. Please try again." },
        { status: 500 }
      );
    }
  }

  // Authenticated dashboard library path (only reached when logged in without waitlist gate)
  if (!supabase) {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }

  const clientIp = getClientIp(request);
  const ipRateLimit = ipGenerationLimiter.consume(clientIp);
  if (!ipRateLimit.allowed) {
    return NextResponse.json(
      {
        error: formatRetryAfterMessage(ipRateLimit.retryAfterSeconds),
        code: "ip_rate_limited",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(ipRateLimit.retryAfterSeconds),
          "X-RateLimit-Limit": String(ipRateLimit.limit),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const requestId = randomUUID();
  const { data: quotaRaw, error: quotaError } = await supabase.rpc("reserve_generation_slot", {
    p_request_id: requestId,
    p_model: DEFAULT_GEMINI_MODEL,
    p_source_mime_type: mimeType,
    p_source_size_bytes: file.size,
  });

  if (quotaError || !quotaRaw) {
    return NextResponse.json(
      { error: "Could not start generation. Please try again." },
      { status: 500 }
    );
  }

  const quota = quotaRaw as unknown as QuotaRpcResult;
  if (!quota.allowed) {
    const message =
      quota.reason === "rate_limited"
        ? "You have generated several sheets in the last few minutes. Please wait a bit before starting another."
        : "You've reached your monthly sheet limit for this account.";

    return NextResponse.json(
      {
        error: message,
        code: quota.reason,
        usage: {
          plan_tier: quota.plan_tier,
          used: quota.used,
          limit: quota.limit,
        },
      },
      { status: 429 }
    );
  }

  const logFailure = async (message: string) => {
    await supabase.from("generation_events").insert({
      request_id: requestId,
      user_id: signedInUserId,
      status: "failed",
      model: DEFAULT_GEMINI_MODEL,
      source_mime_type: mimeType,
      source_size_bytes: file.size,
      error_message: message.slice(0, 500),
    });
  };

  try {
    const { sheet, model } = await generateStudySheetFromFile({
      base64Data: buffer.toString("base64"),
      mimeType,
    });

    const { data: inserted, error: insertError } = await supabase
      .from("study_sheets")
      .insert({
        user_id: signedInUserId,
        title: sheet.title,
        subject: sheet.subject,
        estimated_read_minutes: sheet.estimated_read_minutes,
        source_filename: file.name.slice(0, 255),
        source_mime_type: mimeType,
        source_size_bytes: file.size,
        sections: sheet.sections as unknown as NonNullable<Json>,
        quiz: sheet.quiz as unknown as NonNullable<Json>,
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      await logFailure(insertError?.message || "Failed to persist study sheet");
      return NextResponse.json(
        { error: "Study sheet was generated, but saving it failed. Please retry." },
        { status: 500 }
      );
    }

    await supabase.from("generation_events").insert({
      request_id: requestId,
      user_id: signedInUserId,
      sheet_id: inserted.id,
      status: "completed",
      model,
      source_mime_type: mimeType,
      source_size_bytes: file.size,
    });

    return NextResponse.json(
      {
        saved: true,
        sheet: mapStudySheetRow(inserted),
        usage: {
          plan_tier: quota.plan_tier,
          used: quota.used,
          limit: quota.limit,
        },
      },
      {
        status: 201,
        headers: {
          "X-RateLimit-Limit": String(ipRateLimit.limit),
          "X-RateLimit-Remaining": String(ipRateLimit.remaining),
        },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected generation error.";
    await logFailure(message);

    if (err instanceof GeminiConfigError) {
      return NextResponse.json({ error: message }, { status: 503 });
    }
    if (err instanceof GeminiUpstreamError) {
      return NextResponse.json({ error: message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Failed to generate study sheet. Please try again." },
      { status: 500 }
    );
  }
}
