import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  runDeactivation,
  runInvitation,
  runReactivation,
  runReconciliation,
} from "@/server/services/account-lifecycle";
import {
  ProviderOperationError,
  type AccountLifecycleStore,
  type AuthAdminGateway,
  type AuthOperation,
  type ProviderIdentity,
  type RecipientAccount,
} from "@/server/services/account-lifecycle-types";

const profileId = "10000000-0000-4000-8000-000000000001";
const authUserId = "77777777-7777-4777-8777-777777777777";
const requestId = "20000000-0000-4000-8000-000000000001";
const email = "recipient@fixture.invalid";
const redirectTo = "http://127.0.0.1:3000/auth/callback";
const identity: ProviderIdentity = { id: authUserId, email, banned: false };
const account: RecipientAccount = {
  recipientProfileId: profileId,
  name: "Recipient",
  email,
  isActive: true,
  authUserId: null,
};

function operation(kind: AuthOperation["operation"], outcome: AuthOperation["outcome"] = "pending"): AuthOperation {
  return {
    requestId,
    operation: kind,
    recipientProfileId: profileId,
    authUserId: kind === "invite" ? null : authUserId,
    contactEmail: email,
    isActive: kind === "invite",
    outcome,
    createdAt: new Date().toISOString(),
  };
}

