import "server-only";

import { randomUUID } from "node:crypto";
import { normalizeEmail } from "@/lib/auth-validation";
import { requireCurrentAdmin } from "@/server/auth/gates";
import { createSupabaseAuthAdminClient } from "@/server/supabase/auth-admin-client";
import { getAuthCallbackUrl, isUuid } from "@/server/supabase/environment";
import {
  ProviderOperationError,
  type AccountLifecycleStore,
  type AuthAdminGateway,
  type AuthOperation,
  type LifecycleResult,
} from "./account-lifecycle-types";
import { SupabaseAccountLifecycleStore } from "./supabase-account-lifecycle-store";
import { SupabaseAuthAdminGateway } from "./supabase-auth-admin-gateway";

function result(status: LifecycleResult["status"], requestId: string, message: string, stage?: LifecycleResult["stage"]): LifecycleResult {
  return { status, requestId, message, stage };
}

function pending(requestId: string, message = "The access change needs reconciliation before it is complete.", stage?: LifecycleResult["stage"]): LifecycleResult {
  return result("pending", requestId, message, stage);
}

async function recordKnownFailure(
  store: AccountLifecycleStore,
  operation: AuthOperation,
  error: unknown,
): Promise<LifecycleResult> {
  if (error instanceof ProviderOperationError && error.responseKnown) {
    try {
      await store.recordFailure(operation.requestId, operation.operation, operation.recipientProfileId);
      return result("failed", operation.requestId, "The provider could not complete the access operation. Retry or reconcile it.", "provider");
    } catch {
      return pending(operation.requestId, undefined, "database");
    }
  }
  return pending(operation.requestId, undefined, "provider");
}

export async function runInvitation(
  store: AccountLifecycleStore,
  gateway: AuthAdminGateway,
  recipientProfileId: string,
  requestId: string,
  redirectTo: string,
): Promise<LifecycleResult> {
  const account = await store.getRecipientAccount(recipientProfileId);
  if (!account || !account.isActive || !normalizeEmail(account.email)) {
    return result("failed", requestId, "The recipient is not eligible for invitation.");
  }
  if (account.authUserId) return result("already_provisioned", requestId, "Recipient access is already provisioned.");

  const operation: AuthOperation = {
    requestId,
    operation: "invite",
    recipientProfileId,
    authUserId: null,
    contactEmail: account.email,
    isActive: account.isActive,
    outcome: "pending",
    createdAt: new Date().toISOString(),
  };
  try {
    await store.beginInvitation(recipientProfileId, requestId);
  } catch {
    return pending(requestId, undefined, "intent");
  }

  let invited: { id: string; email: string | null };
  try {
    invited = await gateway.invite(normalizeEmail(account.email)!, redirectTo);
  } catch (error) {
    return recordKnownFailure(store, operation, error);
  }
  if (!isUuid(invited.id) || normalizeEmail(invited.email) !== normalizeEmail(account.email)) {
    return recordKnownFailure(store, operation, new ProviderOperationError(true));
  }
  try {
    await store.completeInvitation(recipientProfileId, invited.id, requestId);
    return result("invited", requestId, "Recipient access was provisioned.");
  } catch {
    // The RPC atomically rolls back mapping/link/outcome when any part fails.
    return pending(requestId, undefined, "mapping");
  }
}

export async function runDeactivation(
  store: AccountLifecycleStore,
  gateway: AuthAdminGateway,
  recipientProfileId: string,
  requestId: string,
): Promise<LifecycleResult> {
  const operation: AuthOperation = {
    requestId,
    operation: "ban",
    recipientProfileId,
    authUserId: null,
    contactEmail: null,
    isActive: false,
    outcome: "pending",
    createdAt: new Date().toISOString(),
  };
  let authUserId: string;
  try {
    authUserId = await store.beginDeactivation(recipientProfileId, requestId);
  } catch {
    return pending(requestId);
  }
  try {
    await gateway.ban(authUserId);
  } catch (error) {
    const failure = await recordKnownFailure(store, operation, error);
    return { ...failure, message: "Recipient access is deactivated; provider synchronization still needs attention." };
  }
  try {
    await store.completeDeactivation(recipientProfileId, requestId);
    return result("deactivated", requestId, "Recipient access was deactivated.");
  } catch {
    return pending(requestId, "Recipient access is deactivated; the operation outcome needs reconciliation.");
  }
}

