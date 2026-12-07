export type RecipientAccount = {
  recipientProfileId: string;
  name: string;
  email: string | null;
  isActive: boolean;
  authUserId: string | null;
};

export type AuthOperationKind = "invite" | "ban" | "unban";
export type AuthOperationOutcome = "pending" | "succeeded" | "failed";

export type AuthOperation = {
  requestId: string;
  operation: AuthOperationKind;
  recipientProfileId: string;
  authUserId: string | null;
  contactEmail: string | null;
  isActive: boolean;
  outcome: AuthOperationOutcome;
  createdAt: string;
};

export type ProviderIdentity = { id: string; email: string | null; banned: boolean };

export interface AccountLifecycleStore {
  getRecipientAccount(recipientProfileId: string): Promise<RecipientAccount | null>;
  listRecipientAccounts(): Promise<RecipientAccount[]>;
  listAuthOperations(): Promise<AuthOperation[]>;
  beginInvitation(recipientProfileId: string, requestId: string): Promise<void>;
  completeInvitation(recipientProfileId: string, authUserId: string, requestId: string): Promise<void>;
  recordFailure(requestId: string, operation: AuthOperationKind, recipientProfileId: string): Promise<void>;
  beginDeactivation(recipientProfileId: string, requestId: string): Promise<string>;
  completeDeactivation(recipientProfileId: string, requestId: string): Promise<void>;
  beginReactivation(recipientProfileId: string, requestId: string): Promise<string>;
  completeReactivation(recipientProfileId: string, requestId: string): Promise<void>;
}

export interface AuthAdminGateway {
  invite(email: string, redirectTo: string): Promise<ProviderIdentity>;
  findByEmail(email: string): Promise<ProviderIdentity[]>;
  getById(authUserId: string): Promise<ProviderIdentity | null>;
  ban(authUserId: string): Promise<void>;
  unban(authUserId: string): Promise<void>;
}

export class ProviderOperationError extends Error {
  constructor(public readonly responseKnown: boolean) {
    super("Authentication provider operation failed.");
    this.name = "ProviderOperationError";
  }
}

export type LifecycleResult = {
  status: "invited" | "deactivated" | "reactivated" | "already_provisioned" | "pending" | "failed";
  requestId: string;
  message: string;
  stage?: "intent" | "provider" | "mapping" | "database";
};
