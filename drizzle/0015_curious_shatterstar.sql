ALTER TABLE "auth"."subscriptions" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "auth"."subscriptions" CASCADE;--> statement-breakpoint
ALTER TABLE "app"."super_grants" RENAME TO "plan_grants";--> statement-breakpoint
ALTER TABLE "app"."super_billing_access" RENAME TO "plan_subscriptions";--> statement-breakpoint
ALTER TABLE "app"."super_usage_rollups" RENAME TO "usage_rollups";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" RENAME COLUMN "stripe_customer_id" TO "provider_customer_id";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" RENAME COLUMN "stripe_subscription_id" TO "provider_subscription_id";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" RENAME COLUMN "super_ended_at" TO "ended_at";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP CONSTRAINT "super_billing_access_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."plan_grants" DROP CONSTRAINT "super_grants_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" DROP CONSTRAINT "super_usage_rollups_user_id_users_id_fk";
--> statement-breakpoint
DROP INDEX "app"."super_billing_access_subscription_uq";--> statement-breakpoint
DROP INDEX "app"."super_billing_access_user_idx";--> statement-breakpoint
DROP INDEX "app"."super_billing_access_status_idx";--> statement-breakpoint
DROP INDEX "app"."super_grants_user_expiry_idx";--> statement-breakpoint
DROP INDEX "app"."super_grants_user_indefinite_unrevoked_uq";--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" DROP CONSTRAINT "super_usage_rollups_user_id_month_pk";--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" ADD CONSTRAINT "usage_rollups_user_id_month_pk" PRIMARY KEY("user_id","month");--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" ADD COLUMN "provider" text NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."plan_grants" ADD COLUMN "plan" text DEFAULT 'super' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" ADD CONSTRAINT "plan_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."plan_grants" ADD CONSTRAINT "plan_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" ADD CONSTRAINT "usage_rollups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plan_subscriptions_provider_subscription_uq" ON "app"."plan_subscriptions" USING btree ("provider","provider_subscription_id");--> statement-breakpoint
CREATE INDEX "plan_subscriptions_user_idx" ON "app"."plan_subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "plan_subscriptions_status_idx" ON "app"."plan_subscriptions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "plan_grants_user_expiry_idx" ON "app"."plan_grants" USING btree ("user_id","starts_at","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "plan_grants_user_plan_indefinite_unrevoked_uq" ON "app"."plan_grants" USING btree ("user_id","plan") WHERE "app"."plan_grants"."revoked_at" is null and "app"."plan_grants"."expires_at" >= '9999-12-31 23:59:59+00'::timestamptz;--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "cancel_at";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "billing_issue";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "billing_issue_at";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "last_stripe_event_id";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "last_stripe_event_created";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "last_billing_event_created";