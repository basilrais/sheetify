"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, FileUp, Loader2, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { SampleStudySheet } from "@/components/SampleStudySheet";
import { StudySheetViewer } from "@/components/StudySheetViewer";
import { MAX_UPLOAD_BYTES } from "@/lib/study-sheet-schema";
import type { StudySheetContent } from "@/types/study-sheet";

interface GeneratedSheetPayload extends StudySheetContent {
  source_filename?: string | null;
}

const SUPPORTED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".webp", ".heic", ".heif"];

export function LandingExperience() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generatedRef = useRef<HTMLDivElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [email, setEmail] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [fileError, setFileError] = useState("");
  const [modalError, setModalError] = useState("");
  const [generatedSheet, setGeneratedSheet] = useState<GeneratedSheetPayload | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !generating) {
        setModalOpen(false);
        setSelectedFile(null);
        setModalError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, generating]);

  const handleFilePicked = (file: File | undefined) => {
    setFileError("");
    setModalError("");

    if (!file) return;

    const lower = file.name.toLowerCase();
    const hasValidExt = SUPPORTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    const hasValidMime =
      file.type === "application/pdf" || file.type.startsWith("image/");

    if (!hasValidExt && !hasValidMime) {
      setFileError("Please choose an image or PDF file.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size <= 0) {
      setFileError("The selected file is empty.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setFileError(
        `This file is ${(file.size / (1024 * 1024)).toFixed(
          1
        )} MB. Please choose an image or PDF up to 10 MB.`
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setSelectedFile(file);
    setModalOpen(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCloseModal = () => {
    if (generating) return;
    setModalOpen(false);
    setSelectedFile(null);
    setModalError("");
  };

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || generating) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setModalError("Please enter your email address.");
      return;
    }

    setModalError("");
    setGenerating(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("email", trimmedEmail);

      const res = await fetch("/api/generate", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        sheet?: GeneratedSheetPayload;
      };

      if (!res.ok || !data.sheet) {
        setModalError(data.error || "Could not generate your sheet. Please try again.");
        setGenerating(false);
        return;
      }

      setGeneratedSheet(data.sheet);
      setModalOpen(false);
      setSelectedFile(null);
      setGenerating(false);

      window.setTimeout(() => {
        generatedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } catch {
      setModalError("Network error while generating your sheet. Please try again.");
      setGenerating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Clean Navbar */}
      <header className="no-print sticky top-0 z-30 border-b border-[#dfd8cc] bg-[#faf7f2]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />
          <a
            href="#sample"
            className="rounded-xl border border-[#dfd8cc] bg-white px-3.5 py-2 text-sm font-semibold text-[#1f2421] transition hover:border-[#5d7f61] hover:bg-[#faf7f2]"
          >
            Try a Sample
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-12 px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero */}
        <section className="no-print study-card px-6 py-10 text-center sm:px-10 sm:py-12">
          <h1 className="mx-auto max-w-xl text-3xl font-bold tracking-tight text-[#1f2421] sm:text-[40px] sm:leading-[1.15]">
            Turn any notes into a visual study sheet
          </h1>
          <p className="mx-auto mt-3.5 max-w-lg text-base text-[#616862]">
            Upload a photo or PDF. Get clean diagrams, a quick quiz, and read-aloud audio.
          </p>

          <div className="mt-7 flex flex-col items-center gap-2.5">
            <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-[#5d7f61] px-6 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-[#4a684e]">
              <FileUp className="h-5 w-5" />
              <span>Upload Photo or PDF</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => handleFilePicked(e.target.files?.[0])}
                className="hidden"
              />
            </label>

            <p className="text-xs font-medium text-[#616862]">
              1 free sheet · Image or PDF up to 10 MB
            </p>

            {fileError && (
              <p className="mt-1 text-xs font-semibold text-[#c94a4a]">{fileError}</p>
            )}
          </div>
        </section>

        {/* Generated Study Sheet */}
        {generatedSheet && (
          <section ref={generatedRef} className="scroll-mt-24 space-y-3">
            <div className="no-print flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5d7f61]">
                Your Visual Study Sheet
              </span>
            </div>
            <StudySheetViewer
              key={`${generatedSheet.title}-${generatedSheet.sections.length}`}
              sheet={generatedSheet}
              mode="generated"
              sourceFilename={generatedSheet.source_filename}
              onGenerateAnother={() => fileInputRef.current?.click()}
            />
          </section>
        )}

        {/* Interactive Sample Study Sheet */}
        <SampleStudySheet />
      </main>

      {/* Email Gate Modal */}
      {modalOpen && selectedFile && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#1f2421]/45 px-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-gate-title"
        >
          <div className="study-card relative w-full max-w-md p-6 sm:p-7">
            {generating ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#5d7f61]" />
                <p className="mt-4 text-base font-semibold text-[#1f2421]">
                  Generating your sheet...
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Close"
                  className="absolute top-4 right-4 rounded-lg p-1.5 text-[#616862] hover:bg-[#faf7f2] hover:text-[#1f2421] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#dfd8cc] bg-[#faf7f2] px-3 py-1 text-xs font-semibold text-[#4a684e]">
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{selectedFile.name}</span>
                </div>

                <h2
                  id="email-gate-title"
                  className="mt-4 text-xl font-bold tracking-tight text-[#1f2421]"
                >
                  Enter your email to generate your study sheet
                </h2>

                <form onSubmit={handleGenerateSubmit} className="mt-4 space-y-3.5">
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@school.edu"
                    aria-label="Email address"
                    className="w-full rounded-xl border-[1.5px] border-[#dfd8cc] bg-white px-4 py-3 text-sm text-[#1f2421] outline-none focus:border-[#5d7f61]"
                  />

                  {modalError && (
                    <p className="rounded-xl border border-[#c94a4a]/40 bg-[#fdecec] px-3.5 py-2.5 text-xs font-semibold text-[#9f2c2c]">
                      {modalError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#5d7f61] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#4a684e] cursor-pointer"
                  >
                    Generate My Sheet
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
