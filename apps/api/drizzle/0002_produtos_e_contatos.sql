CREATE TYPE "public"."lead_status" AS ENUM('NEW', 'IN_PROGRESS', 'WON', 'LOST');--> statement-breakpoint
CREATE TYPE "public"."product_option_kind" AS ENUM('INTAKE', 'TRIAL', 'SINGLE', 'MONTHLY', 'QUARTERLY', 'SEMIANNUAL');--> statement-breakpoint
CREATE TYPE "public"."price_unit" AS ENUM('PER_SESSION', 'PER_HOUR', 'PER_PERSON', 'PER_GROUP');--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"service" text NOT NULL,
	"product" text,
	"message" text DEFAULT '' NOT NULL,
	"status" "lead_status" DEFAULT 'NEW' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"kind" "product_option_kind" NOT NULL,
	"price_cents" integer,
	"unit" "price_unit",
	"sessions" integer,
	"show_price" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"service" text NOT NULL,
	"name" text NOT NULL,
	"format" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "product_options" ADD CONSTRAINT "product_options_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leads_status_idx" ON "leads" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "product_options_kind_uq" ON "product_options" USING btree ("product_id","kind");