import {
  STUDY_SHEET_PROMPT,
  extractJsonFromModelText,
  parseAndSanitizeStudySheet,
} from "@/lib/study-sheet-schema";
import type { StudySheetContent } from "@/types/study-sheet";

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export class GeminiUpstreamError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "GeminiUpstreamError";
    this.status = status;
  }
}

interface GeminiCandidateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
    finishReason?: string;
  }>;
  error?: {
    message?: string;
    code?: number;
  };
}

export async function generateStudySheetFromFile(params: {
  base64Data: string;
  mimeType: string;
}): Promise<{ sheet: StudySheetContent; model: string }> {
  if (typeof window !== "undefined") {
    throw new Error("lib/gemini.ts must only run on the server.");
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      "Server GEMINI_API_KEY is missing. Add your Gemini key to .env.local and restart the server."
    );
  }

  const model = DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: STUDY_SHEET_PROMPT },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.3,
      },
    }),
  });

  const payload = (await response.json().catch(() => null)) as GeminiCandidateResponse | null;

  if (!response.ok) {
    const upstreamMsg = payload?.error?.message || `Gemini API returned HTTP ${response.status}`;
    throw new GeminiUpstreamError(upstreamMsg, response.status >= 400 && response.status < 500 ? 422 : 502);
  }

  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new GeminiUpstreamError(
      "The model returned an empty response for this file. Try a clearer scan or smaller document.",
      502
    );
  }

  let rawJson: unknown;
  try {
    rawJson = extractJsonFromModelText(rawText);
  } catch {
    throw new GeminiUpstreamError(
      "The model response was not valid JSON. Please try generating again.",
      502
    );
  }

  try {
    const sheet = parseAndSanitizeStudySheet(rawJson);
    return { sheet, model };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Study sheet validation failed.";
    throw new GeminiUpstreamError(`Generated output failed validation: ${msg}`, 502);
  }
}
