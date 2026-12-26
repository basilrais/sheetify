import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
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

interface QuotaRpcResult {
  allowed: boolean;
  reason: "monthly_limit_reached" | "rate_limited" | null;
  plan_tier: "free" | "pro";
  used: number;
  limit: number;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Authentication required. Please sign in to generate study sheets." },
      { status: 401 }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_ALLOWANCE
    ) {
      return NextResponse.json(
        { error: "File is too large. Maximum supported size is 10 MB." },
        { status: 413 }
      );
    }
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form request. Please upload a PDF or image file." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "No file provided. Choose a PDF or image of your notes." },
      { status: 400 }
    );
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: "The uploaded file is empty." }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      {
        error: `File is too large (${(file.size / (1024 * 1024)).toFixed(
          1
        )} MB). Maximum supported file size is 10 MB.`,
      },
      { status: 413 }
    );
  }

  const mimeType = resolveMimeType(file.name, file.type);
  if (!mimeType) {
    return NextResponse.json(
      { error: "Unsupported file format. Please upload a PDF, PNG, JPEG, WebP, or HEIC file." },
      { status: 415 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "File is too large. Maximum supported file size is 10 MB." },
      { status: 413 }
    );
  }

  if (!verifyFileMagicBytes(buffer, mimeType)) {
    return NextResponse.json(
      { error: "File content does not match the expected PDF or image signature." },
      { status: 400 }
    );
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json(
      {
        error:
          "Server Gemini API key is not configured. Add GEMINI_API_KEY to your environment variables and restart the server.",
      },
      { status: 503 }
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
      { error: "Could not verify your generation quota. Please try again." },
      { status: 500 }
    );
  }

  const quota = quotaRaw as unknown as QuotaRpcResult;
  if (!quota.allowed) {
    const message =
      quota.reason === "rate_limited"
        ? "You have generated several sheets in the last few minutes. Please wait a bit before starting another."
        : `You have reached your monthly limit of ${quota.limit} study sheets on the ${quota.plan_tier.toUpperCase()} plan.`;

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
      user_id: user.id,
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
        user_id: user.id,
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
      user_id: user.id,
      sheet_id: inserted.id,
      status: "completed",
      model,
      source_mime_type: mimeType,
      source_size_bytes: file.size,
    });

    return NextResponse.json(
      {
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
