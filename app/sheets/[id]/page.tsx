import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { StudySheetViewer } from "@/components/StudySheetViewer";
import { getAuthenticatedContext, getUserStudySheet } from "@/lib/data/sheets";

async function SheetDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login");
  }

  const { id } = await params;
  const sheet = await getUserStudySheet(id);
  if (!sheet) {
    notFound();
  }

  return (
    <>
      <AppNavbar
        email={ctx.user.email}
        fullName={ctx.profile?.full_name}
        usage={ctx.usage}
        activePath="sheet"
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <StudySheetViewer sheet={sheet} mode="saved" />
      </main>
    </>
  );
}

export default function SheetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-[860px] space-y-4 px-4 py-8">
            <div className="study-card h-44 animate-pulse" />
            <div className="study-card h-64 animate-pulse" />
          </div>
        }
      >
        <SheetDetailContent params={params} />
      </Suspense>
    </div>
  );
}
