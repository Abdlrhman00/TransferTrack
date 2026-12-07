import "server-only";

import type { ServerSupabase } from "@/server/auth/gates";
import type {
  AccountLifecycleStore,
  AuthOperation,
  AuthOperationKind,
  AuthOperationOutcome,
  RecipientAccount,
} from "./account-lifecycle-types";

function requireData<T>(result: { data: T | null; error: unknown }): T {
  if (result.error || result.data === null) throw new Error("Account lifecycle database operation failed.");
  return result.data;
}

function account(row: {
  recipient_profile_id: string;
  name: string;
  email: string | null;
  is_active: boolean;
  auth_user_id: string | null;
}): RecipientAccount {
  return {
    recipientProfileId: row.recipient_profile_id,
    name: row.name,
    email: row.email,
    isActive: row.is_active,
    authUserId: row.auth_user_id,
  };
}

export class SupabaseAccountLifecycleStore implements AccountLifecycleStore {
  constructor(private readonly supabase: ServerSupabase) {}

  async getRecipientAccount(recipientProfileId: string): Promise<RecipientAccount | null> {
    const { data, error } = await this.supabase.rpc("get_recipient_account", {
      p_recipient_profile_id: recipientProfileId,
    }).maybeSingle();
    if (error) throw new Error("Account lifecycle database operation failed.");
    return data ? account(data) : null;
  }

  async listRecipientAccounts(): Promise<RecipientAccount[]> {
    const { data, error } = await this.supabase.rpc("list_recipient_accounts");
    if (error) throw new Error("Account lifecycle database operation failed.");
    return data.map(account);
  }

  async listAuthOperations(): Promise<AuthOperation[]> {
    const { data, error } = await this.supabase.rpc("list_auth_operations");
    if (error) throw new Error("Account lifecycle database operation failed.");
    return data.map((row) => ({
      requestId: row.request_id,
      operation: row.operation as AuthOperationKind,
      recipientProfileId: row.recipient_profile_id,
      authUserId: row.auth_user_id,
      contactEmail: row.contact_email,
      isActive: row.is_active,
      outcome: row.outcome as AuthOperationOutcome,
      createdAt: row.created_at,
    }));
  }

  async beginInvitation(recipientProfileId: string, requestId: string): Promise<void> {
    const { error } = await this.supabase.rpc("begin_recipient_invitation", {
      p_recipient_profile_id: recipientProfileId,
      p_request_id: requestId,
    });
    if (error) throw new Error("Account lifecycle database operation failed.");
  }

  async completeInvitation(recipientProfileId: string, authUserId: string, requestId: string): Promise<void> {
    const { error } = await this.supabase.rpc("complete_recipient_invitation", {
      p_recipient_profile_id: recipientProfileId,
      p_auth_user_id: authUserId,
      p_request_id: requestId,
    });
    if (error) throw new Error("Account lifecycle database operation failed.");
  }

  async recordFailure(requestId: string, operation: AuthOperationKind, recipientProfileId: string): Promise<void> {
    const { error } = await this.supabase.rpc("record_auth_operation_failure", {
      p_request_id: requestId,
      p_operation: operation,
      p_recipient_profile_id: recipientProfileId,
    });
    if (error) throw new Error("Account lifecycle database operation failed.");
  }

  async beginDeactivation(recipientProfileId: string, requestId: string): Promise<string> {
    return requireData(await this.supabase.rpc("begin_recipient_deactivation", {
      p_recipient_profile_id: recipientProfileId,
      p_request_id: requestId,
    }));
  }

  async completeDeactivation(recipientProfileId: string, requestId: string): Promise<void> {
    const { error } = await this.supabase.rpc("complete_recipient_deactivation", {
      p_recipient_profile_id: recipientProfileId,
      p_request_id: requestId,
    });
    if (error) throw new Error("Account lifecycle database operation failed.");
  }

  async beginReactivation(recipientProfileId: string, requestId: string): Promise<string> {
    return requireData(await this.supabase.rpc("begin_recipient_reactivation", {
      p_recipient_profile_id: recipientProfileId,
      p_request_id: requestId,
    }));
  }

  async completeReactivation(recipientProfileId: string, requestId: string): Promise<void> {
    const { error } = await this.supabase.rpc("complete_recipient_reactivation", {
      p_recipient_profile_id: recipientProfileId,
      p_request_id: requestId,
    });
    if (error) throw new Error("Account lifecycle database operation failed.");
  }
}
