export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      operations_runs: {
        Row: {
          run_day: string;
          claimed_at: string;
          finished_at: string | null;
          state: string;
          summary: Json;
        };
        Insert: {
          run_day: string;
          claimed_at?: string;
          finished_at?: string | null;
          state?: string;
          summary?: Json;
        };
        Update: {
          claimed_at?: string;
          finished_at?: string | null;
          state?: string;
          summary?: Json;
        };
        Relationships: [];
      };
      request_limits: {
        Row: { key_hash: string; request_count: number; expires_at: string };
        Insert: { key_hash: string; request_count: number; expires_at: string };
        Update: {
          key_hash?: string;
          request_count?: number;
          expires_at?: string;
        };
        Relationships: [];
      };
      email_deliveries: {
        Row: {
          attempt_count: number;
          claimed_at: string | null;
          created_at: string;
          id: string;
          last_error: string | null;
          next_attempt_at: string;
          post_slug: string | null;
          poll_id: string | null;
          post_title: string;
          provider_message_id: string | null;
          publication_event_id: string | null;
          recipient_email: string;
          recipient_user_id: string;
          sent_at: string | null;
          state: Database['public']['Enums']['email_delivery_state'];
          updated_at: string;
        };
        Insert: {
          attempt_count?: number;
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          post_slug?: string | null;
          poll_id?: string | null;
          post_title: string;
          provider_message_id?: string | null;
          publication_event_id?: string | null;
          recipient_email: string;
          recipient_user_id: string;
          sent_at?: string | null;
          state?: Database['public']['Enums']['email_delivery_state'];
          updated_at?: string;
        };
        Update: {
          attempt_count?: number;
          claimed_at?: string | null;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          post_slug?: string | null;
          poll_id?: string | null;
          post_title?: string;
          provider_message_id?: string | null;
          publication_event_id?: string | null;
          recipient_email?: string;
          recipient_user_id?: string;
          sent_at?: string | null;
          state?: Database['public']['Enums']['email_delivery_state'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'email_deliveries_poll_id_fkey';
            columns: ['poll_id'];
            isOneToOne: false;
            referencedRelation: 'polls';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'email_deliveries_publication_event_id_fkey';
            columns: ['publication_event_id'];
            isOneToOne: false;
            referencedRelation: 'publication_events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'email_deliveries_recipient_user_id_fkey';
            columns: ['recipient_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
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
        Relationships: [
          {
            foreignKeyName: 'invitations_invited_by_fkey';
            columns: ['invited_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      media: {
        Row: {
          alt_text: string;
          caption: string | null;
          captured_at: string | null;
          created_at: string;
          id: string;
          kind: Database['public']['Enums']['media_kind'];
          position: number;
          section_id: string;
          updated_at: string;
        };
        Insert: {
          alt_text?: string;
          caption?: string | null;
          captured_at?: string | null;
          created_at?: string;
          id?: string;
          kind: Database['public']['Enums']['media_kind'];
          position: number;
          section_id: string;
          updated_at?: string;
        };
        Update: {
          alt_text?: string;
          caption?: string | null;
          captured_at?: string | null;
          created_at?: string;
          id?: string;
          kind?: Database['public']['Enums']['media_kind'];
          position?: number;
          section_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'media_section_id_fkey';
            columns: ['section_id'];
            isOneToOne: false;
            referencedRelation: 'post_sections';
            referencedColumns: ['id'];
          },
        ];
      };
      media_ingests: {
        Row: {
          attached_media_id: string | null;
          attempt_count: number;
          capture_timezone: string | null;
          captured_at: string | null;
          captured_local_at: string | null;
          checksum_sha256: string | null;
          consumed_at: string | null;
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
          attached_media_id?: string | null;
          attempt_count?: number;
          capture_timezone?: string | null;
          captured_at?: string | null;
          captured_local_at?: string | null;
          checksum_sha256?: string | null;
          consumed_at?: string | null;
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
          attached_media_id?: string | null;
          attempt_count?: number;
          capture_timezone?: string | null;
          captured_at?: string | null;
          captured_local_at?: string | null;
          checksum_sha256?: string | null;
          consumed_at?: string | null;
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
        Relationships: [
          {
            foreignKeyName: 'media_ingests_attached_media_id_fkey';
            columns: ['attached_media_id'];
            isOneToOne: true;
            referencedRelation: 'media';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'media_ingests_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      photo_assets: {
        Row: {
          checksum_sha256: string;
          created_at: string;
          display_storage_path: string;
          height: number;
          ingest_id: string;
          media_id: string;
          thumbnail_storage_path: string;
          width: number;
        };
        Insert: {
          checksum_sha256: string;
          created_at?: string;
          display_storage_path: string;
          height: number;
          ingest_id: string;
          media_id: string;
          thumbnail_storage_path: string;
          width: number;
        };
        Update: {
          checksum_sha256?: string;
          created_at?: string;
          display_storage_path?: string;
          height?: number;
          ingest_id?: string;
          media_id?: string;
          thumbnail_storage_path?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'photo_assets_ingest_id_fkey';
            columns: ['ingest_id'];
            isOneToOne: true;
            referencedRelation: 'media_ingests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'photo_assets_media_id_fkey';
            columns: ['media_id'];
            isOneToOne: true;
            referencedRelation: 'media';
            referencedColumns: ['id'];
          },
        ];
      };
      places: {
        Row: {
          active: boolean;
          country_code: string;
          created_at: string;
          created_by: string;
          id: string;
          name: string;
          region: string | null;
          representative_latitude: number | null;
          representative_longitude: number | null;
          slug: string;
          summary: string | null;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          country_code: string;
          created_at?: string;
          created_by: string;
          id?: string;
          name: string;
          region?: string | null;
          representative_latitude?: number | null;
          representative_longitude?: number | null;
          slug: string;
          summary?: string | null;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          country_code?: string;
          created_at?: string;
          created_by?: string;
          id?: string;
          name?: string;
          region?: string | null;
          representative_latitude?: number | null;
          representative_longitude?: number | null;
          slug?: string;
          summary?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'places_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      poll_options: {
        Row: {
          created_at: string;
          id: string;
          label: string;
          place_id: string | null;
          poll_id: string;
          position: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          label: string;
          place_id?: string | null;
          poll_id: string;
          position: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          label?: string;
          place_id?: string | null;
          poll_id?: string;
          position?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'poll_options_place_id_fkey';
            columns: ['place_id'];
            isOneToOne: false;
            referencedRelation: 'places';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'poll_options_poll_id_fkey';
            columns: ['poll_id'];
            isOneToOne: false;
            referencedRelation: 'polls';
            referencedColumns: ['id'];
          },
        ];
      };
      poll_votes: {
        Row: {
          created_at: string;
          option_id: string;
          poll_id: string;
          updated_at: string;
          user_id: string;
          voted_at: string;
        };
        Insert: {
          created_at?: string;
          option_id: string;
          poll_id: string;
          updated_at?: string;
          user_id: string;
          voted_at?: string;
        };
        Update: {
          created_at?: string;
          option_id?: string;
          poll_id?: string;
          updated_at?: string;
          user_id?: string;
          voted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'poll_votes_option_belongs_to_poll';
            columns: ['option_id', 'poll_id'];
            isOneToOne: false;
            referencedRelation: 'poll_options';
            referencedColumns: ['id', 'poll_id'];
          },
          {
            foreignKeyName: 'poll_votes_poll_id_fkey';
            columns: ['poll_id'];
            isOneToOne: false;
            referencedRelation: 'polls';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'poll_votes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      polls: {
        Row: {
          closes_at: string | null;
          created_at: string;
          created_by: string;
          description: string;
          id: string;
          opens_at: string;
          question: string;
          state: Database['public']['Enums']['poll_state'];
          updated_at: string;
        };
        Insert: {
          closes_at?: string | null;
          created_at?: string;
          created_by: string;
          description?: string;
          id?: string;
          opens_at?: string;
          question: string;
          state?: Database['public']['Enums']['poll_state'];
          updated_at?: string;
        };
        Update: {
          closes_at?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string;
          id?: string;
          opens_at?: string;
          question?: string;
          state?: Database['public']['Enums']['poll_state'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'polls_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      post_sections: {
        Row: {
          anchor: string;
          body: string;
          created_at: string;
          heading: string;
          id: string;
          place_id: string | null;
          position: number;
          post_id: string;
          updated_at: string;
        };
        Insert: {
          anchor: string;
          body?: string;
          created_at?: string;
          heading: string;
          id?: string;
          place_id?: string | null;
          position: number;
          post_id: string;
          updated_at?: string;
        };
        Update: {
          anchor?: string;
          body?: string;
          created_at?: string;
          heading?: string;
          id?: string;
          place_id?: string | null;
          position?: number;
          post_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_sections_place_id_fkey';
            columns: ['place_id'];
            isOneToOne: false;
            referencedRelation: 'places';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_sections_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
        ];
      };
      posts: {
        Row: {
          archived_at: string | null;
          created_at: string;
          created_by: string;
          first_published_at: string | null;
          id: string;
          slug: string;
          state: Database['public']['Enums']['post_state'];
          summary: string;
          title: string;
          trip_end: string | null;
          trip_start: string | null;
          updated_at: string;
          updated_by: string;
        };
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          created_by: string;
          first_published_at?: string | null;
          id?: string;
          slug: string;
          state?: Database['public']['Enums']['post_state'];
          summary?: string;
          title: string;
          trip_end?: string | null;
          trip_start?: string | null;
          updated_at?: string;
          updated_by: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          created_by?: string;
          first_published_at?: string | null;
          id?: string;
          slug?: string;
          state?: Database['public']['Enums']['post_state'];
          summary?: string;
          title?: string;
          trip_end?: string | null;
          trip_start?: string | null;
          updated_at?: string;
          updated_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'posts_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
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
      publication_events: {
        Row: {
          created_at: string;
          id: string;
          initiated_by: string;
          post_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          initiated_by: string;
          post_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          initiated_by?: string;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'publication_events_initiated_by_fkey';
            columns: ['initiated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'publication_events_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: true;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
        ];
      };
      subscriptions: {
        Row: {
          created_at: string;
          enabled: boolean;
          stories_enabled: boolean;
          polls_enabled: boolean;
          subscribed_at: string | null;
          unsubscribed_at: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          enabled?: boolean;
          stories_enabled?: boolean;
          polls_enabled?: boolean;
          subscribed_at?: string | null;
          unsubscribed_at?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          enabled?: boolean;
          stories_enabled?: boolean;
          polls_enabled?: boolean;
          subscribed_at?: string | null;
          unsubscribed_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subscriptions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      video_assets: {
        Row: {
          created_at: string;
          external_id: string;
          media_id: string;
          provider: Database['public']['Enums']['video_provider'];
          start_seconds: number;
          thumbnail_url: string | null;
        };
        Insert: {
          created_at?: string;
          external_id: string;
          media_id: string;
          provider: Database['public']['Enums']['video_provider'];
          start_seconds?: number;
          thumbnail_url?: string | null;
        };
        Update: {
          created_at?: string;
          external_id?: string;
          media_id?: string;
          provider?: Database['public']['Enums']['video_provider'];
          start_seconds?: number;
          thumbnail_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'video_assets_media_id_fkey';
            columns: ['media_id'];
            isOneToOne: true;
            referencedRelation: 'media';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      claim_operations_run: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      operations_metrics: { Args: Record<PropertyKey, never>; Returns: Json };
      add_youtube_media: {
        Args: {
          p_actor_id: string;
          p_alt_text: string;
          p_caption: string;
          p_external_id: string;
          p_section_id: string;
          p_start_seconds: number;
        };
        Returns: string;
      };
      archive_post: {
        Args: { p_actor_id: string; p_post_id: string };
        Returns: undefined;
      };
      unarchive_post: {
        Args: { p_actor_id: string; p_post_id: string };
        Returns: undefined;
      };
      delete_post: {
        Args: { p_actor_id: string; p_post_id: string };
        Returns: undefined;
      };
      delete_archived_poll: {
        Args: { p_actor_id: string; p_poll_id: string };
        Returns: undefined;
      };
      attach_ingest_photo: {
        Args: {
          p_actor_id: string;
          p_alt_text: string;
          p_caption: string;
          p_ingest_id: string;
          p_section_id: string;
        };
        Returns: string;
      };
      archive_poll: {
        Args: { p_actor_id: string; p_poll_id: string };
        Returns: undefined;
      };
      cast_poll_vote: {
        Args: { p_option_id: string; p_poll_id: string };
        Returns: undefined;
      };
      consume_request_limit: {
        Args: {
          p_key_hash: string;
          p_max_requests: number;
          p_window_seconds: number;
        };
        Returns: boolean;
      };
      claim_email_deliveries: {
        Args: { p_limit?: number };
        Returns: {
          attempt_count: number;
          claimed_at: string | null;
          created_at: string;
          id: string;
          last_error: string | null;
          next_attempt_at: string;
          post_slug: string | null;
          poll_id: string | null;
          post_title: string;
          provider_message_id: string | null;
          publication_event_id: string | null;
          recipient_email: string;
          recipient_user_id: string;
          sent_at: string | null;
          state: Database['public']['Enums']['email_delivery_state'];
          updated_at: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'email_deliveries';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      close_poll: {
        Args: { p_actor_id: string; p_poll_id: string };
        Returns: undefined;
      };
      unarchive_poll: {
        Args: { p_actor_id: string; p_poll_id: string };
        Returns: undefined;
      };
      create_poll: {
        Args: {
          p_actor_id: string;
          p_closes_at: string | null;
          p_description: string;
          p_option_labels: string[];
          p_option_place_ids: Array<string | null>;
          p_question: string;
        };
        Returns: string;
      };
      get_poll_results: {
        Args: { p_poll_id: string };
        Returns: {
          option_id: string;
          vote_count: number;
        }[];
      };
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      move_post_section: {
        Args: { p_actor_id: string; p_direction: number; p_section_id: string };
        Returns: undefined;
      };
      move_section_media: {
        Args: { p_actor_id: string; p_direction: number; p_media_id: string };
        Returns: undefined;
      };
      publish_post: {
        Args: { p_actor_id: string; p_post_id: string };
        Returns: boolean;
      };
      require_active_admin: {
        Args: { p_actor_id: string };
        Returns: undefined;
      };
      unpublish_post: {
        Args: { p_actor_id: string; p_post_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      access_status: 'active' | 'revoked';
      app_role: 'admin' | 'visitor';
      city_suggestion_source: 'none' | 'local_catalog' | 'mapbox' | 'manual';
      email_delivery_state:
        'pending' | 'processing' | 'retry' | 'sent' | 'cancelled' | 'failed';
      invitation_status: 'pending' | 'accepted' | 'revoked' | 'expired';
      media_ingest_state:
        | 'awaiting_upload'
        | 'processing'
        | 'cleanup_pending'
        | 'ready'
        | 'failed';
      media_kind: 'photo' | 'video';
      post_state: 'draft' | 'published' | 'unpublished';
      poll_state: 'open' | 'closed' | 'archived';
      video_provider: 'youtube';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      access_status: ['active', 'revoked'],
      app_role: ['admin', 'visitor'],
      city_suggestion_source: ['none', 'local_catalog', 'mapbox', 'manual'],
      email_delivery_state: [
        'pending',
        'processing',
        'retry',
        'sent',
        'cancelled',
        'failed',
      ],
      invitation_status: ['pending', 'accepted', 'revoked', 'expired'],
      media_ingest_state: [
        'awaiting_upload',
        'processing',
        'cleanup_pending',
        'ready',
        'failed',
      ],
      media_kind: ['photo', 'video'],
      post_state: ['draft', 'published', 'unpublished'],
      poll_state: ['open', 'closed', 'archived'],
      video_provider: ['youtube'],
    },
  },
} as const;
