ALTER TABLE "invoices" DROP CONSTRAINT "invoices_amount_check";--> statement-breakpoint
DROP INDEX "invoices_athlete_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_athlete_period_idx" ON "invoices" USING btree ("athlete_id","period_year","period_month");--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_amount_check" CHECK ("invoices"."paid_amount" between 0 and "invoices"."amount");