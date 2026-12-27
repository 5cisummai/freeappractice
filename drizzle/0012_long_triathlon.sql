CREATE TABLE "ops"."prod_sync_state" (
	"key" text PRIMARY KEY NOT NULL,
	"fingerprint" text NOT NULL,
	"conflict" text
);
