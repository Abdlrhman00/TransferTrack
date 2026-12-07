import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Database } from "@/types/database";
import { getSupabaseConfiguration } from "./environment";

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

type CookieToSet = { name: string; value: string; options?: Parameters<NextResponse["cookies"]["set"]>[2] };

export function isSupabaseAuthCookieName(name: string): boolean {
  return name.startsWith("sb-") && name.includes("-auth-token");
}

const expiredCookieOptions = {
  ...sessionCookieOptions,
  maxAge: 0,
  expires: new Date(0),
};

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  let pendingCookies: CookieToSet[] = [];
  const { url, anonKey } = getSupabaseConfiguration();
  const client = createServerClient<Database>(url, anonKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        pendingCookies = cookiesToSet;
      },
    },
  });
  return Object.assign(client, {
    applyCookies<T extends NextResponse>(response: T): T {
      pendingCookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      return response;
    },
    clearAuthCookies<T extends NextResponse>(response: T): T {
      const names = new Set([
        ...cookieStore.getAll().map(({ name }) => name).filter(isSupabaseAuthCookieName),
        ...pendingCookies.map(({ name }) => name).filter(isSupabaseAuthCookieName),
      ]);
      names.forEach((name) => response.cookies.set(name, "", expiredCookieOptions));
      return response;
    },
  });
}