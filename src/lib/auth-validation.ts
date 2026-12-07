export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function requirePassword(value: unknown): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 1024) {
    throw new Error("Invalid credentials.");
  }
  return value;
}

export function requireTotpCode(value: unknown): string {
  if (typeof value !== "string" || !/^\d{6}$/.test(value)) throw new Error("Invalid verification code.");
  return value;
}
