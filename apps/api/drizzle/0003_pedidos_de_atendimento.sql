CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"product_id" uuid,
	"service" text NOT NULL,
	"product_name" text NOT NULL,
	"kind" "product_option_kind" NOT NULL,
	"unit" "price_unit",
	"sessions" integer,
	"quantity" integer DEFAULT 1 NOT NULL,
	"amount_cents" integer NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"email" text NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"status" "payment_status" DEFAULT 'PENDING' NOT NULL,
	"bipa_id" text,
	"brcode" text,
	"expires_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"end_to_end_id" text,
	"scheduled_at" timestamp with time zone,
	"note" text DEFAULT '' NOT NULL,
	"consent_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_code_unique" UNIQUE("code"),
	CONSTRAINT "orders_bipa_id_unique" UNIQUE("bipa_id")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status","created_at");