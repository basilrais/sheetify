"use client";

import { useState } from "react";
import { Loader2, Mail, RefreshCw, Sparkles } from "lucide-react";

type AuthMode = "signin" | "signup" | "magic";

interface AuthFormProps {
  nextPath: string;
}

interface AuthApiResponse {
  ok?: boolean;
  error?: string;
  code?: string;
  message?: string;
  redirectTo?: string;
  needsConfirmation?: boolean;
  url?: string;
}

export function AuthForm({ nextPath }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setShowResend(false);
    setLoading(true);

    try {
      if (mode === "magic") {
        const res = await fetch("/api/auth/magic-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), next: nextPath }),
        });
        const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
        if (!res.ok) {
          setErrorMsg(data.error || "Could not send magic link.");
          return;
        }
        setInfoMsg(
          data.message ||
            `Magic link sent to ${email.trim()}. Open the link in your email to sign in.`
        );
        return;
      }

      if (mode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: fullName.trim() || undefined,
            email: email.trim(),
            password,
            next: nextPath,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
        if (!res.ok) {
          setErrorMsg(data.error || "Could not create account.");
          if (data.code === "user_already_exists") {
            setShowResend(true);
          }
          return;
        }
        if (data.needsConfirmation === false) {
          window.location.assign(data.redirectTo || nextPath);
          return;
        }
        setShowResend(true);
        setInfoMsg(
          data.message ||
            `Account created! Check ${email.trim()} for your confirmation link to finish signing in.`
        );
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          next: nextPath,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthApiResponse;

      if (!res.ok) {
        setErrorMsg(data.error || "Invalid email or password.");
        if (data.code === "email_not_confirmed") {
          setShowResend(true);
        }
        return;
      }

      window.location.assign(data.redirectTo || nextPath);
    } catch {
      setErrorMsg("Unable to reach authentication server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim() || resending) return;
    setResending(true);
    setErrorMsg("");
    setInfoMsg("");

    try {
      const res = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), next: nextPath }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
      if (!res.ok) {
        setErrorMsg(data.error || "Could not resend confirmation email.");
        return;
      }
      setInfoMsg(
        data.message || `Confirmation email resent to ${email.trim()}.`
      );
    } catch {
      setErrorMsg("Network error while resending confirmation email.");
    } finally {
      setResending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg("");
    setInfoMsg("");
    setShowResend(false);
    setGoogleLoading(true);

    try {
      const res = await fetch("/api/auth/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "google", next: nextPath }),
      });
      const data = (await res.json().catch(() => ({}))) as AuthApiResponse;

      if (!res.ok || !data.url) {
        setErrorMsg(data.error || "Could not initiate Google sign-in.");
        setGoogleLoading(false);
        return;
      }

      window.location.assign(data.url);
    } catch {
      setErrorMsg("Could not initiate Google sign-in.");
      setGoogleLoading(false);
    }
  };

  return (
    <div className="study-card mx-auto w-full max-w-md p-6 sm:p-7">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e7efe8] px-3 py-1 text-xs font-bold text-[#4f6b52]">
        <Sparkles className="h-3.5 w-3.5" />
        Sheetify Workspace
      </span>

      <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#1f2421]">
        {mode === "signin"
          ? "Welcome back"
          : mode === "signup"
            ? "Create your free account"
            : "Sign in with Magic Link"}
      </h1>
      <p className="mt-1 text-sm text-[#5f6761]">
        Generate up to 10 visual study sheets per month free — with saved progress and quizzes.
      </p>

      {/* Google OAuth */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleLoading || loading}
        className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#dcd5c8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1f2421] transition hover:bg-[#faf8f3] cursor-pointer disabled:opacity-60"
      >
        {googleLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
        )}
        Continue with Google
      </button>

      <div className="my-5 flex items-center gap-3 text-xs font-medium text-[#5f6761]">
        <div className="h-px flex-1 bg-[#dcd5c8]" />
        <span>or use email</span>
        <div className="h-px flex-1 bg-[#dcd5c8]" />
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 rounded-xl bg-[#f1ece2] p-1 text-xs font-semibold">
        {(
          [
            { id: "signin", label: "Sign In" },
            { id: "signup", label: "Sign Up" },
            { id: "magic", label: "Magic Link" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setErrorMsg("");
              setInfoMsg("");
              setShowResend(false);
            }}
            className={`rounded-lg py-1.5 transition cursor-pointer ${
              mode === tab.id
                ? "bg-white text-[#1f2421] shadow-xs"
                : "text-[#5f6761] hover:text-[#1f2421]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3.5">
        {mode === "signup" && (
          <div>
            <label htmlFor="fullName" className="block text-xs font-semibold text-[#1f2421]">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Rivera"
              maxLength={120}
              className="mt-1 w-full rounded-xl border-[1.5px] border-[#dcd5c8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#6f8f72]"
            />
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-xs font-semibold text-[#1f2421]">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@university.edu"
            className="mt-1 w-full rounded-xl border-[1.5px] border-[#dcd5c8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#6f8f72]"
          />
        </div>

        {mode !== "magic" && (
          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-[#1f2421]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1 w-full rounded-xl border-[1.5px] border-[#dcd5c8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#6f8f72]"
            />
          </div>
        )}

        {errorMsg && (
          <div className="space-y-2 rounded-xl border border-[#c94a4a]/40 bg-[#fdecec] px-3.5 py-2.5 text-xs font-semibold text-[#9f2c2c]">
            <p>{errorMsg}</p>
            {showResend && email.trim() && (
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#9f2c2c]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#9f2c2c] hover:bg-[#fff5f5] cursor-pointer disabled:opacity-60"
              >
                {resending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3" />
                )}
                Resend confirmation email
              </button>
            )}
          </div>
        )}

        {infoMsg && (
          <div className="space-y-2 rounded-xl border border-[#2e8b57]/40 bg-[#e7f6ea] px-3.5 py-2.5 text-xs font-medium text-[#1b5e38]">
            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{infoMsg}</span>
            </div>
            {showResend && email.trim() && (
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2e8b57]/30 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1b5e38] hover:bg-[#f4fbf6] cursor-pointer disabled:opacity-60"
              >
                {resending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RefreshCw className="h-3 w-3" />
                )}
                Resend confirmation email
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6f8f72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4f6b52] cursor-pointer disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "signin"
            ? "Sign In"
            : mode === "signup"
              ? "Create Account"
              : "Send Magic Link"}
        </button>
      </form>
    </div>
  );
}
