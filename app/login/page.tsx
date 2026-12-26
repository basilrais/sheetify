import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthForm } from "@/components/AuthForm";
import { getAuthenticatedContext } from "@/lib/data/sheets";
import { resolveSafeNextPath } from "@/lib/safe-redirect";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const safeNext = resolveSafeNextPath(sp.next ?? null, "http://localhost", "/dashboard");

  const ctx = await getAuthenticatedContext();
  if (ctx) {
    redirect(safeNext);
  }

  return <AuthForm nextPath={safeNext} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[#dcd5c8] bg-[#f9f6f0]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />
          <Link
            href="/"
            className="text-xs font-semibold text-[#5f6761] hover:text-[#1f2421]"
          >
            Back to home
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense
          fallback={
            <div className="study-card h-96 w-full max-w-md animate-pulse p-6" />
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
