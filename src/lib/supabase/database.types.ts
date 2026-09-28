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
      media_ingests: {
        Row: {
          attempt_count: number;
          captured_at: string | null;
          captured_local_at: string | null;
          capture_timezone: string | null;
          checksum_sha256: string | null;
          created_at: string;
          declared_mime_type: string;
          detected_format: string | null;
          display_storage_path: string | null;
          exact_latitude: number | null;
          exact_longitude: number | null;
          height: number | null;
          id: string;
          last_error_code: string | null;
          last_error_message: string | null;
          original_deleted_at: string | null;
          original_filename: string;
          original_storage_path: string;
          processed_at: string | null;
          size_bytes: number;
          state: Database['public']['Enums']['media_ingest_state'];
          suggested_city: string | null;
          suggested_country_code: string | null;
          suggested_region: string | null;
          suggestion_distance_km: number | null;
          suggestion_source: Database['public']['Enums']['city_suggestion_source'];
          thumbnail_storage_path: string | null;
          updated_at: string;
          uploaded_by: string;
          width: number | null;
        };
        Insert: {
          attempt_count?: number;
          captured_at?: string | null;
          captured_local_at?: string | null;
          capture_timezone?: string | null;
          checksum_sha256?: string | null;
          created_at?: string;
          declared_mime_type: string;
          detected_format?: string | null;
          display_storage_path?: string | null;
          exact_latitude?: number | null;
          exact_longitude?: number | null;
          height?: number | null;
          id?: string;
          last_error_code?: string | null;
          last_error_message?: string | null;
          original_deleted_at?: string | null;
          original_filename: string;
          original_storage_path: string;
          processed_at?: string | null;
          size_bytes: number;
          state?: Database['public']['Enums']['media_ingest_state'];
          suggested_city?: string | null;
          suggested_country_code?: string | null;
          suggested_region?: string | null;
          suggestion_distance_km?: number | null;
          suggestion_source?: Database['public']['Enums']['city_suggestion_source'];
          thumbnail_storage_path?: string | null;
          updated_at?: string;
          uploaded_by: string;
          width?: number | null;
        };
        Update: {
          attempt_count?: number;
          captured_at?: string | null;
          captured_local_at?: string | null;
          capture_timezone?: string | null;
          checksum_sha256?: string | null;
          created_at?: string;
          declared_mime_type?: string;
          detected_format?: string | null;
          display_storage_path?: string | null;
          exact_latitude?: number | null;
          exact_longitude?: number | null;
          height?: number | null;
          id?: string;
          last_error_code?: string | null;
          last_error_message?: string | null;
          original_deleted_at?: string | null;
          original_filename?: string;
          original_storage_path?: string;
          processed_at?: string | null;
          size_bytes?: number;
          state?: Database['public']['Enums']['media_ingest_state'];
          suggested_city?: string | null;
          suggested_country_code?: string | null;
          suggested_region?: string | null;
          suggestion_distance_km?: number | null;
          suggestion_source?: Database['public']['Enums']['city_suggestion_source'];
          thumbnail_storage_path?: string | null;
          updated_at?: string;
          uploaded_by?: string;
          width?: number | null;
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
      city_suggestion_source: 'none' | 'local_catalog' | 'mapbox' | 'manual';
      media_ingest_state:
        | 'awaiting_upload'
        | 'processing'
        | 'cleanup_pending'
        | 'ready'
        | 'failed';
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<TableName extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][TableName]['Row'];
