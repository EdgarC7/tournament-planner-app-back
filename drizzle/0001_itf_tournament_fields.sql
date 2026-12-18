ALTER TABLE "tournaments" ALTER COLUMN "country_code" SET DATA TYPE varchar(3);--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "prize_money" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "indoor_or_outdoor" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "circuit_code" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "country_name" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "status_desc" text;