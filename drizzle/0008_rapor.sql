CREATE TABLE "assessment_items" (
	"id" text PRIMARY KEY NOT NULL,
	"assessment_id" text NOT NULL,
	"aspect" text NOT NULL,
	"score" integer NOT NULL,
	"note" text,
	CONSTRAINT "assessment_items_score_check" CHECK ("assessment_items"."score" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" text PRIMARY KEY NOT NULL,
	"club_id" text NOT NULL,
	"athlete_id" text NOT NULL,
	"coach_id" text,
	"period_month" integer NOT NULL,
	"period_year" integer NOT NULL,
	"level" text NOT NULL,
	"overall_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessments_month_check" CHECK ("assessments"."period_month" between 1 and 12)
);
--> statement-breakpoint
ALTER TABLE "assessment_items" ADD CONSTRAINT "assessment_items_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_athlete_id_athletes_id_fk" FOREIGN KEY ("athlete_id") REFERENCES "public"."athletes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_coach_id_coaches_id_fk" FOREIGN KEY ("coach_id") REFERENCES "public"."coaches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_items_assessment_aspect_idx" ON "assessment_items" USING btree ("assessment_id","aspect");--> statement-breakpoint
CREATE INDEX "assessments_club_period_idx" ON "assessments" USING btree ("club_id","period_year","period_month");--> statement-breakpoint
CREATE UNIQUE INDEX "assessments_athlete_period_idx" ON "assessments" USING btree ("athlete_id","period_year","period_month");