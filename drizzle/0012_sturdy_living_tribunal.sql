CREATE TABLE "app"."lesson_progress" (
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"current_block_id" text,
	"completed_block_ids" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_progress_user_id_lesson_id_pk" PRIMARY KEY("user_id","lesson_id")
);
--> statement-breakpoint
CREATE TABLE "app"."lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"user_id" text,
	"course" text NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lessons_source_check" CHECK ("app"."lessons"."source" IN ('handcrafted', 'pip')),
	CONSTRAINT "lessons_status_check" CHECK ("app"."lessons"."status" IN ('published', 'archived')),
	CONSTRAINT "lessons_source_user_check" CHECK (("app"."lessons"."source" = 'handcrafted' AND "app"."lessons"."user_id" IS NULL) OR ("app"."lessons"."source" = 'pip' AND "app"."lessons"."user_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "app"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lessons_source_course_idx" ON "app"."lessons" USING btree ("source","course");--> statement-breakpoint
CREATE INDEX "lessons_user_updated_idx" ON "app"."lessons" USING btree ("user_id","updated_at");