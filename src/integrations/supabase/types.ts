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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      consultations: {
        Row: {
          created_at: string
          id: string
          mode: string
          notes: string
          starts_at: string
          status: string
          topic: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          mode: string
          notes?: string
          starts_at: string
          status?: string
          topic: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mode?: string
          notes?: string
          starts_at?: string
          status?: string
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      food_listings: {
        Row: {
          active: boolean
          area: string
          category: string
          created_at: string
          id: string
          name: string
          owner_id: string | null
          price: number
          qty: number
          unit: string
          vendor_name: string
        }
        Insert: {
          active?: boolean
          area: string
          category: string
          created_at?: string
          id?: string
          name: string
          owner_id?: string | null
          price: number
          qty: number
          unit?: string
          vendor_name: string
        }
        Update: {
          active?: boolean
          area?: string
          category?: string
          created_at?: string
          id?: string
          name?: string
          owner_id?: string | null
          price?: number
          qty?: number
          unit?: string
          vendor_name?: string
        }
        Relationships: []
      }
      issue_reports: {
        Row: {
          category: string
          created_at: string
          id: string
          message: string
          page: string
          status: string
          user_id: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          message: string
          page?: string
          status?: string
          user_id?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          message?: string
          page?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          buyer_id: string
          created_at: string
          id: string
          item_name: string
          listing_id: string | null
          order_no: number
          qty: number
          step: number
          total: number
          vendor_id: string | null
        }
        Insert: {
          buyer_id: string
          created_at?: string
          id?: string
          item_name: string
          listing_id?: string | null
          order_no?: never
          qty: number
          step?: number
          total: number
          vendor_id?: string | null
        }
        Update: {
          buyer_id?: string
          created_at?: string
          id?: string
          item_name?: string
          listing_id?: string | null
          order_no?: never
          qty?: number
          step?: number
          total?: number
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "food_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      packaging_services: {
        Row: {
          area: string
          created_at: string
          id: string
          owner_id: string | null
          partner_name: string
          price: number
          service_type: string
        }
        Insert: {
          area: string
          created_at?: string
          id?: string
          owner_id?: string | null
          partner_name: string
          price: number
          service_type: string
        }
        Update: {
          area?: string
          created_at?: string
          id?: string
          owner_id?: string | null
          partner_name?: string
          price?: number
          service_type?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          a11y_contrast: boolean
          a11y_motion: boolean
          a11y_text: string
          account_type: string
          area: string
          avatar_path: string | null
          bio: string
          business: string
          created_at: string
          display_name: string
          full_name: string
          id: string
          onboarded: boolean
          org_about: string
          org_founded: string
          org_size: string
          org_website: string
          phone: string
        }
        Insert: {
          a11y_contrast?: boolean
          a11y_motion?: boolean
          a11y_text?: string
          account_type?: string
          area?: string
          avatar_path?: string | null
          bio?: string
          business?: string
          created_at?: string
          display_name?: string
          full_name?: string
          id: string
          onboarded?: boolean
          org_about?: string
          org_founded?: string
          org_size?: string
          org_website?: string
          phone?: string
        }
        Update: {
          a11y_contrast?: boolean
          a11y_motion?: boolean
          a11y_text?: string
          account_type?: string
          area?: string
          avatar_path?: string | null
          bio?: string
          business?: string
          created_at?: string
          display_name?: string
          full_name?: string
          id?: string
          onboarded?: boolean
          org_about?: string
          org_founded?: string
          org_size?: string
          org_website?: string
          phone?: string
        }
        Relationships: []
      }
      service_slots: {
        Row: {
          booked_at: string | null
          booked_by: string | null
          confirmed: boolean
          id: string
          service_id: string
          starts_at: string
        }
        Insert: {
          booked_at?: string | null
          booked_by?: string | null
          confirmed?: boolean
          id?: string
          service_id: string
          starts_at: string
        }
        Update: {
          booked_at?: string | null
          booked_by?: string | null
          confirmed?: boolean
          id?: string
          service_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_slots_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "packaging_services"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      advance_order: { Args: { _order: string }; Returns: undefined }
      book_consultation: {
        Args: { _mode: string; _notes: string; _starts: string; _topic: string }
        Returns: string
      }
      book_slot: { Args: { _slot: string }; Returns: undefined }
      browse_packaging_services: {
        Args: never
        Returns: {
          area: string
          created_at: string
          id: string
          is_mine: boolean
          partner_name: string
          price: number
          service_type: string
        }[]
      }
      cancel_consultation: { Args: { _id: string }; Returns: undefined }
      confirm_slot: { Args: { _slot: string }; Returns: undefined }
      member_count: { Args: never; Returns: number }
      place_order: { Args: { _listing: string; _qty: number }; Returns: string }
      taken_consultation_times: {
        Args: { _from: string; _to: string }
        Returns: string[]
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
    Enums: {},
  },
} as const
