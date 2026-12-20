
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "characters": {
                  Row: {
                    "attributes": NonNullable<Json>,"class_id": string,"created_at": string,"guild_id": string,"id": string,"is_main": boolean,"level": number,"member_id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attributes"?: NonNullable<Json>,"class_id": string,"created_at"?: string,"guild_id": string,"id"?: string,"is_main"?: boolean,"level": number,"member_id": string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "attributes"?: NonNullable<Json>,"class_id"?: string,"created_at"?: string,"guild_id"?: string,"id"?: string,"is_main"?: boolean,"level"?: number,"member_id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "characters_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "game_classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "characters_member_fk"
      columns: ["guild_id","member_id"]
isOneToOne: false
      referencedRelation: "guild_members"
      referencedColumns: ["guild_id","id"]
    },{
      foreignKeyName: "characters_member_fk"
      columns: ["guild_id","member_id"]
isOneToOne: false
      referencedRelation: "member_overview"
      referencedColumns: ["guild_id","id"]
    }
                  ]
                },"event_attendances": {
                  Row: {
                    "character_id": string | null,"event_id": string,"guild_id": string,"member_id": string,"note": string | null,"responded_at": string,"status": Database["public"]['Enums']["attendance_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "character_id"?: string | null,"event_id": string,"guild_id": string,"member_id": string,"note"?: string | null,"responded_at"?: string,"status": Database["public"]['Enums']["attendance_status"]
                  }
                  Update: {
                    "character_id"?: string | null,"event_id"?: string,"guild_id"?: string,"member_id"?: string,"note"?: string | null,"responded_at"?: string,"status"?: Database["public"]['Enums']["attendance_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_attendances_character_fk"
      columns: ["member_id","character_id"]
isOneToOne: false
      referencedRelation: "characters"
      referencedColumns: ["member_id","id"]
    },{
      foreignKeyName: "event_attendances_event_fk"
      columns: ["guild_id","event_id"]
isOneToOne: false
      referencedRelation: "event_overview"
      referencedColumns: ["guild_id","id"]
    },{
      foreignKeyName: "event_attendances_event_fk"
      columns: ["guild_id","event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["guild_id","id"]
    },{
      foreignKeyName: "event_attendances_member_fk"
      columns: ["guild_id","member_id"]
isOneToOne: false
      referencedRelation: "guild_members"
      referencedColumns: ["guild_id","id"]
    },{
      foreignKeyName: "event_attendances_member_fk"
      columns: ["guild_id","member_id"]
isOneToOne: false
      referencedRelation: "member_overview"
      referencedColumns: ["guild_id","id"]
    }
                  ]
                },"events": {
                  Row: {
                    "capacity": number | null,"created_at": string,"created_by": string | null,"description": string | null,"ends_at": string | null,"guild_id": string,"id": string,"location": string | null,"min_level": number | null,"preset_key": string | null,"series_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"type": Database["public"]['Enums']["event_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity"?: number | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"ends_at"?: string | null,"guild_id": string,"id"?: string,"location"?: string | null,"min_level"?: number | null,"preset_key"?: string | null,"series_id"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["event_status"],"title": string,"type"?: Database["public"]['Enums']["event_type"],"updated_at"?: string
                  }
                  Update: {
                    "capacity"?: number | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"ends_at"?: string | null,"guild_id"?: string,"id"?: string,"location"?: string | null,"min_level"?: number | null,"preset_key"?: string | null,"series_id"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["event_status"],"title"?: string,"type"?: Database["public"]['Enums']["event_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "my_guilds"
      referencedColumns: ["id"]
    }
                  ]
                },"game_classes": {
                  Row: {
                    "archetype": Database["public"]['Enums']["class_archetype"],"color": string,"id": string,"key": string,"name": string,"sort_order": number,"template_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archetype": Database["public"]['Enums']["class_archetype"],"color"?: string,"id"?: string,"key": string,"name": string,"sort_order"?: number,"template_id": string
                  }
                  Update: {
                    "archetype"?: Database["public"]['Enums']["class_archetype"],"color"?: string,"id"?: string,"key"?: string,"name"?: string,"sort_order"?: number,"template_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_classes_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "game_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"game_templates": {
                  Row: {
                    "created_at": string,"currency_name": string | null,"event_presets": NonNullable<Json>,"id": string,"key": string,"max_level": number,"member_fields": NonNullable<Json>,"min_level": number,"name": string,"party_size": number,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency_name"?: string | null,"event_presets"?: NonNullable<Json>,"id"?: string,"key": string,"max_level": number,"member_fields"?: NonNullable<Json>,"min_level"?: number,"name": string,"party_size"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"currency_name"?: string | null,"event_presets"?: NonNullable<Json>,"id"?: string,"key"?: string,"max_level"?: number,"member_fields"?: NonNullable<Json>,"min_level"?: number,"name"?: string,"party_size"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"guild_invites": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"expires_at": string | null,"guild_id": string,"id": string,"max_uses": number | null,"member_id": string | null,"revoked_at": string | null,"role": Database["public"]['Enums']["guild_role"],"use_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"guild_id": string,"id"?: string,"max_uses"?: number | null,"member_id"?: string | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["guild_role"],"use_count"?: number
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"guild_id"?: string,"id"?: string,"max_uses"?: number | null,"member_id"?: string | null,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["guild_role"],"use_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "guild_invites_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guild_invites_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "my_guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guild_invites_member_fk"
      columns: ["guild_id","member_id"]
isOneToOne: false
      referencedRelation: "guild_members"
      referencedColumns: ["guild_id","id"]
    },{
      foreignKeyName: "guild_invites_member_fk"
      columns: ["guild_id","member_id"]
isOneToOne: false
      referencedRelation: "member_overview"
      referencedColumns: ["guild_id","id"]
    }
                  ]
                },"guild_members": {
                  Row: {
                    "display_name": string | null,"guild_id": string,"id": string,"joined_at": string,"role": Database["public"]['Enums']["guild_role"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "display_name"?: string | null,"guild_id": string,"id"?: string,"joined_at"?: string,"role"?: Database["public"]['Enums']["guild_role"],"user_id"?: string | null
                  }
                  Update: {
                    "display_name"?: string | null,"guild_id"?: string,"id"?: string,"joined_at"?: string,"role"?: Database["public"]['Enums']["guild_role"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "guild_members_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guild_members_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "my_guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guild_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"guilds": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string | null,"game_template_id": string,"id": string,"name": string,"server_name": string | null,"slug": string,"timezone": string,"updated_at": string,"visibility": Database["public"]['Enums']["guild_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"game_template_id": string,"id"?: string,"name": string,"server_name"?: string | null,"slug": string,"timezone"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["guild_visibility"]
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"game_template_id"?: string,"id"?: string,"name"?: string,"server_name"?: string | null,"slug"?: string,"timezone"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["guild_visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "guilds_game_template_id_fkey"
      columns: ["game_template_id"]
isOneToOne: false
      referencedRelation: "game_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "event_overview": {
                  Row: {
                    "capacity": number | null,"created_at": string,"created_by": string | null,"declined_count": number | null,"description": string | null,"ends_at": string | null,"going_count": number | null,"guild_id": string,"id": string,"location": string | null,"maybe_count": number | null,"min_level": number | null,"my_status": Database["public"]['Enums']["attendance_status"] | null,"preset_key": string | null,"series_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["event_status"],"title": string,"type": Database["public"]['Enums']["event_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                           "capacity"?: number | null,"created_at"?: string | null,"created_by"?: string | null,"declined_count"?: never,"description"?: string | null,"ends_at"?: string | null,"going_count"?: never,"guild_id"?: string | null,"id"?: string | null,"location"?: string | null,"maybe_count"?: never,"min_level"?: number | null,"my_status"?: never,"preset_key"?: string | null,"series_id"?: string | null,"starts_at"?: string | null,"status"?: Database["public"]['Enums']["event_status"] | null,"title"?: string | null,"type"?: Database["public"]['Enums']["event_type"] | null,"updated_at"?: string | null
                         }
                        Update: {
                           "capacity"?: number | null,"created_at"?: string | null,"created_by"?: string | null,"declined_count"?: never,"description"?: string | null,"ends_at"?: string | null,"going_count"?: never,"guild_id"?: string | null,"id"?: string | null,"location"?: string | null,"maybe_count"?: never,"min_level"?: number | null,"my_status"?: never,"preset_key"?: string | null,"series_id"?: string | null,"starts_at"?: string | null,"status"?: Database["public"]['Enums']["event_status"] | null,"title"?: string | null,"type"?: Database["public"]['Enums']["event_type"] | null,"updated_at"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "events_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "my_guilds"
      referencedColumns: ["id"]
    }
                  ]
                },"member_overview": {
                  Row: {
                    "character_count": number | null,"guild_id": string,"id": string,"is_me": boolean | null,"is_placeholder": boolean | null,"joined_at": string,"main_character_class_id": string | null,"main_character_id": string | null,"main_character_level": number | null,"main_character_name": string | null,"name": string | null,"role": Database["public"]['Enums']["guild_role"],"user_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "characters_class_id_fkey"
      columns: ["main_character_class_id"]
isOneToOne: false
      referencedRelation: "game_classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guild_members_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guild_members_guild_id_fkey"
      columns: ["guild_id"]
isOneToOne: false
      referencedRelation: "my_guilds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "guild_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"my_guilds": {
                  Row: {
                    "game_key": string,"game_name": string,"id": string,"member_count": number | null,"my_role": Database["public"]['Enums']["guild_role"],"name": string,"server_name": string | null,"timezone": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_invite":
{ Args: { "p_code": string }; Returns: string
                           },
"add_placeholder_member":
{ Args: { "p_display_name": string,"p_guild_id": string }; Returns: string
                           },
"change_member_role":
{ Args: { "p_member_id": string,"p_role": Database["public"]['Enums']["guild_role"] }; Returns: undefined
                           },
"create_guild":
{ Args: { "p_description"?: string,"p_game_key": string,"p_name": string,"p_server_name"?: string,"p_timezone"?: string }; Returns: string
                           },
"create_invite":
{ Args: { "p_expires_in_hours"?: number,"p_guild_id": string,"p_max_uses"?: number,"p_member_id"?: string,"p_role"?: Database["public"]['Enums']["guild_role"] }; Returns: string
                           },
"delete_character":
{ Args: { "p_character_id": string }; Returns: undefined
                           },
"delete_event":
{ Args: { "p_event_id": string,"p_scope"?: string }; Returns: number
                           },
"delete_guild":
{ Args: { "p_guild_id": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"get_invite":
{ Args: { "p_code": string }; Returns: {
              "already_member": boolean,"game_name": string,"guild_id": string,"guild_name": string,"member_count": number,"placeholder_name": string,"problem": string,"role": Database["public"]['Enums']["guild_role"],"server_name": string
            }[]
                           },
"remove_member":
{ Args: { "p_member_id": string }; Returns: undefined
                           },
"revoke_invite":
{ Args: { "p_invite_id": string }; Returns: undefined
                           },
"save_character":
{ Args: { "p_attributes"?: Json,"p_character_id": string,"p_class_id": string,"p_level": number,"p_member_id": string,"p_name": string }; Returns: string
                           },
"save_event":
{ Args: { "p_capacity"?: number,"p_description"?: string,"p_duration_minutes"?: number,"p_event_id": string,"p_guild_id": string,"p_location"?: string,"p_min_level"?: number,"p_preset_key"?: string,"p_repeat_weeks"?: number,"p_starts_at": string,"p_title": string,"p_type": Database["public"]['Enums']["event_type"] }; Returns: string
                           },
"set_attendance":
{ Args: { "p_character_id"?: string,"p_event_id": string,"p_member_id"?: string,"p_note"?: string,"p_status": Database["public"]['Enums']["attendance_status"] }; Returns: undefined
                           },
"set_event_status":
{ Args: { "p_event_id": string,"p_status": Database["public"]['Enums']["event_status"] }; Returns: undefined
                           },
"set_main_character":
{ Args: { "p_character_id": string }; Returns: undefined
                           },
"transfer_leadership":
{ Args: { "p_member_id": string }; Returns: undefined
                           },
"update_guild":
{ Args: { "p_description"?: string,"p_guild_id": string,"p_name": string,"p_server_name"?: string,"p_timezone"?: string }; Returns: undefined
                           },
"update_profile":
{ Args: { "p_display_name": string }; Returns: undefined
                           }
          }
          Enums: {
            "attendance_status": "going"|"maybe"|"declined","class_archetype": "tank"|"healer"|"melee_dps"|"ranged_dps"|"support","event_status": "scheduled"|"cancelled","event_type": "raid"|"pvp"|"boss"|"dungeon"|"meeting"|"other","guild_role": "leader"|"officer"|"member","guild_visibility": "private"|"public"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "attendance_status": ["going", "maybe", "declined"],"class_archetype": ["tank", "healer", "melee_dps", "ranged_dps", "support"],"event_status": ["scheduled", "cancelled"],"event_type": ["raid", "pvp", "boss", "dungeon", "meeting", "other"],"guild_role": ["leader", "officer", "member"],"guild_visibility": ["private", "public"]
          }
        }
} as const
