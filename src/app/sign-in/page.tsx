import { SignInForm } from "@/components/sign-in-form";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <section className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
        <p className="text-sm font-medium text-primary">Private financial workspace</p>
        <h1 className="mt-2 text-2xl font-semibold">Sign in to TransferTrack</h1>
        <p className="mt-2 text-sm text-text-secondary">Access is limited to the administrator and provisioned recipients.</p>
        <div className="mt-6"><SignInForm /></div>
      </section>
    </main>
  );
}
