import { redirect } from "next/navigation";
import { AccountAction } from "@/components/account-action";
import { SignOutButton } from "@/components/sign-out-button";
import { requireCurrentAdmin } from "@/server/auth/gates";
import { getAdminAccountSnapshot } from "@/server/services/account-lifecycle";

export const dynamic = "force-dynamic";

export default async function AdminAccessPage() {
  try {
    await requireCurrentAdmin();
  } catch {
    redirect("/sign-in?error=access");
  }
  const { accounts, operations } = await getAdminAccountSnapshot();

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-primary">Administrator</p>
            <h1 className="mt-1 text-2xl font-semibold">Recipient access</h1>
            <p className="mt-2 text-sm text-text-secondary">Provision, deactivate, reactivate, and reconcile provider access.</p>
          </div>
          <SignOutButton />
        </header>

        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Accounts</h2>
          {accounts.length === 0 ? <p className="mt-4 text-sm text-text-secondary">No recipient profiles are available for access provisioning.</p> : (
            <ul className="mt-4 divide-y divide-border">
              {accounts.map((account) => (
                <li key={account.recipientProfileId} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-medium">{account.name}</p>
                    <p className="text-sm text-text-secondary">{account.email ?? "No email configured"}</p>
                    <p className="mt-1 text-sm">{account.isActive ? "Active" : "Deactivated"} · {account.authUserId ? "Access provisioned" : "Access unlinked"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!account.authUserId && account.isActive ? <AccountAction action="invite" recipientProfileId={account.recipientProfileId}>Invite recipient</AccountAction> : null}
                    {account.authUserId && account.isActive ? (
                      <AccountAction action="deactivate" recipientProfileId={account.recipientProfileId} confirmText={`Deactivate access for ${account.name}? Existing records will be retained.`}>Deactivate</AccountAction>
                    ) : null}
                    {account.authUserId && !account.isActive ? (
                      <AccountAction action="reactivate" recipientProfileId={account.recipientProfileId} confirmText={`Reactivate access for ${account.name}?`}>Reactivate</AccountAction>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">Provider operation outcomes</h2>
          <p className="mt-1 text-sm text-text-secondary">Pending and failed operations remain visible until a verified outcome is recorded.</p>
          {operations.length === 0 ? <p className="mt-4 text-sm text-text-secondary">No provider operations have been recorded.</p> : (
            <ul className="mt-4 divide-y divide-border">
              {operations.map((operation) => {
                const account = accounts.find((candidate) => candidate.recipientProfileId === operation.recipientProfileId);
                return (
                  <li key={operation.requestId} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{account?.name ?? "Recipient"} · {operation.operation}</p>
                      <p className="text-sm capitalize text-text-secondary">{operation.outcome} · <time dateTime={operation.createdAt}>{new Date(operation.createdAt).toLocaleString("en-GB", { timeZone: "Africa/Cairo" })}</time></p>
                    </div>
                    {operation.outcome !== "succeeded" ? <AccountAction action="reconcile" requestId={operation.requestId}>Retry / reconcile</AccountAction> : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
