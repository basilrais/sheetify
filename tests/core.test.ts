import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { sanitizeSvg } from "../lib/sanitize-svg";
import {
  MAX_UPLOAD_BYTES,
  extractJsonFromModelText,
  parseAndSanitizeStudySheet,
  resolveMimeType,
  verifyFileMagicBytes,
} from "../lib/study-sheet-schema";
import { resolveSafeNextPath } from "../lib/safe-redirect";
import {
  createSlidingWindowLimiter,
  formatRetryAfterMessage,
  getClientIp,
} from "../lib/rate-limit";

describe("sanitizeSvg", () => {
  it("strips script, foreignObject, event handlers, and external urls while preserving diagram", () => {
    const dirty = `
      <svg viewBox="0 0 360 220" onload="alert(1)">
        <script>alert('xss')</script>
        <foreignObject width="100" height="100"><div>bad</div></foreignObject>
        <rect x="10" y="10" width="80" height="40" fill="#e7efe8" onclick="evil()" />
        <text x="50" y="30">Safe Label</text>
        <path d="M0 0 L10 10" stroke="url(https://evil.test/x)" />
      </svg>
    `;
    const clean = sanitizeSvg(dirty);
    assert.ok(clean, "Expected sanitized SVG output");
    assert.ok(!clean.includes("<script"), "Script tag should be stripped");
    assert.ok(!clean.includes("foreignobject"), "foreignObject should be stripped");
    assert.ok(!clean.includes("onload"), "onload attribute should be stripped");
    assert.ok(!clean.includes("onclick"), "onclick attribute should be stripped");
    assert.ok(!clean.includes("https://evil.test"), "External url() should be stripped");
    assert.ok(clean.includes("Safe Label"), "Safe text label should be preserved");
    assert.ok(clean.includes('fill="#e7efe8"'), "Safe fill attribute should be preserved");
  });

  it("strips nested obfuscated script tags, animation tags, and entity-encoded javascript values", () => {
    const obfuscated = `
      <svg viewBox="0 0 360 220" onmouseover="alert(1)">
        <scr<script>ipt>alert(1)</script>
        <animate attributeName="href" values="javascript:alert(1)" />
        <set attributeName="onbegin" to="alert(1)" />
        <rect x="5" y="5" width="20" height="20" fill="java&#x09;script:alert(1)" />
        <circle cx="50" cy="50" r="10" fill="#6f8f72" />
      </svg>
    `;
    const clean = sanitizeSvg(obfuscated);
    assert.ok(clean);
    assert.ok(!clean.includes("<script"));
    assert.ok(!clean.includes("<animate"));
    assert.ok(!clean.includes("<set"));
    assert.ok(!clean.includes("onmouseover"));
    assert.ok(!clean.includes("alert(1)"));
    assert.ok(clean.includes('fill="#6f8f72"'));
  });

  it("returns null for non-svg inputs", () => {
    assert.equal(sanitizeSvg(null), null);
    assert.equal(sanitizeSvg("<div>not svg</div>"), null);
  });
});

describe("study sheet parser & sanitizer", () => {
  it("parses fenced JSON, normalizes strings, clamps quiz index, and sanitizes SVG", () => {
    const raw = extractJsonFromModelText(`\`\`\`json
      {
        "title": "Thermodynamics",
        "subject": "Physics",
        "estimated_read_minutes": 7,
        "sections": [
          {
            "id": "sec_1",
            "heading": "First Law",
            "tag": "Law",
            "svg_diagram": "<svg viewBox='0 0 360 220'><script>bad()</script><rect x='0' y='0' width='10' height='10' fill='#6f8f72'/></svg>",
            "diagram_caption": "Energy conservation box",
            "summary_bullets": ["Energy is conserved."],
            "key_terms": [{"term": "Internal Energy", "definition": "Total microscopic energy."}],
            "formulas_or_rules": ["dU = Q - W"],
            "exam_trap": "null",
            "audio_script": "Energy cannot be created or destroyed."
          }
        ],
        "quiz": [
          {
            "id": "q_1",
            "section_id": "missing_sec",
            "question": "What does dU equal?",
            "options": ["Q + W", "Q - W"],
            "correct_index": 99,
            "explanation": "Standard physics sign convention."
          }
        ]
      }
    \`\`\``);

    const parsed = parseAndSanitizeStudySheet(raw);
    assert.equal(parsed.sections[0].exam_trap, null);
    assert.ok(parsed.sections[0].svg_diagram?.includes('fill="#6f8f72"'));
    assert.ok(!parsed.sections[0].svg_diagram?.includes("<script"));
    assert.equal(parsed.quiz[0].section_id, "sec_1");
    assert.equal(parsed.quiz[0].correct_index, 1);
  });
});

describe("file upload validation", () => {
  it("resolves mime types, checks 10 MB limit, and verifies magic bytes", () => {
    assert.equal(MAX_UPLOAD_BYTES, 10 * 1024 * 1024);
    assert.equal(resolveMimeType("notes.pdf", ""), "application/pdf");
    assert.equal(resolveMimeType("notes.exe", "application/x-msdownload"), null);

    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
    assert.equal(verifyFileMagicBytes(pdfBytes, "application/pdf"), true);

    const fakePdf = new TextEncoder().encode("<script>alert(1)</script>");
    assert.equal(verifyFileMagicBytes(fakePdf, "application/pdf"), false);

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    assert.equal(verifyFileMagicBytes(pngBytes, "image/png"), true);
  });
});

describe("resolveSafeNextPath", () => {
  it("prevents open redirects while allowing safe internal paths", () => {
    assert.equal(
      resolveSafeNextPath("/sheets/123?tab=quiz", "https://sheetify.app"),
      "/sheets/123?tab=quiz"
    );
    assert.equal(resolveSafeNextPath("//evil.com/steal", "https://sheetify.app"), "/dashboard");
    assert.equal(resolveSafeNextPath("https://evil.com", "https://sheetify.app"), "/dashboard");
    assert.equal(resolveSafeNextPath("javascript:alert(1)", "https://sheetify.app"), "/dashboard");
  });
});

describe("IP rate limiter", () => {
  it("allows up to 5 requests per IP per hour, rejects the 6th, and resets after 1 hour", () => {
    const limiter = createSlidingWindowLimiter({ limit: 5, windowMs: 60 * 60 * 1000 });
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      const res = limiter.consume("203.0.113.10", t0 + i * 1000);
      assert.equal(res.allowed, true);
      assert.equal(res.remaining, 4 - i);
    }

    const sixth = limiter.consume("203.0.113.10", t0 + 10_000);
    assert.equal(sixth.allowed, false);
    assert.equal(sixth.remaining, 0);
    assert.ok(sixth.retryAfterSeconds > 3500);
    assert.ok(formatRetryAfterMessage(sixth.retryAfterSeconds).includes("5 study sheets per hour"));

    // Separate IP should still be allowed
    const otherIp = limiter.consume("198.51.100.42", t0 + 10_000);
    assert.equal(otherIp.allowed, true);

    // After 1 hour + 1ms, first IP should be allowed again
    const afterWindow = limiter.consume("203.0.113.10", t0 + 60 * 60 * 1000 + 1);
    assert.equal(afterWindow.allowed, true);
  });

  it("extracts IP from proxy headers", () => {
    const req1 = new Request("https://sheetify.app/api/generate", {
      headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    });
    assert.equal(getClientIp(req1), "203.0.113.9");

    const req2 = new Request("https://sheetify.app/api/generate", {
      headers: { "x-real-ip": "198.51.100.7" },
    });
    assert.equal(getClientIp(req2), "198.51.100.7");
  });
});
