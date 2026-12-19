ALTER TABLE "content"."quality_review_batches" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."quality_review_job_candidates" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."quality_review_job_items" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."quality_review_jobs" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."question_quality_audits" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "content"."quality_review_batches" CASCADE;--> statement-breakpoint
DROP TABLE "content"."quality_review_job_candidates" CASCADE;--> statement-breakpoint
DROP TABLE "content"."quality_review_job_items" CASCADE;--> statement-breakpoint
DROP TABLE "content"."quality_review_jobs" CASCADE;--> statement-breakpoint
DROP TABLE "content"."question_quality_audits" CASCADE;--> statement-breakpoint
DROP INDEX "content"."question_quality_state_idx";--> statement-breakpoint
DROP INDEX "content"."question_quality_review_idx";--> statement-breakpoint
ALTER TABLE "content"."question_quality" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "content"."question_quality" ADD COLUMN "reviewer_id" text;--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "source_hash";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "source_etag";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "source_created_at";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "course";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "unit";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "state";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "ai_assessment";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "human_assessment";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "final_source";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "needs_human_review";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "human_review_reason";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "blind_human_review";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "answer_incorrect_count";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "question_unclear_count";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "explanation_unclear_count";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "unique_reporters";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "feedback_priority";