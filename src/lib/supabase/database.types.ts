export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      invitations: {
        Row: {
          accepted_at: string | null;
          auth_user_id: string | null;
          created_at: string;
          email: string;
          id: string;
          invited_by: string | null;
          revoked_at: string | null;
          send_count: number;
          sent_at: string | null;
          status: Database['public']['Enums']['invitation_status'];
          updated_at: string;
        };
        Insert: {
          accepted_at?: string | null;
          auth_user_id?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          send_count?: number;
          sent_at?: string | null;
          status?: Database['public']['Enums']['invitation_status'];
          updated_at?: string;
        };
        Update: {
          accepted_at?: string | null;
          auth_user_id?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          send_count?: number;
          sent_at?: string | null;
          status?: Database['public']['Enums']['invitation_status'];
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          access_status: Database['public']['Enums']['access_status'];
          created_at: string;
          display_name: string | null;
          email: string;
          id: string;
          role: Database['public']['Enums']['app_role'];
          updated_at: string;
        };
        Insert: {
          access_status?: Database['public']['Enums']['access_status'];
          created_at?: string;
          display_name?: string | null;
          email: string;
          id: string;
          role?: Database['public']['Enums']['app_role'];
          updated_at?: string;
        };
        Update: {
          access_status?: Database['public']['Enums']['access_status'];
          created_at?: string;
          display_name?: string | null;
          email?: string;
          id?: string;
          role?: Database['public']['Enums']['app_role'];
          updated_at?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          created_at: string;
          enabled: boolean;
          subscribed_at: string | null;
          unsubscribed_at: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          enabled?: boolean;
          subscribed_at?: string | null;
          unsubscribed_at?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          enabled?: boolean;
          subscribed_at?: string | null;
          unsubscribed_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_active_user: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      access_status: 'active' | 'revoked';
      app_role: 'admin' | 'visitor';
      invitation_status: 'pending' | 'accepted' | 'revoked' | 'expired';
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<TableName extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][TableName]['Row'];
