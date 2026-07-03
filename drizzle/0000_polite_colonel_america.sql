CREATE TYPE "public"."meter_type" AS ENUM('green', 'simple');--> statement-breakpoint
CREATE TABLE "green_meter_readings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"meter_id" uuid NOT NULL,
	"billing_month" date NOT NULL,
	"import_peak" numeric(12, 2) NOT NULL,
	"import_off_peak" numeric(12, 2) NOT NULL,
	"export_peak" numeric(12, 2) NOT NULL,
	"export_off_peak" numeric(12, 2) NOT NULL,
	"reading_date" date NOT NULL,
	"notes" varchar(500),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"type" "meter_type" NOT NULL,
	"meter_number" varchar(100),
	"installation_date" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simple_meter_readings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"meter_id" uuid NOT NULL,
	"billing_month" date NOT NULL,
	"current_reading" numeric(12, 2) NOT NULL,
	"reading_date" date NOT NULL,
	"notes" varchar(500),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"name" varchar(255),
	"email_verified" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "green_meter_readings" ADD CONSTRAINT "green_meter_readings_meter_id_meters_id_fk" FOREIGN KEY ("meter_id") REFERENCES "public"."meters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meters" ADD CONSTRAINT "meters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simple_meter_readings" ADD CONSTRAINT "simple_meter_readings_meter_id_meters_id_fk" FOREIGN KEY ("meter_id") REFERENCES "public"."meters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "green_meter_month_unique" ON "green_meter_readings" USING btree ("meter_id","billing_month");--> statement-breakpoint
CREATE INDEX "meters_user_id_idx" ON "meters" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "simple_meter_month_unique" ON "simple_meter_readings" USING btree ("meter_id","billing_month");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");