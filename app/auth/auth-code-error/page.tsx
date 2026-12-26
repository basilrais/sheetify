import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function AuthCodeErrorPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[#dcd5c8] bg-[#f9f6f0]/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="study-card w-full max-w-md p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff2ef] text-[#d96b52]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[#1f2421]">
            Sign-in link expired or invalid
          </h1>
          <p className="mt-2 text-sm text-[#5f6761]">
            Your email confirmation, magic link, or OAuth session could not be verified.
            Request a fresh link or sign in with email and password.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[#6f8f72] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4f6b52]"
            >
              Return to Sign In
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-[#dcd5c8] bg-white px-4 py-2 text-sm font-semibold text-[#1f2421] hover:bg-[#faf8f3]"
            >
              Home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
