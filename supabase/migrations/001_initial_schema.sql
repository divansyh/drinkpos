-- ============================================================
-- DrinkPOS Database Schema — Supabase (PostgreSQL)
-- Jalankan SQL ini di Supabase Dashboard > SQL Editor
-- ============================================================

-- 1. INGREDIENTS (Bahan Baku)
CREATE TABLE IF NOT EXISTS ingredients (
    id                  SERIAL PRIMARY KEY,
    name                VARCHAR(100) NOT NULL UNIQUE,
    display_name        VARCHAR(100) NOT NULL,
    unit                VARCHAR(10)  NOT NULL,
    current_stock       NUMERIC(10, 2) NOT NULL DEFAULT 0,
    max_capacity        NUMERIC(10, 2) NOT NULL,
    low_stock_threshold NUMERIC(10, 2) NOT NULL,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- 2. PRODUCTS (Produk Minuman)
CREATE TABLE IF NOT EXISTS products (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    price       INTEGER NOT NULL,
    category    VARCHAR(50) DEFAULT 'Semua',
    is_active   BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 3. RECIPES (Resep — relasi Produk ↔ Bahan)
CREATE TABLE IF NOT EXISTS recipes (
    id              SERIAL PRIMARY KEY,
    product_id      INTEGER REFERENCES products(id) ON DELETE CASCADE,
    ingredient_id   INTEGER REFERENCES ingredients(id) ON DELETE CASCADE,
    quantity_used   NUMERIC(8, 2) NOT NULL,
    UNIQUE (product_id, ingredient_id)
);

-- 4. TRANSACTIONS (Riwayat Transaksi)
CREATE TABLE IF NOT EXISTS transactions (
    id              SERIAL PRIMARY KEY,
    receipt_code    VARCHAR(20) NOT NULL,
    product_id      INTEGER REFERENCES products(id),
    product_name    VARCHAR(100) NOT NULL,
    quantity        INTEGER NOT NULL,
    unit_price      INTEGER NOT NULL,
    subtotal        INTEGER NOT NULL,
    tax_amount      INTEGER NOT NULL,
    total_amount    INTEGER NOT NULL,
    sold_at         TIMESTAMPTZ DEFAULT NOW()
);

-- 5. STOCK ALERTS (Log Notifikasi Stok)
CREATE TABLE IF NOT EXISTS stock_alerts (
    id              SERIAL PRIMARY KEY,
    ingredient_id   INTEGER REFERENCES ingredients(id),
    ingredient_name VARCHAR(100),
    stock_at_alert  NUMERIC(10, 2),
    threshold       NUMERIC(10, 2),
    alert_type      VARCHAR(20) DEFAULT 'LOW_STOCK',
    is_resolved     BOOLEAN DEFAULT FALSE,
    triggered_at    TIMESTAMPTZ DEFAULT NOW(),
    resolved_at     TIMESTAMPTZ
);

-- 6. STOCK CONSUMPTION LOGS (Audit trail untuk Stock Runway Predictor)
CREATE TABLE IF NOT EXISTS stock_logs (
    id              SERIAL PRIMARY KEY,
    ingredient_name VARCHAR(100) NOT NULL,
    consumed        NUMERIC(10, 2) NOT NULL,
    stock_before    NUMERIC(10, 2) NOT NULL,
    stock_after     NUMERIC(10, 2) NOT NULL,
    logged_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SEED DATA
-- ============================================================

-- Insert Ingredients
INSERT INTO ingredients (name, display_name, unit, current_stock, max_capacity, low_stock_threshold)
VALUES
    ('bubuk_cokelat', 'Bubuk Cokelat', 'gr',  250.0, 1000.0, 300.0),
    ('susu',          'Susu Segar',    'ml', 1820.0, 2000.0, 1000.0),
    ('gula_cair',     'Gula Cair',     'ml', 1250.0, 1500.0,  500.0),
    ('kopi',          'Kopi Bubuk',    'gr',  800.0, 1000.0,  200.0)
ON CONFLICT (name) DO NOTHING;

-- Insert Products
INSERT INTO products (name, price, category) VALUES
    ('Es Cokelat Premium', 18000, 'Cokelat'),
    ('Es Kopi Susu',       22000, 'Kopi')
ON CONFLICT (name) DO NOTHING;

-- Insert Recipes for Es Cokelat Premium
INSERT INTO recipes (product_id, ingredient_id, quantity_used)
SELECT p.id, i.id, q.qty
FROM products p
CROSS JOIN (VALUES
    ('bubuk_cokelat', 30),
    ('susu',         150),
    ('gula_cair',     20)
) AS q(iname, qty)
JOIN ingredients i ON i.name = q.iname
WHERE p.name = 'Es Cokelat Premium'
ON CONFLICT (product_id, ingredient_id) DO NOTHING;

-- Insert Recipes for Es Kopi Susu
INSERT INTO recipes (product_id, ingredient_id, quantity_used)
SELECT p.id, i.id, q.qty
FROM products p
CROSS JOIN (VALUES
    ('kopi',     15),
    ('susu',    120),
    ('gula_cair', 25)
) AS q(iname, qty)
JOIN ingredients i ON i.name = q.iname
WHERE p.name = 'Es Kopi Susu'
ON CONFLICT (product_id, ingredient_id) DO NOTHING;

-- ============================================================
-- ROW LEVEL SECURITY (RLS) — Allow anonymous access for demo
-- ============================================================

ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_logs ENABLE ROW LEVEL SECURITY;

-- Allow all operations for anon role (untuk demo/RPL)
CREATE POLICY "Allow anon read ingredients" ON ingredients FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon update ingredients" ON ingredients FOR UPDATE TO anon USING (true);
CREATE POLICY "Allow anon read products" ON products FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon read recipes" ON recipes FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon insert transactions" ON transactions FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anon read transactions" ON transactions FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon insert alerts" ON stock_alerts FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anon read alerts" ON stock_alerts FOR SELECT TO anon USING (true);
CREATE POLICY "Allow anon insert logs" ON stock_logs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Allow anon read logs" ON stock_logs FOR SELECT TO anon USING (true);

-- ============================================================
-- USEFUL MONITORING QUERY
-- ============================================================

-- Cek stok di bawah threshold:
-- SELECT
--     name, display_name, unit, current_stock, low_stock_threshold,
--     ROUND((current_stock / max_capacity) * 100, 1) AS stock_percentage,
--     CASE
--         WHEN current_stock = 0 THEN 'HABIS'
--         WHEN current_stock < low_stock_threshold THEN 'KRITIS'
--         ELSE 'AMAN'
--     END AS status
-- FROM ingredients
-- ORDER BY stock_percentage ASC;
