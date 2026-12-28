import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { UploadGenerator } from "@/components/UploadGenerator";
import { LibraryGrid } from "@/components/LibraryGrid";
import { PendingSheetImporter } from "@/components/PendingSheetImporter";
import { getAuthenticatedContext, listUserStudySheets } from "@/lib/data/sheets";

async function DashboardContent() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login?next=/dashboard");
  }

  const sheets = await listUserStudySheets();
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());

  return (
    <>
      <AppNavbar
        email={ctx.user.email}
        fullName={ctx.profile?.full_name}
        usage={ctx.usage}
        activePath="dashboard"
      />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        <PendingSheetImporter />
        <UploadGenerator usage={ctx.usage} geminiConfigured={geminiConfigured} />
        <LibraryGrid initialSheets={sheets} />
      </main>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="h-14 animate-pulse rounded-2xl bg-[#ebe5d9]" />
      <div className="study-card h-72 animate-pulse p-6" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="study-card h-44 animate-pulse p-5" />
        <div className="study-card h-44 animate-pulse p-5" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
