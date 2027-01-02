export type RoomMode = 'silent' | 'pomodoro' | 'discussion';

export type Profile = {
  id: string;
  email: string;
  display_name: string | null;
  degree_program: string | null;
  default_camera_on: boolean;
  show_streak_badge?: boolean;
  created_at: string;
  updated_at: string;
};

export type Room = {
  id: string;
  slug: string;
  name: string;
  description: string;
  mode: RoomMode;
  cycle_anchor_at: string;
  focus_minutes: number;
  break_minutes: number;
  created_at: string;
};

export type RoomSession = {
  id: string;
  room_id: string;
  user_id: string;
  current_goal: string;
  goal_completed: boolean;
  course_tag: string | null;
  joined_at: string;
  last_seen_at?: string;
  left_at: string | null;
};

export type Report = {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  room_id: string;
  reason: string;
  created_at: string;
};

export type AnalyticsEventRow = {
  id: number;
  event_name: string;
  user_id: string | null;
  room_slug: string | null;
  source: string | null;
  device_type: string | null;
  meta: Record<string, unknown>;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email: string;
          display_name?: string | null;
          degree_program?: string | null;
          default_camera_on?: boolean;
          show_streak_badge?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string | null;
          degree_program?: string | null;
          default_camera_on?: boolean;
          show_streak_badge?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      rooms: {
        Row: Room;
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description?: string;
          mode: RoomMode;
          cycle_anchor_at?: string;
          focus_minutes?: number;
          break_minutes?: number;
          created_at?: string;
        };
        Update: {
          name?: string;
          description?: string;
          mode?: RoomMode;
          cycle_anchor_at?: string;
          focus_minutes?: number;
          break_minutes?: number;
        };
        Relationships: [];
      };
      room_sessions: {
        Row: RoomSession;
        Insert: {
          id?: string;
          room_id: string;
          user_id: string;
          current_goal?: string;
          goal_completed?: boolean;
          course_tag?: string | null;
          joined_at?: string;
          last_seen_at?: string;
          left_at?: string | null;
        };
        Update: {
          current_goal?: string;
          goal_completed?: boolean;
          course_tag?: string | null;
          last_seen_at?: string;
          left_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'room_sessions_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'room_sessions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      reports: {
        Row: Report;
        Insert: {
          id?: string;
          reporter_id: string;
          reported_user_id: string;
          room_id: string;
          reason: string;
          created_at?: string;
        };
        Update: {
          reason?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_reported_user_id_fkey';
            columns: ['reported_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_room_id_fkey';
            columns: ['room_id'];
            isOneToOne: false;
            referencedRelation: 'rooms';
            referencedColumns: ['id'];
          },
        ];
      };
      analytics_events: {
        Row: AnalyticsEventRow;
        Insert: {
          event_name: string;
          user_id?: string | null;
          room_slug?: string | null;
          source?: string | null;
          device_type?: string | null;
          meta?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          meta?: Record<string, unknown>;
        };
        Relationships: [
          {
            foreignKeyName: 'analytics_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      is_thd_email: {
        Args: { email_input: string };
        Returns: boolean;
      };
      is_authenticated_thd_user: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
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
