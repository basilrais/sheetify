import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function SheetNotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[#dcd5c8] bg-[#f9f6f0]/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo href="/dashboard" />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="study-card w-full max-w-md p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e7efe8] text-[#4f6b52]">
            <FileQuestion className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#1f2421]">Study sheet not found</h1>
          <p className="mt-2 text-sm text-[#5f6761]">
            This study sheet may have been deleted or belongs to a different account.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-xl bg-[#6f8f72] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4f6b52]"
          >
            Back to Study Library
          </Link>
        </div>
      </main>
    </div>
  );
}
