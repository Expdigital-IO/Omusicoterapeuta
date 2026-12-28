CREATE TABLE "order_renewals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"bipa_id" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"status" "payment_status" DEFAULT 'PENDING' NOT NULL,
	"due_on" date NOT NULL,
	"paid_at" timestamp with time zone,
	"end_to_end_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_renewals_bipa_id_unique" UNIQUE("bipa_id")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "auto_renew" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "bipa_recurrence_id" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "renewal_status" "subscription_status";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "paid_until" date;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "next_charge_on" date;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "canceled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "canceled_by" text;--> statement-breakpoint
ALTER TABLE "order_renewals" ADD CONSTRAINT "order_renewals_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_renewals_order_idx" ON "order_renewals" USING btree ("order_id","due_on");--> statement-breakpoint
CREATE INDEX "orders_renewal_idx" ON "orders" USING btree ("renewal_status");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_bipa_recurrence_id_unique" UNIQUE("bipa_recurrence_id");