CREATE TABLE "app"."super_promo_codes" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"redeemed_at" timestamp with time zone,
	"grant_id" text
);
--> statement-breakpoint
ALTER TABLE "app"."super_promo_codes" ADD CONSTRAINT "super_promo_codes_grant_id_plan_grants_id_fk" FOREIGN KEY ("grant_id") REFERENCES "app"."plan_grants"("id") ON DELETE set null ON UPDATE no action;