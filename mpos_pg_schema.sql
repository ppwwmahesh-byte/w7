-- PostgreSQL Full Schema generated from MySQL \n
CREATE DATABASE mpos_db;

-- RUN THIS AFTER CONNECTING TO mpos_db

CREATE TABLE IF NOT EXISTS "bank_accounts" (
  "id" SERIAL,
  "name" varchar(255) NOT NULL,
  "account_number" varchar(100) DEFAULT NULL,
  "balance" decimal(15,2) DEFAULT '0.00',
  "type" varchar(20) DEFAULT 'cash',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "banners" (
  "id" SERIAL,
  "title" varchar(255) DEFAULT NULL,
  "subtitle" text,
  "image" TEXT,
  "link" varchar(255) DEFAULT NULL,
  "is_active" tinyINTEGER DEFAULT '1',
  "sort_order" INTEGER DEFAULT '0',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "barcodes" (
  "id" SERIAL,
  "product_id" INTEGER DEFAULT NULL,
  "code" varchar(255) NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  UNIQUE("code"),
  CONSTRAINT "barcodes_ibfk_1" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "bill_payments" (
  "id" SERIAL,
  "bill_id" INTEGER DEFAULT NULL,
  "payment_method" varchar(50) DEFAULT NULL,
  "amount" decimal(15,2) DEFAULT NULL,
  "payment_date" date DEFAULT NULL,
  "cheque_number" varchar(100) DEFAULT NULL,
  "cheque_date" date DEFAULT NULL,
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  CONSTRAINT "bill_payments_ibfk_1" FOREIGN KEY ("bill_id") REFERENCES "supplier_bills" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "brands" (
  "id" SERIAL,
  "name" varchar(255) NOT NULL,
  "slug" varchar(255) NOT NULL,
  "logo_url" text,
  "description" text,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  UNIQUE("slug")
);

CREATE TABLE IF NOT EXISTS "cancel_requests" (
  "id" BIGINTEGER NOT NULL,
  "sale_id" INTEGER DEFAULT NULL,
  "requested_by" INTEGER DEFAULT NULL,
  "reason" text,
  "status" varchar(20) DEFAULT 'pending',
  "admin_id" INTEGER DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" timestamp NULL DEFAULT NULL,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "card_payments" (
  "id" SERIAL,
  "sale_id" INTEGER NOT NULL,
  "amount" decimal(10,2) NOT NULL,
  "expected_settlement_date" TIMESTAMP NOT NULL,
  "status" VARCHAR DEFAULT 'PENDING',
  "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  CONSTRAINT "card_payments_ibfk_1" FOREIGN KEY ("sale_id") REFERENCES "sales" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "cash_flows" (
  "id" SERIAL,
  "type" varchar(20) NOT NULL,
  "amount" decimal(15,2) NOT NULL DEFAULT '0.00',
  "description" text,
  "performed_by" INTEGER DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  CONSTRAINT "cash_flows_ibfk_1" FOREIGN KEY ("performed_by") REFERENCES "users" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "cashier_shifts" (
  "id" SERIAL,
  "cashier_id" INTEGER NOT NULL,
  "start_time" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "end_time" timestamp NULL DEFAULT NULL,
  "status" VARCHAR DEFAULT 'open',
  "opening_balance" decimal(15,2) DEFAULT '0.00',
  "closing_cash_balance" decimal(15,2) DEFAULT '0.00',
  "closing_card_balance" decimal(15,2) DEFAULT '0.00',
  "actual_cash_handed_over" decimal(15,2) DEFAULT '0.00',
  "handover_method" VARCHAR DEFAULT NULL,
  "deposit_slip_url" text,
  "admin_comment" text,
  "admin_id" INTEGER DEFAULT NULL,
  "approved_at" timestamp NULL DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "remaining_cash" decimal(15,2) DEFAULT '0.00',
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "categories" (
  "id" SERIAL,
  "name" varchar(255) NOT NULL,
  "slug" varchar(255) NOT NULL,
  "description" text,
  "image_url" text,
  "parent_id" INTEGER DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "specs" TEXT,
  PRIMARY KEY ("id"),
  UNIQUE("slug"),
  CONSTRAINT "categories_ibfk_1" FOREIGN KEY ("parent_id") REFERENCES "categories" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "customers" (
  "id" SERIAL,
  "name" varchar(255) NOT NULL,
  "phone" varchar(50) DEFAULT NULL,
  "email" varchar(255) DEFAULT NULL,
  "address" text,
  "total_orders" INTEGER DEFAULT '0',
  "total_spent" decimal(15,2) DEFAULT '0.00',
  "total_due" decimal(15,2) DEFAULT '0.00',
  "last_purchase_date" timestamp NULL DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "birthday" date DEFAULT NULL,
  "last_birthday_wish_year" INTEGER DEFAULT NULL,
  "loyalty_points" decimal(15,2) DEFAULT '0.00',
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "day_ends" (
  "id" SERIAL,
  "cashier_id" INTEGER NOT NULL,
  "date" date NOT NULL,
  "cash_amount" decimal(15,2) DEFAULT '0.00',
  "card_amount" decimal(15,2) DEFAULT '0.00',
  "transfer_to" VARCHAR NOT NULL,
  "deposit_slip_url" text,
  "status" VARCHAR DEFAULT 'pending',
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  CONSTRAINT "day_ends_ibfk_1" FOREIGN KEY ("cashier_id") REFERENCES "users" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "expenses" (
  "id" SERIAL,
  "description" text NOT NULL,
  "amount" decimal(15,2) NOT NULL DEFAULT '0.00',
  "category" varchar(100) DEFAULT NULL,
  "is_paid" tinyINTEGER DEFAULT '1',
  "payment_method" varchar(50) DEFAULT NULL,
  "due_date" date DEFAULT NULL,
  "reference_no" varchar(100) DEFAULT NULL,
  "status" varchar(20) DEFAULT 'paid',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "user_id" INTEGER DEFAULT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_expenses_user" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "notification_reads" (
  "notification_id" varchar(255) NOT NULL,
  "user_id" INTEGER NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("notification_id","user_id")
);

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" SERIAL,
  "user_id" INTEGER DEFAULT NULL,
  "title" varchar(255) NOT NULL,
  "message" text,
  "type" varchar(50) DEFAULT NULL,
  "is_read" tinyINTEGER DEFAULT '0',
  "related_id" INTEGER DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "online_order_items" (
  "id" SERIAL,
  "order_id" INTEGER NOT NULL,
  "product_id" varchar(50) DEFAULT NULL,
  "product_name" varchar(255) NOT NULL,
  "unit_price" decimal(15,2) DEFAULT '0.00',
  "qty" INTEGER DEFAULT '1',
  "line_total" decimal(15,2) DEFAULT '0.00',
  PRIMARY KEY ("id"),
  CONSTRAINT "online_order_items_ibfk_1" FOREIGN KEY ("order_id") REFERENCES "online_orders" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "online_orders" (
  "id" SERIAL,
  "order_number" varchar(50) NOT NULL,
  "user_id" INTEGER DEFAULT NULL,
  "customer_name" varchar(255) NOT NULL,
  "customer_phone" varchar(50) NOT NULL,
  "customer_email" varchar(255) DEFAULT NULL,
  "delivery_address" text NOT NULL,
  "district" varchar(100) NOT NULL,
  "order_notes" text,
  "payment_method" varchar(50) DEFAULT 'BANK_TRANSFER',
  "receipt_path" varchar(500) DEFAULT NULL,
  "subtotal" decimal(15,2) DEFAULT '0.00',
  "shipping" decimal(15,2) DEFAULT '0.00',
  "total" decimal(15,2) DEFAULT '0.00',
  "status" varchar(30) DEFAULT 'pending',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_by_id" INTEGER DEFAULT NULL,
  "updated_by_name" varchar(255) DEFAULT NULL,
  "delivery_confirmed_at" timestamp NULL DEFAULT NULL,
  "delivery_confirmed_by" INTEGER DEFAULT NULL,
  "tax" decimal(15,2) DEFAULT '0.00',
  "tax_rate" decimal(5,2) DEFAULT '0.00',
  "bank_credited" tinyINTEGER DEFAULT '0',
  PRIMARY KEY ("id"),
  UNIQUE("order_number")
);

CREATE TABLE IF NOT EXISTS "order_status_requests" (
  "id" SERIAL,
  "order_id" INTEGER NOT NULL,
  "order_number" varchar(50) NOT NULL,
  "current_status" varchar(30) NOT NULL,
  "requested_status" varchar(30) NOT NULL,
  "reason" text NOT NULL,
  "requested_by_id" INTEGER NOT NULL,
  "requested_by_name" varchar(255) NOT NULL,
  "status" varchar(20) DEFAULT 'pending',
  "admin_id" INTEGER DEFAULT NULL,
  "admin_name" varchar(255) DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" timestamp NULL DEFAULT NULL,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "otp_codes" (
  "id" SERIAL,
  "email" varchar(255) NOT NULL,
  "code" varchar(10) NOT NULL,
  "expires_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "owner_withdrawals" (
  "id" BIGINTEGER NOT NULL,
  "amount" decimal(15,2) NOT NULL,
  "source" varchar(20) NOT NULL,
  "notes" text,
  "performed_by" INTEGER DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "type" varchar(10) DEFAULT 'OUT',
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "product_change_requests" (
  "id" SERIAL,
  "product_id" INTEGER NOT NULL,
  "requested_by" INTEGER DEFAULT NULL,
  "request_type" varchar(50) NOT NULL,
  "reason" text,
  "qty_to_remove" INTEGER DEFAULT NULL,
  "new_quantity" INTEGER DEFAULT NULL,
  "stock_to_remove" INTEGER DEFAULT NULL,
  "specific_barcodes" TEXT,
  "status" varchar(20) DEFAULT 'PENDING',
  "admin_comment" text,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "new_price" decimal(10,2) DEFAULT NULL,
  "new_buying_price" decimal(10,2) DEFAULT NULL,
  "new_wholesale_price" decimal(10,2) DEFAULT NULL,
  "new_medium_wholesale_price" decimal(10,2) DEFAULT NULL,
  "new_distributor_price" decimal(10,2) DEFAULT NULL,
  "new_original_price" decimal(10,2) DEFAULT NULL,
  "old_name" varchar(255) DEFAULT NULL,
  "new_name" varchar(255) DEFAULT NULL,
  "old_quantity" INTEGER DEFAULT NULL,
  "old_price" decimal(10,2) DEFAULT NULL,
  "old_buying_price" decimal(10,2) DEFAULT NULL,
  "old_wholesale_price" decimal(10,2) DEFAULT NULL,
  "old_medium_wholesale_price" decimal(10,2) DEFAULT NULL,
  "old_distributor_price" decimal(10,2) DEFAULT NULL,
  "old_original_price" decimal(10,2) DEFAULT NULL,
  "old_category_id" INTEGER DEFAULT NULL,
  "new_category_id" INTEGER DEFAULT NULL,
  "old_brand_id" INTEGER DEFAULT NULL,
  "new_brand_id" INTEGER DEFAULT NULL,
  "old_low_stock_threshold" INTEGER DEFAULT NULL,
  "new_low_stock_threshold" INTEGER DEFAULT NULL,
  "new_warranty" varchar(255) DEFAULT NULL,
  "old_warranty" varchar(255) DEFAULT NULL,
  "new_location" varchar(255) DEFAULT NULL,
  "old_location" varchar(255) DEFAULT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "fk_product_change_req_product_id" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE,
  CONSTRAINT "product_change_requests_ibfk_1" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE,
  CONSTRAINT "product_change_requests_ibfk_2" FOREIGN KEY ("requested_by") REFERENCES "users" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "product_stock_history" (
  "id" SERIAL,
  "product_id" INTEGER DEFAULT NULL,
  "change_type" varchar(50) DEFAULT NULL,
  "quantity_change" INTEGER DEFAULT NULL,
  "previous_stock" INTEGER DEFAULT NULL,
  "new_stock" INTEGER DEFAULT NULL,
  "notes" text,
  "reference_id" varchar(255) DEFAULT NULL,
  "reference_type" varchar(50) DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  CONSTRAINT "product_stock_history_ibfk_1" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "products" (
  "id" SERIAL,
  "name" varchar(255) NOT NULL,
  "slug" varchar(255) DEFAULT NULL,
  "description" text,
  "price" decimal(15,2) DEFAULT '0.00',
  "original_price" decimal(15,2) DEFAULT NULL,
  "discount" decimal(5,2) DEFAULT NULL,
  "images" TEXT,
  "category_id" INTEGER DEFAULT NULL,
  "brand_id" INTEGER DEFAULT NULL,
  "supplier_id" INTEGER DEFAULT NULL,
  "stock" INTEGER DEFAULT '0',
  "in_stock" tinyINTEGER DEFAULT '1',
  "warranty" varchar(255) DEFAULT NULL,
  "is_featured" tinyINTEGER DEFAULT '0',
  "is_new_arrival" tinyINTEGER DEFAULT '0',
  "is_best_deal" tinyINTEGER DEFAULT '0',
  "specs" TEXT,
  "visibility" varchar(50) DEFAULT 'both',
  "buying_price" decimal(15,2) DEFAULT NULL,
  "low_stock_threshold" INTEGER DEFAULT '10',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "public_qty" INTEGER DEFAULT '1',
  "medium_wholesale_price" decimal(10,2) DEFAULT NULL,
  "medium_wholesale_qty" INTEGER DEFAULT NULL,
  "wholesale_price" decimal(10,2) DEFAULT NULL,
  "wholesale_qty" INTEGER DEFAULT NULL,
  "distributor_price" decimal(10,2) DEFAULT NULL,
  "distributor_qty" INTEGER DEFAULT NULL,
  "location" varchar(255) DEFAULT '',
  "buying_date" date DEFAULT NULL,
  "deleted_at" timestamp NULL DEFAULT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "products_ibfk_1" FOREIGN KEY ("category_id") REFERENCES "categories" ("id") ON DELETE SET NULL,
  CONSTRAINT "products_ibfk_2" FOREIGN KEY ("brand_id") REFERENCES "brands" ("id") ON DELETE SET NULL,
  CONSTRAINT "products_ibfk_3" FOREIGN KEY ("supplier_id") REFERENCES "suppliers" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "sale_items" (
  "id" SERIAL,
  "sale_id" INTEGER DEFAULT NULL,
  "product_id" INTEGER DEFAULT NULL,
  "name" varchar(255) NOT NULL,
  "quantity" INTEGER NOT NULL,
  "price" decimal(15,2) NOT NULL,
  "cost" decimal(15,2) DEFAULT '0.00',
  "discount" decimal(15,2) DEFAULT '0.00',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  CONSTRAINT "sale_items_ibfk_1" FOREIGN KEY ("sale_id") REFERENCES "sales" ("id") ON DELETE CASCADE,
  CONSTRAINT "sale_items_ibfk_2" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "sales" (
  "id" SERIAL,
  "invoice_number" varchar(100) NOT NULL,
  "customer_id" INTEGER DEFAULT NULL,
  "subtotal" decimal(15,2) DEFAULT '0.00',
  "discount" decimal(15,2) DEFAULT '0.00',
  "tax" decimal(15,2) DEFAULT '0.00',
  "card_fee" decimal(15,2) DEFAULT '0.00',
  "total_amount" decimal(15,2) DEFAULT '0.00',
  "cash_amount" decimal(10,2) DEFAULT '0.00',
  "card_amount" decimal(10,2) DEFAULT '0.00',
  "paid_amount" decimal(15,2) DEFAULT '0.00',
  "due_amount" decimal(15,2) DEFAULT '0.00',
  "change_amount" decimal(15,2) DEFAULT '0.00',
  "payment_method" varchar(50) DEFAULT NULL,
  "status" varchar(20) DEFAULT 'completed',
  "due_date" date DEFAULT NULL,
  "profit" decimal(15,2) DEFAULT '0.00',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cashier_id" INTEGER DEFAULT NULL,
  "shift_id" INTEGER DEFAULT NULL,
  "card_commission" decimal(12,2) DEFAULT '0.00',
  "cancel_reason" text,
  "cancelled_by" INTEGER DEFAULT NULL,
  "cancelled_at" timestamp NULL DEFAULT NULL,
  "points_earned" decimal(15,2) DEFAULT '0.00',
  PRIMARY KEY ("id"),
  UNIQUE("invoice_number"),
  CONSTRAINT "fk_sales_cashier" FOREIGN KEY ("cashier_id") REFERENCES "users" ("id") ON DELETE SET NULL,
  CONSTRAINT "sales_ibfk_1" FOREIGN KEY ("customer_id") REFERENCES "customers" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "service_requests" (
  "id" SERIAL,
  "job_no" varchar(50) DEFAULT NULL,
  "product_id" INTEGER DEFAULT NULL,
  "barcode" varchar(100) DEFAULT NULL,
  "external_product_name" varchar(255) DEFAULT NULL,
  "customer_name" varchar(255) DEFAULT NULL,
  "customer_phone" varchar(50) DEFAULT NULL,
  "customer_email" varchar(255) DEFAULT NULL,
  "issue_description" text,
  "resolution_type" varchar(50) DEFAULT 'repair',
  "estimated_completion_date" date DEFAULT NULL,
  "status" varchar(50) DEFAULT 'pending',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id"),
  UNIQUE("job_no"),
  CONSTRAINT "service_requests_ibfk_1" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "shop_settings" (
  "id" SERIAL,
  "name" varchar(255) DEFAULT 'MobileHub',
  "phone" varchar(50) DEFAULT NULL,
  "email" varchar(255) DEFAULT NULL,
  "address" text,
  "admin_private_email" varchar(255) DEFAULT NULL,
  "business_logo_data_url" TEXT,
  "tax_rate" decimal(5,2) DEFAULT '0.00',
  "default_discount" decimal(5,2) DEFAULT '0.00',
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "birthday_email_subject" varchar(255) DEFAULT 'Happy Birthday!',
  "birthday_email_template" text,
  "birthday_email_enabled" tinyINTEGER DEFAULT '0',
  "smtp_host" varchar(255) DEFAULT NULL,
  "smtp_port" INTEGER DEFAULT NULL,
  "smtp_user" varchar(255) DEFAULT NULL,
  "smtp_pass" varchar(255) DEFAULT NULL,
  "smtp_encryption" varchar(50) DEFAULT NULL,
  "smtp_from_email" varchar(255) DEFAULT NULL,
  "smtp_from_name" varchar(255) DEFAULT NULL,
  "bill_special_text" text,
  "card_commission_rate" decimal(5,2) DEFAULT '0.00',
  "loyalty_point_percentage" decimal(5,2) DEFAULT '0.00',
  "birthday_email_image" TEXT,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "supplier_bill_items" (
  "id" SERIAL,
  "bill_id" INTEGER DEFAULT NULL,
  "product_id" INTEGER DEFAULT NULL,
  "quantity" INTEGER DEFAULT NULL,
  "unit_cost" decimal(15,2) DEFAULT NULL,
  "total_cost" decimal(15,2) DEFAULT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "supplier_bill_items_ibfk_1" FOREIGN KEY ("bill_id") REFERENCES "supplier_bills" ("id") ON DELETE CASCADE,
  CONSTRAINT "supplier_bill_items_ibfk_2" FOREIGN KEY ("product_id") REFERENCES "products" ("id") ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS "supplier_bills" (
  "id" SERIAL,
  "bill_number" varchar(50) DEFAULT NULL,
  "supplier_id" INTEGER DEFAULT NULL,
  "bill_date" date DEFAULT NULL,
  "total_amount" decimal(15,2) DEFAULT '0.00',
  "tax_amount" decimal(15,2) DEFAULT '0.00',
  "paid_amount" decimal(15,2) DEFAULT '0.00',
  "due_amount" decimal(15,2) DEFAULT '0.00',
  "status" varchar(20) DEFAULT 'pending',
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "due_date" date DEFAULT NULL,
  "due_payment_method" varchar(50) DEFAULT NULL,
  PRIMARY KEY ("id"),
  UNIQUE("bill_number"),
  CONSTRAINT "supplier_bills_ibfk_1" FOREIGN KEY ("supplier_id") REFERENCES "suppliers" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "suppliers" (
  "id" SERIAL,
  "name" varchar(255) NOT NULL,
  "phone" varchar(50) DEFAULT NULL,
  "email" varchar(255) DEFAULT NULL,
  "address" text,
  "business_logo_data_url" TEXT,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sync_log" (
  "id" BIGINTEGER NOT NULL,
  "direction" varchar(10) NOT NULL,
  "table_name" varchar(100) NOT NULL,
  "records_synced" INTEGER DEFAULT '0',
  "records_failed" INTEGER DEFAULT '0',
  "status" varchar(20) DEFAULT 'success',
  "error_message" text,
  "started_at" timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" timestamp NULL DEFAULT NULL,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "sync_queue" (
  "id" SERIAL,
  "table_name" varchar(100) NOT NULL,
  "operation" VARCHAR NOT NULL,
  "record_id" INTEGER DEFAULT NULL,
  "data" JSONB NOT NULL,
  "status" VARCHAR DEFAULT 'pending',
  "attempts" INTEGER DEFAULT '0',
  "error_message" text,
  "created_at" timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  "synced_at" timestamp NULL DEFAULT NULL,
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "tax_settlements" (
  "id" SERIAL,
  "amount" decimal(15,2) NOT NULL,
  "period_start" date NOT NULL,
  "period_end" date NOT NULL,
  "payment_date" date NOT NULL,
  "status" varchar(20) DEFAULT 'paid',
  "notes" text,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "payment_method" varchar(50) DEFAULT 'BANK_TRANSFER',
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "users" (
  "id" SERIAL,
  "name" varchar(255) DEFAULT NULL,
  "username" varchar(255) NOT NULL,
  "password" varchar(255) NOT NULL,
  "role" varchar(50) DEFAULT 'user',
  "phone" varchar(50) DEFAULT NULL,
  "email" varchar(255) DEFAULT NULL,
  "created_at" timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "birthday" date DEFAULT NULL,
  PRIMARY KEY ("id"),
  UNIQUE("username")
);

-- INSERTING USERS
INSERT INTO "users" ("id", "name", "username", "password", "role", "phone", "email", "birthday") VALUES
(1, NULL, 'admin', '$2a$10$RdJCZTW5Rx4a63QFnHUGGuSjGIaMlhzoltsLVP0V4WQ46X6.ZxgdW', 'admin', NULL, NULL, NULL),
(2, 'Test', 'testuser1', 'pass', 'cashier', NULL, NULL, NULL),
(3, 'k', 'k', '$2a$10$kx9Yha.wIiIVkowsjzRUXuNKEswkEo6JdVwpQHsXtkyLbNK38WYmK', 'cashier', NULL, NULL, NULL),
(4, 'Test', 'testuser99', '$2a$10$uRQLjNv3N25T/5cPVAQ4YuOQghK0nwhEFTooIPK/2baZXjkWfezRq', 'cashier', NULL, NULL, NULL),
(5, 'u', 'u', '$2a$10$TcCiaCZ/iWY4IopI1OV7lOtQQVnpeNkea3M2AhHsvbGS6kw1SFPLm', 'cashier', NULL, NULL, NULL),
(6, 't', 't', '$2a$10$WHu45R6GvimlQpOveR2hB.6UU2.5rN3aJsrADplFqvb8z/939VdAe', 'cashier', '22', NULL, NULL),
(7, 'mahesh', 'th', '$2a$10$71O.w.vAv2bHIk7siqwWwuTvIdVBDutGe0PTXrTGQs9aH4v6or0Ru', 'owner', NULL, NULL, NULL),
(8, 'hhggff', 'er', '$2a$10$VjS/noR0D1iv.C4MyaZWV.dfE1Hl2SWwVmDoSyk.3fieWWhXS6qXa', 'customer', NULL, NULL, NULL),
(9, 'o', 'o', '$2a$10$tyRFoePSD.rWVzkz5i0IWelvEsyAiL9nZyOSz6UyP5JjqLqmpgBGK', 'customer', NULL, NULL, NULL),
(10, 'q', 'q', '$2a$10$AbPlnXVQa4WYBs8lUXTwr.Sw/y7PC/P2BJ30vgPcHC3KP8FIGcS8m', 'customer', NULL, NULL, NULL),
(11, 'g', 'g', '$2y$10$LyhxXXELNspDZY9rKpZAtO/OZ.LN.IIro1BgcKYMX7.l3Q52ThGim', 'customer', NULL, NULL, NULL),
(12, 'uyuyuy', 'uy', '$2y$10$Ifp0CGXgaZBZdcSf8XjooenH7Ppw1LE2lrdqBlseNKAs0foyd5RUa', 'customer', NULL, NULL, NULL),
(13, 'fg', 'fg', '$2y$10$LcdXrhHSsC5QbRChGoi8UObdcV.PucYv4ITxO6bn4w66LPEXzYSP.', 'customer', NULL, NULL, NULL),
(14, 'b', 'b', '$2y$10$WCdTUgnrrecWImXLgL5Q4eMknuivKlzIXGGcYBVOQshZbxJam08fK', 'customer', NULL, NULL, NULL);
SELECT setval('users_id_seq', 14, true);

