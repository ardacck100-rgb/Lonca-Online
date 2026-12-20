ALTER TABLE "game_templates" ADD COLUMN "event_presets" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "preset_key" text;