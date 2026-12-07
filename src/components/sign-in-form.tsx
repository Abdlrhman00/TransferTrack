"use client";

import { type FormEvent, useState } from "react";

type MfaPreparation = {
  factorId: string;
  challengeId: string;
  enrollmentRequired: boolean;
  secret?: string;
};

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [mfa, setMfa] = useState<MfaPreparation | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function prepareMfa() {
    const response = await fetch("/auth/mfa/prepare", { method: "POST" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Additional verification could not be started.");
    setMfa(data);
    setMessage(data.enrollmentRequired
      ? "Add the enrollment secret to your authenticator, then enter its current six-digit code."
      : "Enter the current six-digit code from your authenticator.");
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      setPassword("");
      if (response.ok) {
        window.location.assign(data.redirectTo);
        return;
      }
      if (data.code === "MFA_REQUIRED") {
        await prepareMfa();
      } else {
        setMessage(data.error || "Sign-in failed. Check your credentials and try again.");
      }
    } catch {
      setMessage("The request could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (!mfa) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factorId: mfa.factorId, challengeId: mfa.challengeId, code }),
      });
      const data = await response.json();
      if (response.ok) {
        window.location.assign(data.redirectTo);
        return;
      }
      setMessage(data.error || "Verification failed. Try the current authenticator code.");
    } catch {
      setMessage("Verification could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function recover() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/auth/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      setMessage(response.ok ? data.message : "The request could not be completed. Please try again.");
    } catch {
      setMessage("The request could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (mfa) {
    return (
      <form onSubmit={verify} className="space-y-5" aria-label="Multi-factor verification">
        <p className="text-sm text-text-secondary">Administrator access requires a verified authenticator.</p>
        {mfa.secret ? (
          <div className="rounded-md border border-border bg-muted p-4">
            <p className="text-sm font-medium">Enrollment secret</p>
            <code className="mt-2 block break-all text-sm">{mfa.secret}</code>
          </div>
        ) : null}
        <div>
          <label htmlFor="totp-code" className="block text-sm font-medium">Authenticator code</label>
          <input
            id="totp-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2"
          />
        </div>
        {message ? <p role="status" className="text-sm text-text-secondary">{message}</p> : null}
        <button type="submit" disabled={busy} className="w-full rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-60">
          {busy ? "Verifying…" : "Verify and continue"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={signIn} className="space-y-5" aria-label="Sign in">
      <div>
        <label htmlFor="email" className="block text-sm font-medium">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2"
        />
      </div>
      {message ? <p role="status" className="text-sm text-text-secondary">{message}</p> : null}
      <button type="submit" disabled={busy} className="w-full rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-60">
        {busy ? "Signing in…" : "Sign in"}
      </button>
      <button type="button" onClick={recover} disabled={busy} className="w-full rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60">
        Send recovery instructions
      </button>
    </form>
  );
}
