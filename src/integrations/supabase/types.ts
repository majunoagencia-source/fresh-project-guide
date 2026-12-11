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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      calculator_hourly_config: {
        Row: {
          created_at: string
          days_per_week: number | null
          desired_salary: number | null
          hours_per_day: number | null
          id: string
          manual_rate: number | null
          user_id: string
          weeks_per_month: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          days_per_week?: number | null
          desired_salary?: number | null
          hours_per_day?: number | null
          id?: string
          manual_rate?: number | null
          user_id: string
          weeks_per_month?: number | null
        }
        Update: {
          created_at?: string
          days_per_week?: number | null
          desired_salary?: number | null
          hours_per_day?: number | null
          id?: string
          manual_rate?: number | null
          user_id?: string
          weeks_per_month?: number | null
        }
        Relationships: []
      }
      calculator_materials: {
        Row: {
          created_at: string
          id: string
          name: string
          price_paid: number
          quantity_bought: number
          unit: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          price_paid?: number
          quantity_bought?: number
          unit?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          price_paid?: number
          quantity_bought?: number
          unit?: string
          user_id?: string
        }
        Relationships: []
      }
      calculator_project_materials: {
        Row: {
          id: string
          material_id: string
          project_id: string
          quantity_used: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          material_id: string
          project_id: string
          quantity_used?: number
        }
        Update: {
          id?: string
          material_id?: string
          project_id?: string
          quantity_used?: number
        }
        Relationships: [
          {
            foreignKeyName: "calculator_project_materials_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "calculator_materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calculator_project_materials_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "calculator_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      calculator_projects: {
        Row: {
          client_name: string | null
          created_at: string
          hourly_rate: number
          id: string
          name: string
          other_costs: number
          profit: number
          profit_margin: number
          suggested_price: number
          time_minutes: number
          total_cost: number
          total_labor_cost: number
          total_material_cost: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_name?: string | null
          created_at?: string
          hourly_rate?: number
          id?: string
          name: string
          other_costs?: number
          profit?: number
          profit_margin?: number
          suggested_price?: number
          time_minutes?: number
          total_cost?: number
          total_labor_cost?: number
          total_material_cost?: number
          user_id: string
        }
        Update: {
          client_name?: string | null
          created_at?: string
          hourly_rate?: number
          id?: string
          name?: string
          other_costs?: number
          profit?: number
          profit_margin?: number
          suggested_price?: number
          time_minutes?: number
          total_cost?: number
          total_labor_cost?: number
          total_material_cost?: number
          user_id?: string
        }
        Relationships: []
      }
      community_posts: {
        Row: {
          activity_type: string
          author_avatar: string | null
          author_name: string | null
          content: string
          created_at: string
          id: string
          image_url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_type?: string
          author_avatar?: string | null
          author_name?: string | null
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          user_id: string
        }
        Update: {
          activity_type?: string
          author_avatar?: string | null
          author_name?: string | null
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      coupon_usage: {
        Row: {
          coupon_id: string
          created_at: string
          discounted_amount: number
          id: string
          original_amount: number
          plan_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          created_at?: string
          discounted_amount: number
          id?: string
          original_amount: number
          plan_key: string
          user_id: string
        }
        Update: {
          coupon_id?: string
          created_at?: string
          discounted_amount?: number
          id?: string
          original_amount?: number
          plan_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_usage_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          active: boolean
          applicable_plans: string[]
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          expires_at: string | null
          id: string
          max_uses: number | null
          max_uses_per_user: number | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          applicable_plans?: string[]
          code: string
          created_at?: string
          discount_type: string
          discount_value: number
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          max_uses_per_user?: number | null
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          applicable_plans?: string[]
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          max_uses_per_user?: number | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      course_favorites: {
        Row: {
          course_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_favorites_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          course_id: string
          cover_image: string | null
          description: string | null
          id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          cover_image?: string | null
          description?: string | null
          id?: string
          sort_order?: number
          title: string
        }
        Update: {
          course_id?: string
          cover_image?: string | null
          description?: string | null
          id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_purchases: {
        Row: {
          course_id: string
          created_at: string
          expires_at: string | null
          id: string
          lifetime: boolean
          purchase_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          lifetime?: boolean
          purchase_type?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          lifetime?: boolean
          purchase_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_purchases_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category: string | null
          cover_image: string | null
          created_at: string
          description: string | null
          id: string
          position: number
          published: boolean
          slug: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          cover_image?: string | null
          created_at?: string
          description?: string | null
          id?: string
          position?: number
          published?: boolean
          slug: string
          title: string
        }
        Update: {
          category?: string | null
          cover_image?: string | null
          created_at?: string
          description?: string | null
          id?: string
          position?: number
          published?: boolean
          slug?: string
          title?: string
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          course_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_form_responses: {
        Row: {
          com_passo_a_passo_comecaria: string | null
          conteudo_ajudaria: string | null
          created_at: string
          email: string
          equipamentos: string | null
          fase_atual: string | null
          gostaria_aprender: string | null
          id: string
          interesse_mes: string | null
          ja_comprou: string | null
          maior_trava: string | null
          motivo_nao_comprou: string | null
          name: string
          quer_mimo_whatsapp: string | null
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          com_passo_a_passo_comecaria?: string | null
          conteudo_ajudaria?: string | null
          created_at?: string
          email: string
          equipamentos?: string | null
          fase_atual?: string | null
          gostaria_aprender?: string | null
          id?: string
          interesse_mes?: string | null
          ja_comprou?: string | null
          maior_trava?: string | null
          motivo_nao_comprou?: string | null
          name: string
          quer_mimo_whatsapp?: string | null
          whatsapp: string
        }
        Update: {
          com_passo_a_passo_comecaria?: string | null
          conteudo_ajudaria?: string | null
          created_at?: string
          email?: string
          equipamentos?: string | null
          fase_atual?: string | null
          gostaria_aprender?: string | null
          id?: string
          interesse_mes?: string | null
          ja_comprou?: string | null
          maior_trava?: string | null
          motivo_nao_comprou?: string | null
          name?: string
          quer_mimo_whatsapp?: string | null
          whatsapp?: string
        }
        Relationships: []
      }
      lesson_comments: {
        Row: {
          comment_text: string
          created_at: string
          id: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_text: string
          created_at?: string
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          comment_text?: string
          created_at?: string
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_comments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_materials: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          lesson_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          lesson_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          lesson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_materials_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          id: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_ratings: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          rating?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_ratings_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          course_id: string
          cover_image: string | null
          created_at: string
          description: string | null
          duration_minutes: number | null
          id: string
          module_id: string | null
          position: number
          title: string
          video_provider: string
          video_url: string
          video_url_2: string
          video_url_3: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          cover_image?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          module_id?: string | null
          position?: number
          title: string
          video_provider?: string
          video_url?: string
          video_url_2?: string
          video_url_3?: string
        }
        Update: {
          course_id?: string
          cover_image?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          module_id?: string | null
          position?: number
          title?: string
          video_provider?: string
          video_url?: string
          video_url_2?: string
          video_url_3?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_avatar: string | null
          author_name: string | null
          content: string
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_avatar?: string | null
          author_name?: string | null
          content: string
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          author_avatar?: string | null
          author_name?: string | null
          content?: string
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      processed_webhooks: {
        Row: {
          attempts: number | null
          created_at: string | null
          headers: Json | null
          id: string
          last_error: string | null
          next_retry_at: string | null
          payload: Json | null
          processed_at: string | null
          provider: string
          provider_event_id: string
          request_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number | null
          created_at?: string | null
          headers?: Json | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          provider?: string
          provider_event_id: string
          request_id?: string | null
          status: string
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          headers?: Json | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          payload?: Json | null
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          request_id?: string | null
          status?: string
        }
        Relationships: []
      }
      profile_audit_log: {
        Row: {
          changed_at: string
          changed_by: string | null
          changed_fields: string[] | null
          id: string
          new_values: Json | null
          old_values: Json | null
          profile_id: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          changed_fields?: string[] | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          profile_id: string
          source?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          changed_fields?: string[] | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          profile_id?: string
          source?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          avatar_url: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string | null
          plan_expires_at: string | null
          plan_started_at: string | null
          plan_type: string
          provider_plan_expires_at: string | null
          provider_plan_type: string | null
          provider_subscription_status: string | null
          provider_synced_at: string | null
          status: string
          subscription_override: boolean
          subscription_source: string
          updated_at: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id: string
          name?: string
          phone?: string | null
          plan_expires_at?: string | null
          plan_started_at?: string | null
          plan_type?: string
          provider_plan_expires_at?: string | null
          provider_plan_type?: string | null
          provider_subscription_status?: string | null
          provider_synced_at?: string | null
          status?: string
          subscription_override?: boolean
          subscription_source?: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Update: {
          active?: boolean
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          plan_expires_at?: string | null
          plan_started_at?: string | null
          plan_type?: string
          provider_plan_expires_at?: string | null
          provider_plan_type?: string | null
          provider_subscription_status?: string | null
          provider_synced_at?: string | null
          status?: string
          subscription_override?: boolean
          subscription_source?: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      rate_limit_logs: {
        Row: {
          endpoint: string
          id: string
          identifier: string
          last_request: string | null
          request_count: number | null
        }
        ComputedFields: never
        Insert: {
          endpoint: string
          id?: string
          identifier: string
          last_request?: string | null
          request_count?: number | null
        }
        Update: {
          endpoint?: string
          id?: string
          identifier?: string
          last_request?: string | null
          request_count?: number | null
        }
        Relationships: []
      }
      subscription_renewals: {
        Row: {
          amount_paid: number
          created_at: string
          id: string
          months_added: number
          new_expires_at: string
          payment_id: string | null
          payment_method: string
          plan_key: string
          previous_expires_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          created_at?: string
          id?: string
          months_added: number
          new_expires_at: string
          payment_id?: string | null
          payment_method?: string
          plan_key: string
          previous_expires_at?: string | null
          user_id: string
        }
        Update: {
          amount_paid?: number
          created_at?: string
          id?: string
          months_added?: number
          new_expires_at?: string
          payment_id?: string | null
          payment_method?: string
          plan_key?: string
          previous_expires_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      system_alerts: {
        Row: {
          created_at: string | null
          id: string
          message: string
          metadata: Json | null
          resolved: boolean | null
          resolved_at: string | null
          severity: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          metadata?: Json | null
          resolved?: boolean | null
          resolved_at?: string | null
          severity?: string | null
          type: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          metadata?: Json | null
          resolved?: boolean | null
          resolved_at?: string | null
          severity?: string | null
          type?: string
        }
        Relationships: []
      }
      system_health: {
        Row: {
          id: string
          last_run: string | null
          metadata: Json | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          last_run?: string | null
          metadata?: Json | null
          status?: string | null
        }
        Update: {
          id?: string
          last_run?: string | null
          metadata?: Json | null
          status?: string | null
        }
        Relationships: []
      }
      system_logs: {
        Row: {
          category: string
          created_at: string | null
          id: string
          level: string
          message: string
          metadata: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          id?: string
          level: string
          message: string
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          id?: string
          level?: string
          message?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      dashboard_business_metrics: {
        Row: {
          active_subscribers: number | null
          blocked_users: number | null
          expired_not_blocked_visual: number | null
          renewals_last_30_days: number | null
          revenue_last_30_days: number | null
          total_users: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      dashboard_payment_health: {
        Row: {
          count: number | null
          day: string | null
          status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      dashboard_security_alerts: {
        Row: {
          category: string | null
          created_at: string | null
          level: string | null
          message: string | null
          metadata: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      webhook_operations_summary: {
        Row: {
          avg_attempts: number | null
          newest_event: string | null
          oldest_event: string | null
          status: string | null
          total_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      check_rate_limit: {
        Args: {
          _endpoint: string
          _identifier: string
          _limit: number
          _window_seconds: number
        }
        Returns: boolean
      }
      check_security_failed_webhooks: {
        Args: { _threshold?: number }
        Returns: Json
      }
      get_admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_business_health_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_plan_valid: { Args: { _user_id: string }; Returns: boolean }
      run_expired_users_cleanup: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      slugify: { Args: { input: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