export async function runReactivation(
  store: AccountLifecycleStore,
  gateway: AuthAdminGateway,
  recipientProfileId: string,
  requestId: string,
): Promise<LifecycleResult> {
  const operation: AuthOperation = {
    requestId,
    operation: "unban",
    recipientProfileId,
    authUserId: null,
    contactEmail: null,
    isActive: false,
    outcome: "pending",
    createdAt: new Date().toISOString(),
  };
  let authUserId: string;
  try {
    authUserId = await store.beginReactivation(recipientProfileId, requestId);
  } catch {
    return pending(requestId);
  }
  try {
    await gateway.unban(authUserId);
  } catch (error) {
    return recordKnownFailure(store, operation, error);
  }
  try {
    await store.completeReactivation(recipientProfileId, requestId);
    return result("reactivated", requestId, "Recipient access was reactivated.");
  } catch {
    return pending(requestId, "Provider access was restored; database activation still needs reconciliation.");
  }
}

export async function runReconciliation(
  store: AccountLifecycleStore,
  gateway: AuthAdminGateway,
  requestId: string,
  redirectTo: string,
): Promise<LifecycleResult> {
  const operations = await store.listAuthOperations();
  const operation = operations.find((candidate) => candidate.requestId === requestId);
  if (!operation) return result("failed", requestId, "The access operation could not be found.");
  if (operation.outcome === "succeeded") {
    const status = operation.operation === "invite" ? "invited" : operation.operation === "ban" ? "deactivated" : "reactivated";
    return result(status, requestId, "The access operation is already complete.");
  }

  const account = await store.getRecipientAccount(operation.recipientProfileId);
  if (!account) return result("failed", requestId, "The access operation could not be found.");

  if (operation.operation === "invite") {
    if (!account.isActive || !normalizeEmail(account.email)) return result("failed", requestId, "The recipient is not eligible for invitation.");
    let identities;
    try {
      identities = await gateway.findByEmail(normalizeEmail(account.email)!);
      if (identities.length === 0) identities = [await gateway.invite(normalizeEmail(account.email)!, redirectTo)];
    } catch (error) {
      return recordKnownFailure(store, operation, error);
    }
    if (identities.length !== 1 || normalizeEmail(identities[0]?.email) !== normalizeEmail(account.email)) {
      return pending(requestId, "Multiple or mismatched provider identities require operator review; no mapping was changed.");
    }
    try {
      await store.completeInvitation(operation.recipientProfileId, identities[0].id, requestId);
      return result("invited", requestId, "Recipient access was reconciled and provisioned.");
    } catch {
      return pending(requestId);
    }
  }

  const authUserId = account.authUserId;
  if (!authUserId) return result("failed", requestId, "The recipient has no linked provider identity.");
  try {
    const providerIdentity = await gateway.getById(authUserId);
    if (!providerIdentity) return pending(requestId);
    if (operation.operation === "ban" && !providerIdentity.banned) await gateway.ban(authUserId);
    if (operation.operation === "unban" && providerIdentity.banned) await gateway.unban(authUserId);
  } catch (error) {
    return recordKnownFailure(store, operation, error);
  }
  try {
    if (operation.operation === "ban") {
      await store.completeDeactivation(operation.recipientProfileId, requestId);
      return result("deactivated", requestId, "Recipient deactivation was reconciled.");
    }
    await store.completeReactivation(operation.recipientProfileId, requestId);
    return result("reactivated", requestId, "Recipient reactivation was reconciled.");
  } catch {
    return pending(requestId);
  }
}

async function dependencies() {
  const access = await requireCurrentAdmin();
  return {
    store: new SupabaseAccountLifecycleStore(access.supabase),
    gateway: new SupabaseAuthAdminGateway(createSupabaseAuthAdminClient()),
  };
}

export async function provisionRecipientAccess(recipientProfileId: string, requestId = randomUUID()) {
  const { store, gateway } = await dependencies();
  return runInvitation(store, gateway, recipientProfileId, requestId, getAuthCallbackUrl());
}

export async function deactivateRecipientAccess(recipientProfileId: string, requestId = randomUUID()) {
  const { store, gateway } = await dependencies();
  return runDeactivation(store, gateway, recipientProfileId, requestId);
}

export async function reactivateRecipientAccess(recipientProfileId: string, requestId = randomUUID()) {
  const { store, gateway } = await dependencies();
  return runReactivation(store, gateway, recipientProfileId, requestId);
}

export async function reconcileRecipientAccess(requestId: string) {
  const { store, gateway } = await dependencies();
  return runReconciliation(store, gateway, requestId, getAuthCallbackUrl());
}

export async function getAdminAccountSnapshot() {
  const access = await requireCurrentAdmin();
  const store = new SupabaseAccountLifecycleStore(access.supabase);
  const [accounts, operations] = await Promise.all([store.listRecipientAccounts(), store.listAuthOperations()]);
  return { accounts, operations };
}
