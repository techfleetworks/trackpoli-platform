
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "acknowledged_warnings": {
                  Row: {
                    "acknowledged_at": string,"acknowledged_by": string,"record_id": string,"record_version": number,"warning_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string,"acknowledged_by": string,"record_id": string,"record_version": number,"warning_code": string
                  }
                  Update: {
                    "acknowledged_at"?: string,"acknowledged_by"?: string,"record_id"?: string,"record_version"?: number,"warning_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "acknowledged_warnings_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_events": {
                  Row: {
                    "action": string,"actor_email": string | null,"actor_id": string | null,"actor_name": string | null,"actor_role": Database["public"]['Enums']["admin_role"] | null,"details": NonNullable<Json>,"id": number,"ip": unknown,"occurred_at": string,"request_id": string | null,"subject_id": string | null,"subject_type": string | null,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_email"?: string | null,"actor_id"?: string | null,"actor_name"?: string | null,"actor_role"?: Database["public"]['Enums']["admin_role"] | null,"details"?: NonNullable<Json>,"id"?: never,"ip"?: unknown,"occurred_at"?: string,"request_id"?: string | null,"subject_id"?: string | null,"subject_type"?: string | null,"summary": string
                  }
                  Update: {
                    "action"?: string,"actor_email"?: string | null,"actor_id"?: string | null,"actor_name"?: string | null,"actor_role"?: Database["public"]['Enums']["admin_role"] | null,"details"?: NonNullable<Json>,"id"?: never,"ip"?: unknown,"occurred_at"?: string,"request_id"?: string | null,"subject_id"?: string | null,"subject_type"?: string | null,"summary"?: string
                  }
                  Relationships: [
                    
                  ]
                },"citations": {
                  Row: {
                    "claim": string,"created_at": string,"created_by": string,"field_key": string | null,"id": string,"origin": Database["public"]['Enums']["value_origin"],"passage": string | null,"record_id": string,"row_ref": string | null,"source_id": string,"source_type": Database["public"]['Enums']["record_type"],"subject_kind": Database["public"]['Enums']["citation_subject"]
                  }
                  ComputedFields: never
                  Insert: {
                    "claim": string,"created_at"?: string,"created_by": string,"field_key"?: string | null,"id"?: string,"origin"?: Database["public"]['Enums']["value_origin"],"passage"?: string | null,"record_id": string,"row_ref"?: string | null,"source_id": string,"source_type"?: Database["public"]['Enums']["record_type"],"subject_kind": Database["public"]['Enums']["citation_subject"]
                  }
                  Update: {
                    "claim"?: string,"created_at"?: string,"created_by"?: string,"field_key"?: string | null,"id"?: string,"origin"?: Database["public"]['Enums']["value_origin"],"passage"?: string | null,"record_id"?: string,"row_ref"?: string | null,"source_id"?: string,"source_type"?: Database["public"]['Enums']["record_type"],"subject_kind"?: Database["public"]['Enums']["citation_subject"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "citations_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "citations_source_id_source_type_fkey"
      columns: ["source_id","source_type"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id","type"]
    }
                  ]
                },"field_flags": {
                  Row: {
                    "field_key": string,"id": string,"kind": Database["public"]['Enums']["flag_kind"],"note": string,"raised_at": string,"raised_by": string,"record_id": string,"resolution": string | null,"resolved_at": string | null,"resolved_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "field_key": string,"id"?: string,"kind"?: Database["public"]['Enums']["flag_kind"],"note": string,"raised_at"?: string,"raised_by": string,"record_id": string,"resolution"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null
                  }
                  Update: {
                    "field_key"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["flag_kind"],"note"?: string,"raised_at"?: string,"raised_by"?: string,"record_id"?: string,"resolution"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "field_flags_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    }
                  ]
                },"field_ticks": {
                  Row: {
                    "field_key": string,"record_id": string,"ticked_at": string,"ticked_by": string,"value_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "field_key": string,"record_id": string,"ticked_at"?: string,"ticked_by": string,"value_hash": string
                  }
                  Update: {
                    "field_key"?: string,"record_id"?: string,"ticked_at"?: string,"ticked_by"?: string,"value_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "field_ticks_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    }
                  ]
                },"must_tick_fields": {
                  Row: {
                    "field_key": string,"record_type": Database["public"]['Enums']["record_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "field_key": string,"record_type": Database["public"]['Enums']["record_type"]
                  }
                  Update: {
                    "field_key"?: string,"record_type"?: Database["public"]['Enums']["record_type"]
                  }
                  Relationships: [
                    
                  ]
                },"notification_preferences": {
                  Row: {
                    "admin_id": string,"key": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_id": string,"key": string,"value": NonNullable<Json>
                  }
                  Update: {
                    "admin_id"?: string,"key"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_preferences_admin_id_fkey"
      columns: ["admin_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"operational_events": {
                  Row: {
                    "actor_id": string | null,"component": string,"context": NonNullable<Json>,"duration_ms": number | null,"environment": string | null,"error_code": string | null,"http_status": number | null,"id": number,"message": string,"occurred_at": string,"release": string | null,"request_id": string | null,"severity": Database["public"]['Enums']["ops_severity"],"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"component": string,"context"?: NonNullable<Json>,"duration_ms"?: number | null,"environment"?: string | null,"error_code"?: string | null,"http_status"?: number | null,"id"?: never,"message": string,"occurred_at"?: string,"release"?: string | null,"request_id"?: string | null,"severity": Database["public"]['Enums']["ops_severity"],"source": string
                  }
                  Update: {
                    "actor_id"?: string | null,"component"?: string,"context"?: NonNullable<Json>,"duration_ms"?: number | null,"environment"?: string | null,"error_code"?: string | null,"http_status"?: number | null,"id"?: never,"message"?: string,"occurred_at"?: string,"release"?: string | null,"request_id"?: string | null,"severity"?: Database["public"]['Enums']["ops_severity"],"source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"parties": {
                  Row: {
                    "abbreviation": string | null,"contact_email": string | null,"founding_date": string | null,"ideology": string | null,"level": Database["public"]['Enums']["party_level"] | null,"logo_url": string | null,"name": string,"record_id": string,"registered_address": string | null,"registration_number": string | null,"registration_status": Database["public"]['Enums']["party_registration_status"] | null,"type": Database["public"]['Enums']["record_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "abbreviation"?: string | null,"contact_email"?: string | null,"founding_date"?: string | null,"ideology"?: string | null,"level"?: Database["public"]['Enums']["party_level"] | null,"logo_url"?: string | null,"name": string,"record_id": string,"registered_address"?: string | null,"registration_number"?: string | null,"registration_status"?: Database["public"]['Enums']["party_registration_status"] | null,"type"?: Database["public"]['Enums']["record_type"]
                  }
                  Update: {
                    "abbreviation"?: string | null,"contact_email"?: string | null,"founding_date"?: string | null,"ideology"?: string | null,"level"?: Database["public"]['Enums']["party_level"] | null,"logo_url"?: string | null,"name"?: string,"record_id"?: string,"registered_address"?: string | null,"registration_number"?: string | null,"registration_status"?: Database["public"]['Enums']["party_registration_status"] | null,"type"?: Database["public"]['Enums']["record_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "parties_record_id_type_fkey"
      columns: ["record_id","type"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id","type"]
    }
                  ]
                },"party_manifestos": {
                  Row: {
                    "election_year": number | null,"id": string,"party_id": string,"source_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "election_year"?: number | null,"id"?: string,"party_id": string,"source_id": string
                  }
                  Update: {
                    "election_year"?: number | null,"id"?: string,"party_id"?: string,"source_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "party_manifestos_party_id_fkey"
      columns: ["party_id"]
isOneToOne: false
      referencedRelation: "parties"
      referencedColumns: ["record_id"]
    },{
      foreignKeyName: "party_manifestos_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "sources"
      referencedColumns: ["record_id"]
    }
                  ]
                },"policy_acceptances": {
                  Row: {
                    "accepted_at": string,"admin_email": string,"admin_id": string,"document": string,"id": number,"ip": unknown,"request_id": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"admin_email": string,"admin_id": string,"document": string,"id"?: never,"ip"?: unknown,"request_id"?: string | null,"version": string
                  }
                  Update: {
                    "accepted_at"?: string,"admin_email"?: string,"admin_id"?: string,"document"?: string,"id"?: never,"ip"?: unknown,"request_id"?: string | null,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"policy_versions": {
                  Row: {
                    "current_version": string,"document": string,"published_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "current_version": string,"document": string,"published_at"?: string
                  }
                  Update: {
                    "current_version"?: string,"document"?: string,"published_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "activated_at": string | null,"created_at": string,"deactivated_at": string | null,"deactivated_by": string | null,"display_name": string,"email": string,"id": string,"invited_at": string | null,"invited_by": string | null,"last_sign_in_at": string | null,"role": Database["public"]['Enums']["admin_role"],"status": Database["public"]['Enums']["admin_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"created_at"?: string,"deactivated_at"?: string | null,"deactivated_by"?: string | null,"display_name": string,"email": string,"id": string,"invited_at"?: string | null,"invited_by"?: string | null,"last_sign_in_at"?: string | null,"role"?: Database["public"]['Enums']["admin_role"],"status"?: Database["public"]['Enums']["admin_status"],"updated_at"?: string
                  }
                  Update: {
                    "activated_at"?: string | null,"created_at"?: string,"deactivated_at"?: string | null,"deactivated_by"?: string | null,"display_name"?: string,"email"?: string,"id"?: string,"invited_at"?: string | null,"invited_by"?: string | null,"last_sign_in_at"?: string | null,"role"?: Database["public"]['Enums']["admin_role"],"status"?: Database["public"]['Enums']["admin_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"published_snapshots": {
                  Row: {
                    "data": NonNullable<Json>,"id": number,"published_at": string,"published_by": string,"record_id": string,"unpublished_at": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "data": NonNullable<Json>,"id"?: never,"published_at"?: string,"published_by": string,"record_id": string,"unpublished_at"?: string | null,"version": number
                  }
                  Update: {
                    "data"?: NonNullable<Json>,"id"?: never,"published_at"?: string,"published_by"?: string,"record_id"?: string,"unpublished_at"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "published_snapshots_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"record_history": {
                  Row: {
                    "actor_id": string | null,"actor_name": string | null,"change_kind": Database["public"]['Enums']["history_kind"],"field_key": string | null,"id": number,"new_value": Json | null,"occurred_at": string,"old_value": Json | null,"origin": Database["public"]['Enums']["value_origin"],"reason": string | null,"record_id": string,"record_version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_name"?: string | null,"change_kind": Database["public"]['Enums']["history_kind"],"field_key"?: string | null,"id"?: never,"new_value"?: Json | null,"occurred_at"?: string,"old_value"?: Json | null,"origin"?: Database["public"]['Enums']["value_origin"],"reason"?: string | null,"record_id": string,"record_version": number
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_name"?: string | null,"change_kind"?: Database["public"]['Enums']["history_kind"],"field_key"?: string | null,"id"?: never,"new_value"?: Json | null,"occurred_at"?: string,"old_value"?: Json | null,"origin"?: Database["public"]['Enums']["value_origin"],"reason"?: string | null,"record_id"?: string,"record_version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "record_history_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    }
                  ]
                },"record_tags": {
                  Row: {
                    "record_id": string,"tag_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "record_id": string,"tag_id": string
                  }
                  Update: {
                    "record_id"?: string,"tag_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "record_tags_record_id_fkey"
      columns: ["record_id"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "record_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    }
                  ]
                },"records": {
                  Row: {
                    "created_at": string,"created_by": string,"deleted_at": string | null,"deleted_by": string | null,"id": string,"previous_status": Database["public"]['Enums']["record_status"] | null,"status": Database["public"]['Enums']["record_status"],"status_note": string | null,"type": Database["public"]['Enums']["record_type"],"updated_at": string,"updated_by": string,"verified_at": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"previous_status"?: Database["public"]['Enums']["record_status"] | null,"status"?: Database["public"]['Enums']["record_status"],"status_note"?: string | null,"type": Database["public"]['Enums']["record_type"],"updated_at"?: string,"updated_by": string,"verified_at"?: string | null,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"previous_status"?: Database["public"]['Enums']["record_status"] | null,"status"?: Database["public"]['Enums']["record_status"],"status_note"?: string | null,"type"?: Database["public"]['Enums']["record_type"],"updated_at"?: string,"updated_by"?: string,"verified_at"?: string | null,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"sign_in_lockouts": {
                  Row: {
                    "email_hash": string,"failures": number,"locked_until": string | null,"strikes": number,"updated_at": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "email_hash": string,"failures"?: number,"locked_until"?: string | null,"strikes"?: number,"updated_at"?: string,"window_start"?: string
                  }
                  Update: {
                    "email_hash"?: string,"failures"?: number,"locked_until"?: string | null,"strikes"?: number,"updated_at"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sources": {
                  Row: {
                    "archived_url": string | null,"author_org": string | null,"document_title": string | null,"last_verified_at": string | null,"link_checked_at": string | null,"link_failures": number,"link_http_status": number | null,"link_status": Database["public"]['Enums']["link_status"],"name": string,"original_url": string | null,"publication_date": string | null,"record_id": string,"replaced_by": string | null,"retired_at": string | null,"retired_by": string | null,"retired_reason": string | null,"source_type": Database["public"]['Enums']["source_type"],"summary": string | null,"type": Database["public"]['Enums']["record_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_url"?: string | null,"author_org"?: string | null,"document_title"?: string | null,"last_verified_at"?: string | null,"link_checked_at"?: string | null,"link_failures"?: number,"link_http_status"?: number | null,"link_status"?: Database["public"]['Enums']["link_status"],"name": string,"original_url"?: string | null,"publication_date"?: string | null,"record_id": string,"replaced_by"?: string | null,"retired_at"?: string | null,"retired_by"?: string | null,"retired_reason"?: string | null,"source_type"?: Database["public"]['Enums']["source_type"],"summary"?: string | null,"type"?: Database["public"]['Enums']["record_type"]
                  }
                  Update: {
                    "archived_url"?: string | null,"author_org"?: string | null,"document_title"?: string | null,"last_verified_at"?: string | null,"link_checked_at"?: string | null,"link_failures"?: number,"link_http_status"?: number | null,"link_status"?: Database["public"]['Enums']["link_status"],"name"?: string,"original_url"?: string | null,"publication_date"?: string | null,"record_id"?: string,"replaced_by"?: string | null,"retired_at"?: string | null,"retired_by"?: string | null,"retired_reason"?: string | null,"source_type"?: Database["public"]['Enums']["source_type"],"summary"?: string | null,"type"?: Database["public"]['Enums']["record_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "sources_record_id_type_fkey"
      columns: ["record_id","type"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id","type"]
    },{
      foreignKeyName: "sources_replaced_by_fkey"
      columns: ["replaced_by"]
isOneToOne: false
      referencedRelation: "records"
      referencedColumns: ["id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string
                  }
                  Update: {
                    "id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_citation":
{ Args: { "p_claim": string,"p_field": string,"p_id": string,"p_kind": Database["public"]['Enums']["citation_subject"],"p_passage"?: string,"p_row": string,"p_source": string,"p_version": number }; Returns: string
                           },
"add_manifesto":
{ Args: { "p_id": string,"p_source": string,"p_version": number,"p_year": number }; Returns: string
                           },
"clear_sign_in_failures":
{ Args: { "p_hash": string }; Returns: undefined
                           },
"create_party":
{ Args: { "p_data": Json }; Returns: string
                           },
"create_source":
{ Args: { "p_data": Json }; Returns: string
                           },
"current_admin_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["admin_role"]
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"delete_record":
{ Args: { "p_id": string,"p_version": number }; Returns: undefined
                           },
"discard_changes":
{ Args: { "p_id": string,"p_version": number }; Returns: number
                           },
"has_accepted_current_policies":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_aal2":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_active_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_manager":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"link_check_due":
{ Args: { "p_limit"?: number }; Returns: {
              "original_url": string,"record_id": string
            }[]
                           },
"log_error":
{ Args: { "p_actor"?: string,"p_component": string,"p_context"?: Json,"p_duration_ms"?: number,"p_environment"?: string,"p_error_code": string,"p_http_status"?: number,"p_message": string,"p_release"?: string,"p_request"?: string,"p_severity": Database["public"]['Enums']["ops_severity"],"p_source": string }; Returns: number
                           },
"log_event":
{ Args: { "p_action": string,"p_actor": string,"p_details"?: Json,"p_ip"?: unknown,"p_request"?: string,"p_subject_id": string,"p_subject_type": string,"p_summary": string }; Returns: number
                           },
"publish_checklist":
{ Args: { "p_id": string }; Returns: Json
                           },
"publish_record":
{ Args: { "p_acknowledged"?: (string)[],"p_id": string,"p_version": number }; Returns: number
                           },
"purge_deleted_records":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"purge_operational_events":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"raise_flag":
{ Args: { "p_id": string,"p_key": string,"p_note": string }; Returns: string
                           },
"rate_limit_check":
{ Args: { "p_key": string,"p_max": number,"p_window": string }; Returns: boolean
                           },
"rec_actor":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"rec_create":
{ Args: { "p_data": Json,"p_type": Database["public"]['Enums']["record_type"] }; Returns: string
                           },
"rec_field_hash":
{ Args: { "p_id": string,"p_key": string }; Returns: string
                           },
"rec_history":
{ Args: { "p_field": string,"p_kind": Database["public"]['Enums']["history_kind"],"p_new": Json,"p_old": Json,"p_origin"?: Database["public"]['Enums']["value_origin"],"p_reason"?: string,"p_record": string }; Returns: undefined
                           },
"rec_lock":
{ Args: { "p_id": string,"p_version": number }; Returns: {
              "created_at": string,
"created_by": string,
"deleted_at": string | null,
"deleted_by": string | null,
"id": string,
"previous_status": Database["public"]['Enums']["record_status"] | null,
"status": Database["public"]['Enums']["record_status"],
"status_note": string | null,
"type": Database["public"]['Enums']["record_type"],
"updated_at": string,
"updated_by": string,
"verified_at": string | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "records"
        isOneToOne: true
        isSetofReturn: false
      } },
"rec_set_status":
{ Args: { "p_action": string,"p_id": string,"p_note": string,"p_to": Database["public"]['Enums']["record_status"] }; Returns: undefined
                           },
"rec_snapshot_data":
{ Args: { "p_id": string }; Returns: Json
                           },
"rec_touch_edit":
{ Args: { "p_id": string }; Returns: undefined
                           },
"recently_deleted":
{ Args: Record<PropertyKey, never>; Returns: {
              "days_left": number,"deleted_at": string,"deleted_by": string,"id": string,"name": string,"type": Database["public"]['Enums']["record_type"]
            }[]
                           },
"record_link_result":
{ Args: { "p_http": number,"p_ok": boolean,"p_source": string }; Returns: Database["public"]['Enums']["link_status"]
                           },
"record_sign_in_failure":
{ Args: { "p_hash": string }; Returns: string
                           },
"record_visible":
{ Args: { "p_id": string }; Returns: boolean
                           },
"reject_record":
{ Args: { "p_id": string,"p_reason": string,"p_version": number }; Returns: number
                           },
"remove_citation":
{ Args: { "p_citation": string,"p_version": number }; Returns: undefined
                           },
"remove_manifesto":
{ Args: { "p_id": string,"p_source": string,"p_version": number }; Returns: undefined
                           },
"request_correction":
{ Args: { "p_id": string,"p_note": string,"p_version": number }; Returns: number
                           },
"resolve_flag":
{ Args: { "p_flag": string,"p_resolution": string }; Returns: undefined
                           },
"restore_record":
{ Args: { "p_id": string }; Returns: undefined
                           },
"revoke_user_sessions":
{ Args: { "p_user": string }; Returns: undefined
                           },
"save_record":
{ Args: { "p_changes": Json,"p_id": string,"p_reason"?: string,"p_version": number }; Returns: number
                           },
"sign_in_attempts_remaining":
{ Args: { "p_hash": string }; Returns: number
                           },
"sign_in_lock_threshold":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"sign_in_paused_until":
{ Args: { "p_hash": string }; Returns: string
                           },
"source_replace":
{ Args: { "p_new": string,"p_old": string,"p_reason": string }; Returns: number
                           },
"source_retire":
{ Args: { "p_reason": string,"p_source": string }; Returns: undefined
                           },
"source_used_by":
{ Args: { "p_source": string }; Returns: {
              "name": string,"record_id": string,"type": Database["public"]['Enums']["record_type"],"via": string
            }[]
                           },
"submit_for_review":
{ Args: { "p_id": string,"p_version": number }; Returns: number
                           },
"tick_field":
{ Args: { "p_id": string,"p_key": string,"p_on"?: boolean,"p_version": number }; Returns: number
                           },
"unpublish_record":
{ Args: { "p_id": string,"p_reason": string,"p_version": number }; Returns: number
                           },
"unticked_fields":
{ Args: { "p_id": string }; Returns: (string)[]
                           },
"verify_record":
{ Args: { "p_id": string,"p_version": number }; Returns: number
                           }
          }
          Enums: {
            "admin_role": "admin"|"admin_manager","admin_status": "invited"|"active"|"deactivated","citation_subject": "field"|"row"|"record","flag_kind": "conflict","history_kind": "created"|"field"|"status"|"citation"|"tick"|"warning"|"flag"|"source"|"tag","link_status": "unchecked"|"ok"|"broken","ops_severity": "warning"|"error"|"critical","party_level": "federal"|"state"|"lga","party_registration_status": "registered"|"deregistered"|"suspended","record_status": "draft"|"awaiting_review"|"needs_correction"|"rejected"|"verified"|"published","record_type": "party"|"source","source_type": "official_document"|"news_article"|"manifesto"|"social_media"|"press_release"|"interview"|"other","value_origin": "admin"|"ai_populated"|"imported"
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
  "public": {
          Enums: {
            "admin_role": ["admin", "admin_manager"],"admin_status": ["invited", "active", "deactivated"],"citation_subject": ["field", "row", "record"],"flag_kind": ["conflict"],"history_kind": ["created", "field", "status", "citation", "tick", "warning", "flag", "source", "tag"],"link_status": ["unchecked", "ok", "broken"],"ops_severity": ["warning", "error", "critical"],"party_level": ["federal", "state", "lga"],"party_registration_status": ["registered", "deregistered", "suspended"],"record_status": ["draft", "awaiting_review", "needs_correction", "rejected", "verified", "published"],"record_type": ["party", "source"],"source_type": ["official_document", "news_article", "manifesto", "social_media", "press_release", "interview", "other"],"value_origin": ["admin", "ai_populated", "imported"]
          }
        }
} as const
