CREATE TABLE "athlete_guardians" (
	"id" text PRIMARY KEY NOT NULL,
	"athlete_id" text NOT NULL,
	"user_id" text,
	"name" text NOT NULL,
	"relation" text NOT NULL,
	"phone" text,
	"email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "athlete_guardians_relation_check" CHECK ("athlete_guardians"."relation" in ('ayah', 'ibu', 'wali'))
);
--> statement-breakpoint
ALTER TABLE "athlete_guardians" ADD CONSTRAINT "athlete_guardians_athlete_id_athletes_id_fk" FOREIGN KEY ("athlete_id") REFERENCES "public"."athletes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "athlete_guardians" ADD CONSTRAINT "athlete_guardians_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "athlete_guardians_athlete_idx" ON "athlete_guardians" USING btree ("athlete_id");--> statement-breakpoint
CREATE INDEX "athlete_guardians_user_idx" ON "athlete_guardians" USING btree ("user_id");