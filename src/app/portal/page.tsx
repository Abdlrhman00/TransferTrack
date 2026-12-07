import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { requireCurrentRecipient } from "@/server/auth/gates";

export const dynamic = "force-dynamic";

export default async function PortalPage() {
  let access;
  try {
    access = await requireCurrentRecipient();
  } catch {
    redirect("/sign-in?error=access");
  }
  const { data, error } = await access.supabase
    .from("recipient_profile_self")
    .select("id,name")
    .eq("id", access.recipientProfileId)
    .maybeSingle();
  if (error || !data) redirect("/sign-in?error=access");

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-primary">Recipient portal</p>
            <h1 className="mt-1 text-2xl font-semibold">Welcome, {data.name}</h1>
            <p className="mt-2 text-sm text-text-secondary">Your protected transfer history will appear here in the transfer milestone.</p>
          </div>
          <SignOutButton />
        </header>
      </div>
    </main>
  );
}
