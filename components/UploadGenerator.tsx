"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FileUp, Loader2, ShieldCheck, Sparkles, AlertCircle } from "lucide-react";
import { MAX_UPLOAD_BYTES } from "@/lib/study-sheet-schema";
import { PENDING_GUEST_SHEET_KEY } from "@/lib/constants";
import type { StudySheetContent, StudySheetRecord, UsageSummary } from "@/types/study-sheet";

interface UploadGeneratorProps {
  usage: UsageSummary;
  geminiConfigured: boolean;
}

const SUPPORTED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".webp", ".heic", ".heif"];

export function UploadGenerator({ usage, geminiConfigured }: UploadGeneratorProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState<string>("");
  const [errorText, setErrorText] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");

  const remaining = Math.max(0, usage.limit - usage.used);
  const quotaExhausted = remaining <= 0;

  const processFile = async (file: File) => {
    setErrorText("");
    setFileName(file.name);

    const lower = file.name.toLowerCase();
    const hasValidExt = SUPPORTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    const hasValidMime =
      file.type === "application/pdf" || file.type.startsWith("image/");

    if (!hasValidExt && !hasValidMime) {
      setErrorText("Please upload a PDF document or an image (PNG, JPEG, WebP, HEIC).");
      return;
    }

    if (file.size <= 0) {
      setErrorText("The selected file is empty.");
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorText(
        `File is too large (${(file.size / (1024 * 1024)).toFixed(
          1
        )} MB). Maximum supported file size is 10 MB.`
      );
      return;
    }

    setLoading(true);
    setStatusText("Uploading notes securely to server…");

    const timer = window.setTimeout(() => {
      setStatusText("Designing SVG diagrams, key terms, and quiz questions…");
    }, 1800);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/generate", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        saved?: boolean;
        sheet?:
          | StudySheetRecord
          | (StudySheetContent & {
              source_filename?: string | null;
              source_mime_type?: string | null;
              source_size_bytes?: number | null;
            });
      };

      if (!res.ok || !data.sheet) {
        setErrorText(data.error || "Failed to generate study sheet.");
        return;
      }

      if ("id" in data.sheet && typeof data.sheet.id === "string") {
        setStatusText("Saved to your library! Opening study sheet…");
        router.push(`/sheets/${data.sheet.id}`);
        router.refresh();
        return;
      }

      // Session expired during generation: preserve sheet and redirect to sign in to save
      sessionStorage.setItem(
        PENDING_GUEST_SHEET_KEY,
        JSON.stringify({
          sheet: {
            title: data.sheet.title,
            subject: data.sheet.subject,
            estimated_read_minutes: data.sheet.estimated_read_minutes,
            sections: data.sheet.sections,
            quiz: data.sheet.quiz,
          },
          source_filename: data.sheet.source_filename ?? file.name,
          source_mime_type: data.sheet.source_mime_type ?? file.type,
          source_size_bytes: data.sheet.source_size_bytes ?? file.size,
        })
      );
      router.push("/login?next=/dashboard?save=pending");
    } catch {
      setErrorText("Network error while generating your study sheet. Please try again.");
    } finally {
      window.clearTimeout(timer);
      setLoading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <section className="study-card p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e7efe8] px-3 py-1 text-xs font-bold text-[#4f6b52]">
            <Sparkles className="h-3.5 w-3.5" />
            Visual Study Sheets · All Subjects
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#1f2421] sm:text-[26px]">
            Turn any notes into a visual study sheet
          </h1>
          <p className="mt-1 text-sm text-[#5f6761]">
            Upload a PDF, lecture slides, or photo of handwritten notes to generate collapsible
            sections, SVG diagrams, read-aloud audio, and a recall quiz.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcd5c8] bg-[#faf8f3] px-3 py-1.5 text-xs font-medium text-[#4f6b52]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          API key secured on server
        </div>
      </div>

      {!geminiConfigured && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#e2c95a] bg-[#fffbeb] px-4 py-3 text-xs text-[#6b5300]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Server setup needed:</strong> Add your <code>GEMINI_API_KEY</code> inside{" "}
            <code>.env.local</code> and restart the dev server to enable AI generation.
          </div>
        </div>
      )}

      {quotaExhausted && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d96b52]/40 bg-[#fff2ef] px-4 py-3 text-xs text-[#8f2e19]">
          <span>
            You have used all <strong>{usage.limit}</strong> study sheets included in your{" "}
            <strong className="uppercase">{usage.plan_tier}</strong> plan this month.
          </span>
          <Link
            href="/account"
            className="rounded-lg bg-[#d96b52] px-3 py-1.5 font-semibold text-white hover:bg-[#be5840]"
          >
            View Plan Options
          </Link>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!loading && !quotaExhausted) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (loading || quotaExhausted) return;
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) void processFile(dropped);
        }}
        className={`mt-5 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition ${
          dragging
            ? "border-[#4f6b52] bg-[#e7efe8]/50"
            : "border-[#dcd5c8] bg-[#fcfaf6]"
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#dcd5c8] bg-white text-[#4f6b52] shadow-xs">
          {loading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <FileUp className="h-6 w-6" />
          )}
        </div>

        <p className="mt-3 text-sm font-semibold text-[#1f2421]">
          {loading
            ? `Processing ${fileName || "your notes"}…`
            : "Drag & drop a PDF, lecture slides, or photo of notes"}
        </p>
        <p className="mt-1 text-xs text-[#5f6761]">
          Supports PDF, PNG, JPEG, WebP, and HEIC up to 10 MB
        </p>

        <div className="mt-4">
          <label
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition ${
              loading || quotaExhausted
                ? "cursor-not-allowed bg-[#6f8f72]/60"
                : "cursor-pointer bg-[#6f8f72] hover:bg-[#4f6b52]"
            }`}
          >
            <span>{loading ? "Generating Study Sheet…" : "Select File & Generate"}</span>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,image/*"
              disabled={loading || quotaExhausted}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
              }}
              className="hidden"
            />
          </label>
        </div>

        {statusText && (
          <p className="mt-3 text-xs font-medium text-[#4f6b52]">{statusText}</p>
        )}

        {errorText && (
          <p className="mt-3 text-xs font-semibold text-[#b91c1c]">{errorText}</p>
        )}
      </div>
    </section>
  );
}
