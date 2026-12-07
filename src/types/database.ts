export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      recipient_profiles: {
        Row: {
          id: string;
          name: string;
          email: string | null;
          phone: string | null;
          internal_notes: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          email?: string | null;
          phone?: string | null;
          internal_notes?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          email?: string | null;
          phone?: string | null;
          internal_notes?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      activity_logs: {
        Row: {
          id: number;
          actor_auth_user_id: string | null;
          action: string;
          target_type: string;
          target_key: string | null;
          occurred_at: string;
          summary: string;
          changes: Json;
          request_id: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      recipient_profile_self: {
        Row: { id: string; name: string };
        Relationships: [];
      };
      recipient_transfer_history: {
        Row: {
          id: string;
          title: string;
          amount: number;
          currency_code: string;
          transfer_date: string;
          method_name_snapshot: string;
          category_name_snapshot: string;
          notes: string | null;
          reference_number: string | null;
          created_at: string;
          updated_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      resolve_user_access: {
        Args: Record<string, never>;
        Returns: { role: string; recipient_profile_id: string | null; is_active: boolean }[];
      };
      get_recipient_account: {
        Args: { p_recipient_profile_id: string };
        Returns: {
          recipient_profile_id: string;
          name: string;
          email: string | null;
          is_active: boolean;
          auth_user_id: string | null;
        }[];
      };
      list_recipient_accounts: {
        Args: Record<string, never>;
        Returns: {
          recipient_profile_id: string;
          name: string;
          email: string | null;
          is_active: boolean;
          auth_user_id: string | null;
        }[];
      };
      begin_recipient_invitation: {
        Args: { p_recipient_profile_id: string; p_request_id: string };
        Returns: undefined;
      };
      complete_recipient_invitation: {
        Args: { p_recipient_profile_id: string; p_auth_user_id: string; p_request_id: string };
        Returns: undefined;
      };
      record_auth_operation_failure: {
        Args: { p_request_id: string; p_operation: string; p_recipient_profile_id: string };
        Returns: undefined;
      };
      begin_recipient_deactivation: {
        Args: { p_recipient_profile_id: string; p_request_id: string };
        Returns: string;
      };
      complete_recipient_deactivation: {
        Args: { p_recipient_profile_id: string; p_request_id: string };
        Returns: undefined;
      };
      begin_recipient_reactivation: {
        Args: { p_recipient_profile_id: string; p_request_id: string };
        Returns: string;
      };
      complete_recipient_reactivation: {
        Args: { p_recipient_profile_id: string; p_request_id: string };
        Returns: undefined;
      };
      list_auth_operations: {
        Args: Record<string, never>;
        Returns: {
          request_id: string;
          operation: string;
          recipient_profile_id: string;
          auth_user_id: string | null;
          contact_email: string | null;
          is_active: boolean;
          outcome: string;
          created_at: string;
        }[];
      };
      record_admin_auth_event: {
        Args: { p_event: string; p_request_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
