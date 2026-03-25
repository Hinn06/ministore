-- SQL Schema for StoreMasterApp
-- This script is robust: it creates tables if they don't exist, 
-- and adds new columns if the tables already exist.

-- 1. Products Table
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price NUMERIC NOT NULL,
  cost_price NUMERIC NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add cost_price to products if it doesn't exist (for existing users)
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='cost_price') THEN
    ALTER TABLE products ADD COLUMN cost_price NUMERIC NOT NULL DEFAULT 0;
  END IF;
END $$;

-- 2. Customers Table
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Orders Table
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES customers(id),
  customer_name TEXT NOT NULL,
  total_amount NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Order Items Table
CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  price NUMERIC NOT NULL,
  cost_price NUMERIC NOT NULL DEFAULT 0
);

-- Add cost_price to order_items if it doesn't exist (for existing users)
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='order_items' AND column_name='cost_price') THEN
    ALTER TABLE order_items ADD COLUMN cost_price NUMERIC NOT NULL DEFAULT 0;
  END IF;
END $$;

-- 5. Users Table (for auth and permissions)
CREATE TABLE IF NOT EXISTS app_users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password TEXT NOT NULL, -- In a real app, use Supabase Auth
  role TEXT NOT NULL DEFAULT 'staff',
  name TEXT NOT NULL,
  permissions JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add email and phone to app_users if they don't exist
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='app_users' AND column_name='email') THEN
    ALTER TABLE app_users ADD COLUMN email TEXT UNIQUE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='app_users' AND column_name='phone') THEN
    ALTER TABLE app_users ADD COLUMN phone TEXT UNIQUE;
  END IF;
END $$;

-- 6. Initial Data (using ON CONFLICT to avoid duplicate errors)
INSERT INTO app_users (id, username, email, phone, password, role, name, permissions)
VALUES 
('u1', 'admin', 'admin@store.com', '0999999999', 'admin', 'admin', 'Quản trị viên', '{"products": "manage", "customers": "manage", "orders": "manage", "employees": "manage", "reports": "view"}'),
('u2', 'staff', 'staff@store.com', '0888888888', 'staff', 'staff', 'Nhân viên', '{"products": "view", "customers": "view", "orders": "manage", "employees": "none", "reports": "none"}')
ON CONFLICT (id) DO NOTHING;

-- 7. Disable Row Level Security (RLS) for all tables
-- This allows the app to work with the anon key without complex policies.
ALTER TABLE products DISABLE ROW LEVEL SECURITY;
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE order_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE app_users DISABLE ROW LEVEL SECURITY;
