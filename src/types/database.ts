export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      _payment_internal_secrets: {
        Row: {
          id: boolean
          secret: string
        }
        Insert: {
          id?: boolean
          secret?: string
        }
        Update: {
          id?: boolean
          secret?: string
        }
        Relationships: []
      }
      customer_notes: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_notes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          archived: boolean
          created_at: string
          email: string
          id: string
          name: string
          phone: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          email: string
          id?: string
          name?: string
          phone?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      download_events: {
        Row: {
          accessed_at: string
          id: string
          ip_hash: string | null
          order_id: string
          order_item_id: string | null
          product_file_id: string | null
          product_id: string | null
          user_agent: string | null
          workspace_id: string
        }
        Insert: {
          accessed_at?: string
          id?: string
          ip_hash?: string | null
          order_id: string
          order_item_id?: string | null
          product_file_id?: string | null
          product_id?: string | null
          user_agent?: string | null
          workspace_id: string
        }
        Update: {
          accessed_at?: string
          id?: string
          ip_hash?: string | null
          order_id?: string
          order_item_id?: string | null
          product_file_id?: string | null
          product_id?: string | null
          user_agent?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "download_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "download_events_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "download_events_product_file_id_fkey"
            columns: ["product_file_id"]
            isOneToOne: false
            referencedRelation: "product_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "download_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "download_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_events: {
        Row: {
          created_at: string
          customer_id: string | null
          entity_id: string
          entity_type: string
          error_message: string | null
          event_type: string
          id: string
          idempotency_key: string
          order_id: string | null
          processed_at: string | null
          status: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          entity_id: string
          entity_type: string
          error_message?: string | null
          event_type: string
          id?: string
          idempotency_key: string
          order_id?: string | null
          processed_at?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          entity_id?: string
          entity_type?: string
          error_message?: string | null
          event_type?: string
          id?: string
          idempotency_key?: string
          order_id?: string | null
          processed_at?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_messages: {
        Row: {
          attempt_count: number
          channel: string
          created_at: string
          customer_id: string | null
          delivered_at: string | null
          error_message: string | null
          failed_at: string | null
          id: string
          last_attempt_at: string | null
          message_body: string
          message_type: string
          notification_event_id: string
          order_id: string | null
          provider: string
          provider_message_id: string | null
          recipient: string
          status: string
          template_name: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          attempt_count?: number
          channel?: string
          created_at?: string
          customer_id?: string | null
          delivered_at?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          last_attempt_at?: string | null
          message_body: string
          message_type: string
          notification_event_id: string
          order_id?: string | null
          provider: string
          provider_message_id?: string | null
          recipient: string
          status?: string
          template_name?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          attempt_count?: number
          channel?: string
          created_at?: string
          customer_id?: string | null
          delivered_at?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          last_attempt_at?: string | null
          message_body?: string
          message_type?: string
          notification_event_id?: string
          order_id?: string | null
          provider?: string
          provider_message_id?: string | null
          recipient?: string
          status?: string
          template_name?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_messages_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_messages_notification_event_id_fkey"
            columns: ["notification_event_id"]
            isOneToOne: false
            referencedRelation: "notification_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          created_at: string
          digital_product_ready_enabled: boolean
          id: string
          order_created_enabled: boolean
          payment_expired_enabled: boolean
          payment_failed_enabled: boolean
          payment_paid_enabled: boolean
          updated_at: string
          whatsapp_enabled: boolean
          workspace_id: string
        }
        Insert: {
          created_at?: string
          digital_product_ready_enabled?: boolean
          id?: string
          order_created_enabled?: boolean
          payment_expired_enabled?: boolean
          payment_failed_enabled?: boolean
          payment_paid_enabled?: boolean
          updated_at?: string
          whatsapp_enabled?: boolean
          workspace_id: string
        }
        Update: {
          created_at?: string
          digital_product_ready_enabled?: boolean
          id?: string
          order_created_enabled?: boolean
          payment_expired_enabled?: boolean
          payment_failed_enabled?: boolean
          payment_paid_enabled?: boolean
          updated_at?: string
          whatsapp_enabled?: boolean
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      order_form_fields: {
        Row: {
          created_at: string
          field_type: string
          id: string
          label: string
          name: string
          options: Json | null
          order_form_id: string
          placeholder: string | null
          required: boolean
          sort_order: number
        }
        Insert: {
          created_at?: string
          field_type: string
          id?: string
          label: string
          name: string
          options?: Json | null
          order_form_id: string
          placeholder?: string | null
          required?: boolean
          sort_order?: number
        }
        Update: {
          created_at?: string
          field_type?: string
          id?: string
          label?: string
          name?: string
          options?: Json | null
          order_form_id?: string
          placeholder?: string | null
          required?: boolean
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_form_fields_order_form_id_fkey"
            columns: ["order_form_id"]
            isOneToOne: false
            referencedRelation: "order_forms"
            referencedColumns: ["id"]
          },
        ]
      }
      order_form_submissions: {
        Row: {
          created_at: string
          data: Json
          id: string
          order_form_id: string | null
          order_id: string
        }
        Insert: {
          created_at?: string
          data?: Json
          id?: string
          order_form_id?: string | null
          order_id: string
        }
        Update: {
          created_at?: string
          data?: Json
          id?: string
          order_form_id?: string | null
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_form_submissions_order_form_id_fkey"
            columns: ["order_form_id"]
            isOneToOne: false
            referencedRelation: "order_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_form_submissions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_forms: {
        Row: {
          background_color: string
          button_text: string
          collect_address: boolean
          collect_email: boolean
          collect_name: boolean
          collect_phone: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          primary_color: string
          product_id: string
          redirect_after_submit: string | null
          show_price: boolean
          show_product_cover: boolean
          show_product_description: boolean
          show_secure_badge: boolean
          slug: string
          status: string
          subtitle: string | null
          success_message: string
          success_title: string
          title: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          background_color?: string
          button_text?: string
          collect_address?: boolean
          collect_email?: boolean
          collect_name?: boolean
          collect_phone?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          primary_color?: string
          product_id: string
          redirect_after_submit?: string | null
          show_price?: boolean
          show_product_cover?: boolean
          show_product_description?: boolean
          show_secure_badge?: boolean
          slug: string
          status?: string
          subtitle?: string | null
          success_message?: string
          success_title?: string
          title?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          background_color?: string
          button_text?: string
          collect_address?: boolean
          collect_email?: boolean
          collect_name?: boolean
          collect_phone?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          primary_color?: string
          product_id?: string
          redirect_after_submit?: string | null
          show_price?: boolean
          show_product_cover?: boolean
          show_product_description?: boolean
          show_secure_badge?: boolean
          slug?: string
          status?: string
          subtitle?: string | null
          success_message?: string
          success_title?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_forms_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_forms_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      order_fulfillments: {
        Row: {
          available_at: string | null
          created_at: string
          delivered_at: string | null
          download_count: number
          id: string
          last_downloaded_at: string | null
          order_id: string
          order_item_id: string
          product_id: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          available_at?: string | null
          created_at?: string
          delivered_at?: string | null
          download_count?: number
          id?: string
          last_downloaded_at?: string | null
          order_id: string
          order_item_id: string
          product_id?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          available_at?: string | null
          created_at?: string
          delivered_at?: string | null
          download_count?: number
          id?: string
          last_downloaded_at?: string | null
          order_id?: string
          order_item_id?: string
          product_id?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_fulfillments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_fulfillments_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_fulfillments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_fulfillments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          total: number
          unit_price: number
        }
        Insert: {
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          quantity?: number
          total?: number
          unit_price?: number
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          archived: boolean
          created_at: string
          currency: string
          customer_access_token: string
          customer_id: string | null
          discount: number
          id: string
          order_form_id: string | null
          paid_at: string | null
          payment_status: string
          public_reference: string
          status: string
          subtotal: number
          total: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          currency?: string
          customer_access_token: string
          customer_id?: string | null
          discount?: number
          id?: string
          order_form_id?: string | null
          paid_at?: string | null
          payment_status?: string
          public_reference: string
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          currency?: string
          customer_access_token?: string
          customer_id?: string | null
          discount?: number
          id?: string
          order_form_id?: string | null
          paid_at?: string | null
          payment_status?: string
          public_reference?: string
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_order_form_id_fkey"
            columns: ["order_form_id"]
            isOneToOne: false
            referencedRelation: "order_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string
          event_type: string | null
          id: string
          payload: Json | null
          payment_id: string | null
          processed: boolean
          processed_at: string | null
          provider: string | null
          provider_event_id: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          event_type?: string | null
          id?: string
          payload?: Json | null
          payment_id?: string | null
          processed?: boolean
          processed_at?: string | null
          provider?: string | null
          provider_event_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          event_type?: string | null
          id?: string
          payload?: Json | null
          payment_id?: string | null
          processed?: boolean
          processed_at?: string | null
          provider?: string | null
          provider_event_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          checkout_url: string | null
          created_at: string
          currency: string
          expires_at: string | null
          id: string
          metadata: Json | null
          order_id: string
          paid_at: string | null
          payment_method: string | null
          provider: string
          provider_payment_id: string | null
          provider_reference: string | null
          raw_status: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          amount: number
          checkout_url?: string | null
          created_at?: string
          currency?: string
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          order_id: string
          paid_at?: string | null
          payment_method?: string | null
          provider: string
          provider_payment_id?: string | null
          provider_reference?: string | null
          raw_status?: string | null
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          amount?: number
          checkout_url?: string | null
          created_at?: string
          currency?: string
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          order_id?: string
          paid_at?: string | null
          payment_method?: string | null
          provider?: string
          provider_payment_id?: string | null
          provider_reference?: string | null
          raw_status?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      product_files: {
        Row: {
          created_at: string
          file_name: string
          file_size: number
          id: string
          is_active: boolean
          mime_type: string | null
          product_id: string
          storage_path: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number
          id?: string
          is_active?: boolean
          mime_type?: string | null
          product_id: string
          storage_path: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number
          id?: string
          is_active?: boolean
          mime_type?: string | null
          product_id?: string
          storage_path?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_files_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_files_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          cover_image_url: string | null
          created_at: string
          currency: string
          description: string | null
          id: string
          name: string
          price: number
          slug: string
          status: string
          type: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          name: string
          price?: number
          slug: string
          status?: string
          type?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          name?: string
          price?: number
          slug?: string
          status?: string
          type?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_settings: {
        Row: {
          created_at: string
          id: string
          main_goal: string | null
          onboarding_completed: boolean
          onboarding_step: number
          selling_type: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          main_goal?: string | null
          onboarding_completed?: boolean
          onboarding_step?: number
          selling_type?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          main_goal?: string | null
          onboarding_completed?: boolean
          onboarding_step?: number
          selling_type?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_settings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          owner_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      analytics_customer_performance: {
        Args: {
          _from: string
          _inactivity_days?: number
          _to: string
          _vip_threshold?: number
          _workspace_id: string
        }
        Returns: {
          active_customers_count: number
          highest_spending_amount: number
          highest_spending_customer_id: string
          highest_spending_customer_name: string
          most_orders_count: number
          most_orders_customer_id: string
          most_orders_customer_name: string
          new_segment_count: number
          newest_customer_created_at: string
          newest_customer_id: string
          newest_customer_name: string
          repeat_customers_count: number
          returning_segment_count: number
          revenue_from_new: number
          revenue_from_returning: number
          revenue_from_vip: number
          vip_segment_count: number
        }[]
      }
      analytics_download_performance: {
        Args: {
          _from: string
          _limit?: number
          _to: string
          _workspace_id: string
        }
        Returns: {
          digital_orders_count: number
          digital_products: Json
          digital_revenue: number
          physical_orders_count: number
          physical_revenue: number
          total_downloads: number
          unique_customers_downloading: number
        }[]
      }
      analytics_order_breakdown: {
        Args: { _from: string; _to: string; _workspace_id: string }
        Returns: {
          cancelled_orders_count: number
          completed_orders_count: number
          failed_orders_count: number
          paid_orders_count: number
          pending_orders_count: number
          processing_orders_count: number
          refunded_orders_count: number
          total_orders_count: number
        }[]
      }
      analytics_order_form_performance: {
        Args: {
          _from: string
          _limit?: number
          _to: string
          _workspace_id: string
        }
        Returns: {
          order_form_id: string
          order_form_name: string
          orders_count: number
          paid_orders_count: number
          revenue: number
          submissions_count: number
        }[]
      }
      analytics_order_series: {
        Args: {
          _from: string
          _to: string
          _tz?: string
          _workspace_id: string
        }
        Returns: {
          day: string
          failed_count: number
          paid_count: number
          pending_count: number
        }[]
      }
      analytics_payment_performance: {
        Args: { _from: string; _to: string; _workspace_id: string }
        Returns: {
          cancelled_count: number
          expired_count: number
          failed_count: number
          method_breakdown: Json
          paid_count: number
          paid_revenue: number
          pending_count: number
          refunded_count: number
          total_payments: number
        }[]
      }
      analytics_product_performance: {
        Args: {
          _from: string
          _limit?: number
          _to: string
          _workspace_id: string
        }
        Returns: {
          aov: number
          orders_count: number
          product_id: string
          product_name: string
          product_type: string
          revenue: number
          units_sold: number
        }[]
      }
      analytics_revenue_by_weekday: {
        Args: {
          _from: string
          _to: string
          _tz?: string
          _workspace_id: string
        }
        Returns: {
          dow: number
          orders_count: number
          revenue: number
        }[]
      }
      checkout_attach_provider_result: {
        Args: {
          p_checkout_url: string
          p_expires_at: string
          p_payment_id: string
          p_provider_payment_id: string
          p_provider_reference: string
          p_secret: string
          p_status?: string
        }
        Returns: undefined
      }
      checkout_create_payment: {
        Args: { p_provider: string; p_reference: string }
        Returns: Json
      }
      checkout_get_order: { Args: { p_reference: string }; Returns: Json }
      create_workspace_for_current_user: {
        Args: { _name: string; _slug: string }
        Returns: {
          created_at: string
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          slug: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workspaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customers_list: {
        Args: {
          _archived?: boolean
          _inactivity_days?: number
          _limit?: number
          _offset?: number
          _search?: string
          _segment?: string
          _sort?: string
          _vip_threshold?: number
          _workspace_id: string
        }
        Returns: {
          created_at: string
          customer_id: string
          email: string
          first_paid_at: string
          is_inactive: boolean
          last_paid_at: string
          name: string
          paid_orders_count: number
          phone: string
          segment: string
          total_count: number
          total_spent: number
        }[]
      }
      customers_stats: {
        Args: {
          _archived?: boolean
          _inactivity_days?: number
          _vip_threshold?: number
          _workspace_id: string
        }
        Returns: {
          inactive_customers: number
          new_customers: number
          returning_customers: number
          revenue_from_customers: number
          total_customers: number
          vip_customers: number
        }[]
      }
      dashboard_orders_series: {
        Args: {
          _from: string
          _to: string
          _tz?: string
          _workspace_id: string
        }
        Returns: {
          day: string
          orders_count: number
        }[]
      }
      dashboard_recent_orders: {
        Args: { _limit?: number; _workspace_id: string }
        Returns: {
          created_at: string
          currency: string
          customer_email: string
          customer_name: string
          order_id: string
          payment_status: string
          product_summary: string
          status: string
          total: number
        }[]
      }
      dashboard_revenue_series: {
        Args: {
          _from: string
          _to: string
          _tz?: string
          _workspace_id: string
        }
        Returns: {
          day: string
          revenue: number
        }[]
      }
      dashboard_summary: {
        Args: { _from: string; _to: string; _workspace_id: string }
        Returns: {
          customers_count: number
          orders_count: number
          revenue: number
        }[]
      }
      dashboard_top_products: {
        Args: {
          _from: string
          _limit?: number
          _to: string
          _workspace_id: string
        }
        Returns: {
          orders_count: number
          product_id: string
          product_name: string
          revenue: number
        }[]
      }
      download_get_order: {
        Args: { p_reference: string; p_token: string }
        Returns: Json
      }
      download_record_access: {
        Args: {
          p_file_id: string
          p_ip_hash?: string
          p_reference: string
          p_token: string
          p_user_agent?: string
        }
        Returns: Json
      }
      generate_customer_access_token: { Args: never; Returns: string }
      generate_order_reference: { Args: never; Returns: string }
      has_workspace_role: {
        Args: { _roles: string[]; _workspace_id: string }
        Returns: boolean
      }
      is_workspace_member: { Args: { _workspace_id: string }; Returns: boolean }
      notifications_list: {
        Args: {
          _customer_id?: string
          _event_type?: string
          _limit?: number
          _offset?: number
          _search?: string
          _status?: string
          _workspace_id: string
        }
        Returns: {
          attempt_count: number
          channel: string
          created_at: string
          customer_id: string
          customer_name: string
          delivered_at: string
          event_type: string
          failed_at: string
          message_id: string
          notification_event_id: string
          order_id: string
          order_reference: string
          provider: string
          provider_message_id: string
          recipient: string
          status: string
          total_count: number
        }[]
      }
      notifications_master_enabled: {
        Args: { _workspace_id: string }
        Returns: boolean
      }
      orders_list: {
        Args: {
          _archived?: boolean
          _date_from?: string
          _date_to?: string
          _fulfillment_status?: string
          _limit?: number
          _offset?: number
          _payment_status?: string
          _search?: string
          _workspace_id: string
        }
        Returns: {
          archived: boolean
          created_at: string
          currency: string
          customer_email: string
          customer_name: string
          customer_phone: string
          fulfillment_status: string
          order_id: string
          payment_status: string
          product_summary: string
          public_reference: string
          status: string
          total: number
          total_count: number
        }[]
      }
      process_payment_webhook_event: {
        Args: {
          p_amount: number
          p_currency: string
          p_event_type: string
          p_normalized_status: string
          p_payload: Json
          p_provider: string
          p_provider_event_id: string
          p_provider_payment_id: string
          p_provider_reference: string
          p_raw_status: string
          p_secret: string
        }
        Returns: Json
      }
      submit_order_form: {
        Args: {
          p_address?: string
          p_custom_fields?: Json
          p_email?: string
          p_name?: string
          p_phone?: string
          p_slug: string
        }
        Returns: {
          order_id: string
          reference: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
