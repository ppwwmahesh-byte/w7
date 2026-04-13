-- Database Schema for MobileHub
-- Run this script to initialize the database

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  username VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'user',
  phone VARCHAR(50),
  email VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) UNIQUE NOT NULL,
  description TEXT,
  image_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS brands (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) UNIQUE NOT NULL,
  logo_url TEXT,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suppliers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  email VARCHAR(255),
  address TEXT,
  business_logo_data_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255), -- Managed manually or auto
  description TEXT,
  price NUMERIC(15, 2) DEFAULT 0,
  original_price NUMERIC(15, 2),
  discount NUMERIC(5, 2),
  images TEXT[], -- Array of image URLs/Base64
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  brand_id INTEGER REFERENCES brands(id) ON DELETE SET NULL,
  supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
  stock INTEGER DEFAULT 0,
  in_stock BOOLEAN DEFAULT TRUE,
  warranty VARCHAR(255),
  is_featured BOOLEAN DEFAULT FALSE,
  is_new_arrival BOOLEAN DEFAULT FALSE,
  is_best_deal BOOLEAN DEFAULT FALSE,
  specs JSONB DEFAULT '{}',
  visibility VARCHAR(50) DEFAULT 'both', -- 'pos', 'website', 'both'
  buying_price NUMERIC(15, 2),
  location VARCHAR(255) DEFAULT '',
  low_stock_threshold INTEGER DEFAULT 10,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS barcodes (
  id SERIAL PRIMARY KEY,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  code VARCHAR(255) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_stock_history (
  id SERIAL PRIMARY KEY,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  change_type VARCHAR(50), -- 'ADJUSTMENT', 'PURCHASE', 'SALE', 'RETURN'
  quantity_change INTEGER,
  previous_stock INTEGER,
  new_stock INTEGER,
  notes TEXT,
  reference_id VARCHAR(255),
  reference_type VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS supplier_bills (
  id SERIAL PRIMARY KEY,
  bill_number VARCHAR(50) UNIQUE,
  supplier_id INTEGER REFERENCES suppliers(id) ON DELETE CASCADE,
  bill_date DATE,
  total_amount NUMERIC(15, 2) DEFAULT 0,
  paid_amount NUMERIC(15, 2) DEFAULT 0,
  due_amount NUMERIC(15, 2) DEFAULT 0,
  status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'partial', 'paid', 'overdue'
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS supplier_bill_items (
  id SERIAL PRIMARY KEY,
  bill_id INTEGER REFERENCES supplier_bills(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  quantity INTEGER,
  unit_cost NUMERIC(15, 2),
  total_cost NUMERIC(15, 2)
);

CREATE TABLE IF NOT EXISTS bill_payments (
  id SERIAL PRIMARY KEY,
  bill_id INTEGER REFERENCES supplier_bills(id) ON DELETE CASCADE,
  payment_method VARCHAR(50),
  amount NUMERIC(15, 2),
  payment_date DATE,
  cheque_number VARCHAR(100),
  cheque_date DATE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster search
CREATE INDEX idx_products_search ON products (name);
CREATE INDEX idx_products_brand ON products (brand_id);

CREATE TABLE IF NOT EXISTS shop_settings (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) DEFAULT 'MobileHub',
  phone VARCHAR(50),
  email VARCHAR(255),
  address TEXT,
  admin_private_email VARCHAR(255),
  business_logo_data_url TEXT,
  tax_rate NUMERIC(5, 2) DEFAULT 0,
  default_discount NUMERIC(5, 2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cash_flows (
  id SERIAL PRIMARY KEY,
  type VARCHAR(10) NOT NULL, -- 'IN' or 'OUT'
  amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  description TEXT,
  performed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  description TEXT NOT NULL,
  amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  category VARCHAR(100),
  is_paid BOOLEAN DEFAULT TRUE,
  payment_method VARCHAR(50), -- 'CASH', 'CHEQUE', 'CARD' (nullable if unpaid)
  due_date DATE, -- Nullable if paid immediately
  reference_no VARCHAR(100),
  status VARCHAR(20) DEFAULT 'paid', -- 'pending', 'paid', 'overdue'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
