import "server-only";

import { normalizeEmail } from "@/lib/auth-validation";
import { createSupabaseAuthAdminClient } from "@/server/supabase/auth-admin-client";
import { isUuid } from "@/server/supabase/environment";
import { ProviderOperationError, type AuthAdminGateway, type ProviderIdentity } from "./account-lifecycle-types";

type AuthAdminClient = ReturnType<typeof createSupabaseAuthAdminClient>;

function knownFailure(error: { status?: number } | null): boolean {
  return Boolean(error?.status && error.status >= 400 && error.status < 500);
}

function identity(user: { id: string; email?: string; banned_until?: string }): ProviderIdentity {
  if (!isUuid(user.id)) throw new ProviderOperationError(false);
  const bannedUntil = user.banned_until ? Date.parse(user.banned_until) : Number.NaN;
  return {
    id: user.id,
    email: user.email ?? null,
    banned: Number.isFinite(bannedUntil) && bannedUntil > Date.now(),
  };
}

export class SupabaseAuthAdminGateway implements AuthAdminGateway {
  constructor(private readonly client: AuthAdminClient) {}

  async invite(email: string, redirectTo: string): Promise<ProviderIdentity> {
    try {
      const { data, error } = await this.client.auth.admin.inviteUserByEmail(email, { redirectTo });
      if (error) throw new ProviderOperationError(knownFailure(error));
      return identity(data.user);
    } catch (error) {
      if (error instanceof ProviderOperationError) throw error;
      throw new ProviderOperationError(false);
    }
  }

  async findByEmail(email: string): Promise<ProviderIdentity[]> {
    const expected = normalizeEmail(email);
    if (!expected) return [];
    const matches: ProviderIdentity[] = [];
    try {
      for (let page = 1; page <= 50; page += 1) {
        const { data, error } = await this.client.auth.admin.listUsers({ page, perPage: 100 });
        if (error) throw new ProviderOperationError(knownFailure(error));
        for (const user of data.users) {
          if (normalizeEmail(user.email) === expected) matches.push(identity(user));
        }
        if (data.users.length < 100) return matches;
      }
    } catch (error) {
      if (error instanceof ProviderOperationError) throw error;
      throw new ProviderOperationError(false);
    }
    throw new ProviderOperationError(false);
  }

  async getById(authUserId: string): Promise<ProviderIdentity | null> {
    try {
      const { data, error } = await this.client.auth.admin.getUserById(authUserId);
      if (error) {
        if (error.status === 404) return null;
        throw new ProviderOperationError(knownFailure(error));
      }
      return identity(data.user);
    } catch (error) {
      if (error instanceof ProviderOperationError) throw error;
      throw new ProviderOperationError(false);
    }
  }

  async ban(authUserId: string): Promise<void> {
    await this.update(authUserId, "876600h");
  }

  async unban(authUserId: string): Promise<void> {
    await this.update(authUserId, "none");
  }

  private async update(authUserId: string, banDuration: string): Promise<void> {
    try {
      const { error } = await this.client.auth.admin.updateUserById(authUserId, { ban_duration: banDuration });
      if (error) throw new ProviderOperationError(knownFailure(error));
    } catch (error) {
      if (error instanceof ProviderOperationError) throw error;
      throw new ProviderOperationError(false);
    }
  }
}
