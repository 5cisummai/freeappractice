ALTER TABLE "app"."user_profiles" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "bio" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "avatar" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "shared_fields" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "profile_timezone" text DEFAULT 'UTC' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD CONSTRAINT "user_profiles_username_uq" UNIQUE("username");