function storeMock(overrides: Partial<AccountLifecycleStore> = {}): AccountLifecycleStore {
  return {
    getRecipientAccount: vi.fn().mockResolvedValue(account),
    listRecipientAccounts: vi.fn().mockResolvedValue([account]),
    listAuthOperations: vi.fn().mockResolvedValue([]),
    beginInvitation: vi.fn().mockResolvedValue(undefined),
    completeInvitation: vi.fn().mockResolvedValue(undefined),
    recordFailure: vi.fn().mockResolvedValue(undefined),
    beginDeactivation: vi.fn().mockResolvedValue(authUserId),
    completeDeactivation: vi.fn().mockResolvedValue(undefined),
    beginReactivation: vi.fn().mockResolvedValue(authUserId),
    completeReactivation: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function gatewayMock(overrides: Partial<AuthAdminGateway> = {}): AuthAdminGateway {
  return {
    invite: vi.fn().mockResolvedValue(identity),
    findByEmail: vi.fn().mockResolvedValue([identity]),
    getById: vi.fn().mockResolvedValue(identity),
    ban: vi.fn().mockResolvedValue(undefined),
    unban: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("account lifecycle orchestration", () => {
  it("links the exact provider-returned Auth UUID and never accepts a client identity", async () => {
    const store = storeMock();
    const gateway = gatewayMock();
    const result = await runInvitation(store, gateway, profileId, requestId, redirectTo);
    expect(result.status).toBe("invited");
    expect(gateway.invite).toHaveBeenCalledWith(email, redirectTo);
    expect(store.completeInvitation).toHaveBeenCalledWith(profileId, authUserId, requestId);
  });

  it("rejects an incorrect provider identity without attempting a mapping", async () => {
    const store = storeMock();
    const gateway = gatewayMock({ invite: vi.fn().mockResolvedValue({ ...identity, id: "88888888-8888-4888-8888-888888888888", email: "other@fixture.invalid" }) });
    const result = await runInvitation(store, gateway, profileId, requestId, redirectTo);
    expect(result.status).toBe("failed");
    expect(store.completeInvitation).not.toHaveBeenCalled();
    expect(store.recordFailure).toHaveBeenCalledWith(requestId, "invite", profileId);
  });

  it("keeps invite pending when linking fails and reconciles by exact provider identity", async () => {
    const store = storeMock({
      completeInvitation: vi.fn().mockRejectedValueOnce(new Error("database unavailable")).mockResolvedValue(undefined),
      listAuthOperations: vi.fn().mockResolvedValue([operation("invite")]),
    });
    const gateway = gatewayMock();
    expect((await runInvitation(store, gateway, profileId, requestId, redirectTo)).status).toBe("pending");
    expect(store.recordFailure).not.toHaveBeenCalled();
    const reconciled = await runReconciliation(store, gateway, requestId, redirectTo);
    expect(reconciled.status).toBe("invited");
    expect(gateway.findByEmail).toHaveBeenCalledWith(email);
    expect(store.completeInvitation).toHaveBeenLastCalledWith(profileId, authUserId, requestId);
  });

  it("does not record a lost provider response as success or known failure", async () => {
    const store = storeMock();
    const gateway = gatewayMock({ invite: vi.fn().mockRejectedValue(new ProviderOperationError(false)) });
    const result = await runInvitation(store, gateway, profileId, requestId, redirectTo);
    expect(result.status).toBe("pending");
    expect(store.completeInvitation).not.toHaveBeenCalled();
    expect(store.recordFailure).not.toHaveBeenCalled();
  });

  it("keeps database denial first when provider ban fails", async () => {
    const store = storeMock();
    const gateway = gatewayMock({ ban: vi.fn().mockRejectedValue(new ProviderOperationError(true)) });
    const result = await runDeactivation(store, gateway, profileId, requestId);
    expect(store.beginDeactivation).toHaveBeenCalledWith(profileId, requestId);
    expect(gateway.ban).toHaveBeenCalledWith(authUserId);
    expect(store.recordFailure).toHaveBeenCalledWith(requestId, "ban", profileId);
    expect(store.completeDeactivation).not.toHaveBeenCalled();
    expect(result.status).toBe("failed");
    expect(result.message).toContain("deactivated");
  });

  it("fails closed when unban succeeds but database activation fails, then retries safely", async () => {
    const store = storeMock({
      getRecipientAccount: vi.fn().mockResolvedValue({ ...account, isActive: false, authUserId }),
      completeReactivation: vi.fn().mockRejectedValueOnce(new Error("database unavailable")).mockResolvedValue(undefined),
      listAuthOperations: vi.fn().mockResolvedValue([operation("unban")]),
    });
    const gateway = gatewayMock({ getById: vi.fn().mockResolvedValue({ ...identity, banned: false }) });
    const result = await runReactivation(store, gateway, profileId, requestId);
    expect(result.status).toBe("pending");
    expect(gateway.unban).toHaveBeenCalledWith(authUserId);
    expect(store.completeReactivation).toHaveBeenCalledWith(profileId, requestId);
    const reconciled = await runReconciliation(store, gateway, requestId, redirectTo);
    expect(reconciled.status).toBe("reactivated");
    expect(gateway.unban).toHaveBeenCalledTimes(1);
    expect(store.completeReactivation).toHaveBeenCalledTimes(2);
  });

  it("retries a failed provider ban during reconciliation without changing operation correlation", async () => {
    const store = storeMock({
      getRecipientAccount: vi.fn().mockResolvedValue({ ...account, isActive: false, authUserId }),
      listAuthOperations: vi.fn().mockResolvedValue([operation("ban", "failed")]),
    });
    const gateway = gatewayMock({ getById: vi.fn().mockResolvedValue({ ...identity, banned: false }) });
    const result = await runReconciliation(store, gateway, requestId, redirectTo);
    expect(result.status).toBe("deactivated");
    expect(gateway.ban).toHaveBeenCalledWith(authUserId);
    expect(store.completeDeactivation).toHaveBeenCalledWith(profileId, requestId);
  });

  it("leaves duplicate or conflicting mappings unresolved rather than linking another account", async () => {
    const store = storeMock({ completeInvitation: vi.fn().mockRejectedValue(new Error("duplicate mapping")) });
    const gateway = gatewayMock();
    const result = await runInvitation(store, gateway, profileId, requestId, redirectTo);
    expect(result.status).toBe("pending");
    expect(result.message).not.toContain("duplicate mapping");
  });
});
