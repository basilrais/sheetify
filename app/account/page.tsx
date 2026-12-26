import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppNavbar } from "@/components/AppNavbar";
import { AccountSettingsForm } from "@/components/AccountSettingsForm";
import { getAuthenticatedContext } from "@/lib/data/sheets";

async function AccountContent() {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    redirect("/login?next=/account");
  }

  return (
    <>
      <AppNavbar
        email={ctx.user.email}
        fullName={ctx.profile?.full_name}
        usage={ctx.usage}
        activePath="account"
      />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <AccountSettingsForm
          email={ctx.user.email}
          profile={ctx.profile}
          usage={ctx.usage}
        />
      </main>
    </>
  );
}

export default function AccountPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-8">
            <div className="study-card h-80 animate-pulse" />
          </div>
        }
      >
        <AccountContent />
      </Suspense>
    </div>
  );
}
