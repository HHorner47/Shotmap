export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      photos: {
        Row: {
          created_at: string;
          direction_deg: number | null;
          direction_source: string | null;
          id: string;
          image_path: string;
          label: string | null;
          memo: string;
          photographer: string;
          shot_point_id: string | null;
          site_id: string;
          taken_at: string;
          thumb_path: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          direction_deg?: number | null;
          direction_source?: string | null;
          id?: string;
          image_path: string;
          label?: string | null;
          memo?: string;
          photographer?: string;
          shot_point_id?: string | null;
          site_id: string;
          taken_at: string;
          thumb_path: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          direction_deg?: number | null;
          direction_source?: string | null;
          id?: string;
          image_path?: string;
          label?: string | null;
          memo?: string;
          photographer?: string;
          shot_point_id?: string | null;
          site_id?: string;
          taken_at?: string;
          thumb_path?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photos_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "photos_site_id_shot_point_id_fkey";
            columns: ["site_id", "shot_point_id"];
            isOneToOne: false;
            referencedRelation: "shot_points";
            referencedColumns: ["site_id", "id"];
          },
        ];
      };
      plans: {
        Row: {
          cal_a_x: number | null;
          cal_a_x_mm: number | null;
          cal_a_y: number | null;
          cal_a_y_mm: number | null;
          cal_b_x: number | null;
          cal_b_x_mm: number | null;
          cal_b_y: number | null;
          cal_b_y_mm: number | null;
          corners: NonNullable<Json>;
          created_at: string;
          floor: string;
          height: number;
          id: string;
          image_path: string;
          name: string;
          north_deg: number;
          original_image_path: string;
          site_id: string;
          updated_at: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          cal_a_x?: number | null;
          cal_a_x_mm?: number | null;
          cal_a_y?: number | null;
          cal_a_y_mm?: number | null;
          cal_b_x?: number | null;
          cal_b_x_mm?: number | null;
          cal_b_y?: number | null;
          cal_b_y_mm?: number | null;
          corners: NonNullable<Json>;
          created_at?: string;
          floor: string;
          height: number;
          id?: string;
          image_path: string;
          name: string;
          north_deg?: number;
          original_image_path: string;
          site_id: string;
          updated_at?: string;
          width: number;
        };
        Update: {
          cal_a_x?: number | null;
          cal_a_x_mm?: number | null;
          cal_a_y?: number | null;
          cal_a_y_mm?: number | null;
          cal_b_x?: number | null;
          cal_b_x_mm?: number | null;
          cal_b_y?: number | null;
          cal_b_y_mm?: number | null;
          corners?: NonNullable<Json>;
          created_at?: string;
          floor?: string;
          height?: number;
          id?: string;
          image_path?: string;
          name?: string;
          north_deg?: number;
          original_image_path?: string;
          site_id?: string;
          updated_at?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: "plans_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      report_photos: {
        Row: {
          created_at: string;
          photo_id: string;
          position: number;
          report_id: string;
          site_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          photo_id: string;
          position: number;
          report_id: string;
          site_id: string;
        };
        Update: {
          created_at?: string;
          photo_id?: string;
          position?: number;
          report_id?: string;
          site_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_photos_site_id_photo_id_fkey";
            columns: ["site_id", "photo_id"];
            isOneToOne: false;
            referencedRelation: "photos";
            referencedColumns: ["site_id", "id"];
          },
          {
            foreignKeyName: "report_photos_site_id_report_id_fkey";
            columns: ["site_id", "report_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["site_id", "id"];
          },
        ];
      };
      reports: {
        Row: {
          author: string;
          created_at: string;
          id: string;
          report_date: string;
          site_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author?: string;
          created_at?: string;
          id?: string;
          report_date: string;
          site_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          author?: string;
          created_at?: string;
          id?: string;
          report_date?: string;
          site_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reports_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      rooms: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          plan_id: string;
          plan_image_path: string;
          range_revision: number;
          site_id: string;
          updated_at: string;
          vertices: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          plan_id: string;
          plan_image_path: string;
          range_revision?: number;
          site_id: string;
          updated_at?: string;
          vertices: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          plan_id?: string;
          plan_image_path?: string;
          range_revision?: number;
          site_id?: string;
          updated_at?: string;
          vertices?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_site_id_plan_id_fkey";
            columns: ["site_id", "plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["site_id", "id"];
          },
        ];
      };
      shot_points: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          plan_id: string;
          planned: boolean;
          site_id: string;
          updated_at: string;
          x: number;
          y: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          plan_id: string;
          planned?: boolean;
          site_id: string;
          updated_at?: string;
          x: number;
          y: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          plan_id?: string;
          planned?: boolean;
          site_id?: string;
          updated_at?: string;
          x?: number;
          y?: number;
        };
        Relationships: [
          {
            foreignKeyName: "shot_points_site_id_plan_id_fkey";
            columns: ["site_id", "plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["site_id", "id"];
          },
        ];
      };
      sites: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          team_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          team_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          team_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sites_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      team_invites: {
        Row: {
          code: string;
          created_at: string;
          expires_at: string;
          team_id: string;
        };
        ComputedFields: never;
        Insert: {
          code?: string;
          created_at?: string;
          expires_at?: string;
          team_id: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          expires_at?: string;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "team_invites_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      team_members: {
        Row: {
          created_at: string;
          display_name: string;
          role: string;
          team_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          role?: string;
          team_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          role?: string;
          team_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      teams: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_team: { Args: { member_name: string; team_name: string }; Returns: string };
      join_team: { Args: { invite_code: string; member_name: string }; Returns: string };
      reset_room_vertices: {
        Args: {
          p_expected_image_path: string;
          p_expected_updated_at: string;
          p_room_id: string;
          p_vertices: Json;
        };
        Returns: {
          created_at: string;
          id: string;
          name: string;
          plan_id: string;
          plan_image_path: string;
          range_revision: number;
          site_id: string;
          updated_at: string;
          vertices: NonNullable<Json>;
        }[];
        SetofOptions: {
          from: "*";
          to: "rooms";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
