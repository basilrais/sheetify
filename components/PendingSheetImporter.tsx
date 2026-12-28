"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { PENDING_GUEST_SHEET_KEY } from "@/lib/constants";
import type { StudySheetRecord } from "@/types/study-sheet";

export function PendingSheetImporter() {
  const router = useRouter();
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const raw = sessionStorage.getItem(PENDING_GUEST_SHEET_KEY);
    if (!raw) return;

    let cancelled = false;

    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setImporting(true);

      try {
        const payload = JSON.parse(raw) as unknown;
        const res = await fetch("/api/sheets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          sheet?: StudySheetRecord;
        };

        if (!res.ok || !data.sheet?.id) {
          if (!cancelled) {
            setErrorMsg(data.error || "Could not import your guest study sheet.");
            setImporting(false);
          }
          return;
        }

        sessionStorage.removeItem(PENDING_GUEST_SHEET_KEY);
        router.replace(`/sheets/${data.sheet.id}`);
        router.refresh();
      } catch {
        sessionStorage.removeItem(PENDING_GUEST_SHEET_KEY);
        if (!cancelled) {
          setErrorMsg("Could not import your guest study sheet.");
          setImporting(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!importing && !errorMsg) return null;

  return (
    <div className="study-card flex items-center gap-3 border-[#6f8f72] bg-[#e7efe8]/60 px-5 py-3.5 text-sm font-semibold text-[#1f2421]">
      {importing ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-[#4f6b52]" />
          <span>Saving your guest study sheet to your library…</span>
        </>
      ) : (
        <span className="text-xs text-[#9f2c2c]">{errorMsg}</span>
      )}
    </div>
  );
}
