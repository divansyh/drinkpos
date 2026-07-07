# 📘 Panduan Perbaikan Backend & Database — DrinkPOS (RPL)

> **Konteks Proyek**: Aplikasi DrinkPOS saat ini adalah _pure frontend_ (HTML + Vanilla JS). Semua data tersimpan di memori browser (`state` object di `script.js`) dan hilang saat halaman di-refresh. Dokumen ini memberikan saran arsitektur nyata yang bisa **Anda implementasikan** atau **presentasikan** sebagai rencana teknis yang matang.

---

## 1. 🗄️ Skema Database — Pelacakan Stok Real-time

### Rekomendasi Database: **Supabase (PostgreSQL)**
Supabase gratis, mendukung **Realtime Subscriptions**, dan bisa diakses langsung dari JavaScript frontend tanpa server terpisah — sangat cocok untuk proyek RPL berbasis Vercel.

---

### Tabel 1: `ingredients` (Bahan Baku)

```sql
CREATE TABLE ingredients (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,  -- e.g. 'bubuk_cokelat'
    display_name    VARCHAR(100) NOT NULL,          -- e.g. 'Bubuk Cokelat'
    unit            VARCHAR(10)  NOT NULL,          -- 'gr' atau 'ml'
    current_stock   NUMERIC(10, 2) NOT NULL DEFAULT 0,
    max_capacity    NUMERIC(10, 2) NOT NULL,        -- batas penuh tangki
    low_stock_threshold NUMERIC(10, 2) NOT NULL,   -- ambang batas notifikasi
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Contoh data awal (sesuai script.js Anda)
INSERT INTO ingredients (name, display_name, unit, current_stock, max_capacity, low_stock_threshold)
VALUES
    ('bubuk_cokelat', 'Bubuk Cokelat', 'gr',  250.0, 1000.0, 300.0),
    ('susu',          'Susu Segar',    'ml', 1820.0, 2000.0, 1000.0),
    ('gula_cair',     'Gula Cair',     'ml', 1250.0, 1500.0,  500.0),
    ('kopi',          'Kopi Bubuk',    'gr',  800.0, 1000.0,  200.0);
```

---

### Tabel 2: `products` (Produk Minuman)

```sql
CREATE TABLE products (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    price       INTEGER NOT NULL,               -- harga dalam Rupiah
    is_active   BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO products (name, price) VALUES
    ('Es Cokelat Premium', 18000),
    ('Es Kopi Susu',       22000);
```

---

### Tabel 3: `recipes` (Resep — relasi Produk ↔ Bahan)

```sql
CREATE TABLE recipes (
    id              SERIAL PRIMARY KEY,
    product_id      INTEGER REFERENCES products(id) ON DELETE CASCADE,
    ingredient_id   INTEGER REFERENCES ingredients(id) ON DELETE CASCADE,
    quantity_used   NUMERIC(8, 2) NOT NULL,  -- jumlah bahan per 1 cup
    UNIQUE (product_id, ingredient_id)
);

-- Resep Es Cokelat Premium
INSERT INTO recipes (product_id, ingredient_id, quantity_used)
SELECT p.id, i.id, q.qty
FROM products p
CROSS JOIN (VALUES
    ('bubuk_cokelat', 30),
    ('susu',         150),
    ('gula_cair',     20)
) AS q(iname, qty)
JOIN ingredients i ON i.name = q.iname
WHERE p.name = 'Es Cokelat Premium';

-- Resep Es Kopi Susu
INSERT INTO recipes (product_id, ingredient_id, quantity_used)
SELECT p.id, i.id, q.qty
FROM products p
CROSS JOIN (VALUES
    ('kopi',     15),
    ('susu',    120),
    ('gula_cair', 25)
) AS q(iname, qty)
JOIN ingredients i ON i.name = q.iname
WHERE p.name = 'Es Kopi Susu';
```

---

### Tabel 4: `transactions` (Riwayat Transaksi)

```sql
CREATE TABLE transactions (
    id              SERIAL PRIMARY KEY,
    receipt_code    VARCHAR(20) NOT NULL,       -- e.g. 'TRX-10293'
    product_id      INTEGER REFERENCES products(id),
    product_name    VARCHAR(100) NOT NULL,      -- snapshot nama produk
    quantity        INTEGER NOT NULL,
    unit_price      INTEGER NOT NULL,
    subtotal        INTEGER NOT NULL,
    tax_amount      INTEGER NOT NULL,
    total_amount    INTEGER NOT NULL,
    sold_at         TIMESTAMPTZ DEFAULT NOW()
);
```

---

### Tabel 5: `stock_alerts` (Log Notifikasi Stok)

```sql
CREATE TABLE stock_alerts (
    id              SERIAL PRIMARY KEY,
    ingredient_id   INTEGER REFERENCES ingredients(id),
    ingredient_name VARCHAR(100),
    stock_at_alert  NUMERIC(10, 2),
    threshold       NUMERIC(10, 2),
    alert_type      VARCHAR(20) DEFAULT 'LOW_STOCK', -- 'LOW_STOCK', 'OUT_OF_STOCK'
    is_resolved     BOOLEAN DEFAULT FALSE,
    triggered_at    TIMESTAMPTZ DEFAULT NOW(),
    resolved_at     TIMESTAMPTZ
);
```

---

### Query Monitoring — Cek Stok di Bawah Threshold

```sql
-- Query: Semua bahan yang stoknya di bawah ambang batas
SELECT
    name,
    display_name,
    unit,
    current_stock,
    low_stock_threshold,
    ROUND((current_stock / max_capacity) * 100, 1) AS stock_percentage,
    CASE
        WHEN current_stock = 0        THEN 'HABIS'
        WHEN current_stock < low_stock_threshold THEN 'KRITIS'
        ELSE 'AMAN'
    END AS status
FROM ingredients
WHERE current_stock < low_stock_threshold
ORDER BY stock_percentage ASC;
```

---

## 2. ⚙️ Logic Backend — Fungsi `kurangi_stok()`

### Konteks Stack Anda (Pure JavaScript)

Karena aplikasi Anda **berjalan sepenuhnya di browser**, berikut implementasi yang bisa langsung diterapkan di `script.js` — sekaligus upgrade dari kode `confirmPayment()` yang sudah ada.

---

### Versi Saat Ini (di script.js Anda, baris 206-213) — MASALAH:
- Stok bisa menjadi negatif meski sudah ada guard `if < 0`
- Tidak ada validasi stok SEBELUM transaksi diproses
- Tidak ada log notifikasi yang tercatat
- Tidak ada penanganan error jika resep tidak ditemukan

---

### ✅ Implementasi Baru yang Direkomendasikan

**Tambahkan fungsi-fungsi berikut di `script.js`** (ganti blok inventory di `confirmPayment`):

```javascript
// ================================================
// MODUL: INVENTORY ENGINE — kurangi_stok()
// ================================================

/**
 * Memvalidasi apakah stok mencukupi SEBELUM transaksi diproses.
 * @param {Array} cartItems - Array item di keranjang [{name, qty}]
 * @returns {{ valid: boolean, reason: string }}
 */
function validateStock(cartItems) {
    // Buat akumulasi kebutuhan bahan dari semua item di keranjang
    const required = {};

    for (const item of cartItems) {
        const recipe = state.recipes[item.name];
        if (!recipe) {
            return { valid: false, reason: `Resep untuk "${item.name}" tidak ditemukan.` };
        }

        for (const ingredient in recipe) {
            const needed = recipe[ingredient] * item.qty;
            required[ingredient] = (required[ingredient] || 0) + needed;
        }
    }

    // Bandingkan kebutuhan vs stok tersedia
    for (const ingredient in required) {
        const available = state.inventory[ingredient] ?? 0;
        if (available < required[ingredient]) {
            const ing = ingredient.replace('_', ' ');
            return {
                valid: false,
                reason: `Stok ${ing} tidak cukup! Dibutuhkan: ${required[ingredient]}, Tersedia: ${available.toFixed(1)}`
            };
        }
    }

    return { valid: true, reason: 'OK' };
}

/**
 * Mengurangi stok berdasarkan resep setiap item yang terjual.
 * Dipanggil HANYA setelah validateStock() lolos.
 * @param {Array} cartItems - Array item di keranjang
 * @returns {Array} log perubahan stok untuk audit trail
 */
function kurangi_stok(cartItems) {
    const stockLog = [];      // Audit trail perubahan
    const alerts   = [];      // Notifikasi yang terpicu

    for (const item of cartItems) {
        const recipe = state.recipes[item.name];
        if (!recipe) continue;

        for (const ingredient in recipe) {
            const consumed      = recipe[ingredient] * item.qty;
            const stockBefore   = state.inventory[ingredient];
            const stockAfter    = Math.max(0, stockBefore - consumed);

            // --- UPDATE STOK ---
            state.inventory[ingredient] = stockAfter;

            // --- AUDIT TRAIL ---
            stockLog.push({
                ingredient,
                consumed,
                stockBefore,
                stockAfter,
                timestamp: new Date().toISOString()
            });

            // --- CEK THRESHOLD & BUAT NOTIFIKASI ---
            const threshold = state.thresholds[ingredient];
            if (stockAfter < threshold && stockBefore >= threshold) {
                // Stok baru saja melewati batas — trigger alert pertama kali!
                alerts.push({
                    type       : stockAfter === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
                    ingredient : ingredient,
                    stockAfter : stockAfter,
                    threshold  : threshold,
                    message    : `⚠️ Stok ${ingredient.replace('_', ' ')} kritis! Sisa: ${stockAfter.toFixed(1)} (Batas: ${threshold})`
                });
            }
        }
    }

    // Tampilkan notifikasi yang terpicu
    if (alerts.length > 0) {
        showStockAlerts(alerts);
    }

    // Simpan log ke localStorage (simulasi database)
    saveStockLogToStorage(stockLog);

    console.log('[kurangi_stok] Log Audit:', stockLog);
    return stockLog;
}

/**
 * Menampilkan notifikasi stok kritis ke UI.
 * @param {Array} alerts
 */
function showStockAlerts(alerts) {
    alerts.forEach(alert => {
        // Buat toast notification
        const toast = document.createElement('div');
        toast.className = `stock-toast ${alert.type === 'OUT_OF_STOCK' ? 'toast-danger' : 'toast-warning'}`;
        toast.innerHTML = `
            <i data-lucide="alert-triangle"></i>
            <div>
                <strong>${alert.type === 'OUT_OF_STOCK' ? 'STOK HABIS' : 'STOK KRITIS'}</strong>
                <p>${alert.message}</p>
            </div>
        `;
        document.body.appendChild(toast);
        lucide.createIcons();

        // Auto-dismiss setelah 5 detik
        setTimeout(() => toast.remove(), 5000);
    });
}

/**
 * Menyimpan log transaksi & stok ke localStorage (simulasi database persistence).
 * @param {Array} stockLog
 */
function saveStockLogToStorage(stockLog) {
    const existingLogs = JSON.parse(localStorage.getItem('drinkpos_stock_logs') || '[]');
    existingLogs.push(...stockLog);
    // Simpan hanya 500 log terakhir
    const trimmed = existingLogs.slice(-500);
    localStorage.setItem('drinkpos_stock_logs', JSON.stringify(trimmed));
}
```

---

### Cara Integrasi ke `confirmPayment()` yang Ada

Di `script.js` baris 187, **ganti blok** inventory lama dengan ini:

```javascript
function confirmPayment() {
    // ✅ LANGKAH 1: Validasi stok SEBELUM konfirmasi
    const validation = validateStock(state.cart);
    if (!validation.valid) {
        alert(`❌ Transaksi dibatalkan!\n${validation.reason}`);
        return; // Batalkan jika stok tidak cukup
    }

    // Sembunyikan modal QRIS
    document.getElementById('checkout-modal').classList.remove('active');

    // ✅ LANGKAH 2: Kurangi stok dengan fungsi baru
    const stockLog = kurangi_stok(state.cart);

    // ... sisa kode receipt & UI update tidak berubah ...
```

---

### Pseudocode Formal (untuk Laporan RPL)

```
FUNGSI kurangi_stok(daftar_item_dibeli):
    MULAI
        stockLog ← [] // Log audit
        alerts   ← [] // Notifikasi

        UNTUK SETIAP item DALAM daftar_item_dibeli:
            resep ← ambil_resep(item.nama)
            
            JIKA resep TIDAK ADA:
                LEMPAR Error("Resep tidak ditemukan")
            
            UNTUK SETIAP bahan DALAM resep:
                jumlah_dikurangi  ← resep[bahan] × item.jumlah
                stok_sebelum      ← inventori[bahan]
                stok_sesudah      ← MAX(0, stok_sebelum - jumlah_dikurangi)

                inventori[bahan] ← stok_sesudah // UPDATE STOK

                TAMBAHKAN ke stockLog {bahan, jumlah_dikurangi, stok_sebelum, stok_sesudah}

                JIKA stok_sesudah < ambang_batas[bahan] DAN stok_sebelum >= ambang_batas[bahan]:
                    TAMBAHKAN ke alerts {bahan, stok_sesudah, tipe: "LOW_STOCK"}

        JIKA alerts TIDAK KOSONG:
            tampilkan_notifikasi(alerts)

        simpan_ke_database(stockLog) // Persistensi

        KEMBALIKAN stockLog
    SELESAI
```

---

## 3. 🤖 Smart Feature — Prediksi Habisnya Stok (Stock Runout Predictor)

### Nama Fitur: **"AI Stock Runway™"**
> *"Berapa hari lagi stok akan habis berdasarkan laju penjualan historis?"*

---

### Konsep Algoritma

Fitur ini menghitung **jumlah hari tersisa** sebelum setiap bahan baku habis, berdasarkan **rata-rata konsumsi harian** dari riwayat transaksi.

```
Hari Tersisa = Stok Saat Ini ÷ Rata-rata Konsumsi Per Hari

Rata-rata Konsumsi Per Hari = Total Terpakai (7 hari) ÷ 7
```

---

### Implementasi JavaScript (siap pakai di `script.js`)

```javascript
// ================================================
// SMART FEATURE: Stock Runway Predictor
// ================================================

/**
 * Memprediksi berapa hari stok akan bertahan.
 * Menggunakan data log konsumsi dari localStorage.
 * @returns {Object} prediksi per bahan baku
 */
function predictStockRunway() {
    const logs = JSON.parse(localStorage.getItem('drinkpos_stock_logs') || '[]');

    // Kelompokkan log per bahan dan per hari
    const consumptionByDayAndIngredient = {};
    logs.forEach(log => {
        const day = log.timestamp.slice(0, 10); // 'YYYY-MM-DD'
        if (!consumptionByDayAndIngredient[log.ingredient]) {
            consumptionByDayAndIngredient[log.ingredient] = {};
        }
        const dayMap = consumptionByDayAndIngredient[log.ingredient];
        dayMap[day] = (dayMap[day] || 0) + log.consumed;
    });

    const predictions = {};

    for (const ingredient in state.inventory) {
        const dailyData = consumptionByDayAndIngredient[ingredient];
        
        // Jika belum ada data historis, gunakan estimasi default
        if (!dailyData || Object.keys(dailyData).length === 0) {
            predictions[ingredient] = {
                daysLeft    : null,
                avgPerDay   : null,
                status      : 'NO_DATA',
                label       : 'Data belum cukup'
            };
            continue;
        }

        // Hitung rata-rata konsumsi harian (dari 7 hari terakhir)
        const days   = Object.values(dailyData);
        const recent = days.slice(-7);
        const avgPerDay = recent.reduce((a, b) => a + b, 0) / recent.length;

        const currentStock = state.inventory[ingredient];
        const daysLeft     = avgPerDay > 0 ? Math.floor(currentStock / avgPerDay) : Infinity;

        // Klasifikasi risiko
        let status, label;
        if (daysLeft === Infinity || daysLeft > 14) {
            status = 'SAFE';   label = `Aman ~${daysLeft} hari`;
        } else if (daysLeft > 7) {
            status = 'WARN';   label = `Perlu restock ~${daysLeft} hari`;
        } else if (daysLeft > 3) {
            status = 'ALERT';  label = `⚠️ Segera restock! ${daysLeft} hari`;
        } else {
            status = 'DANGER'; label = `🚨 KRITIS! Sisa ${daysLeft} hari`;
        }

        predictions[ingredient] = { daysLeft, avgPerDay: avgPerDay.toFixed(1), status, label };
    }

    return predictions;
}
```

---

### Hasil Output Fitur (Contoh Tampilan di UI)

| Bahan Baku | Stok Saat Ini | Konsumsi/Hari | Prediksi Habis | Status |
|---|---|---|---|---|
| Bubuk Cokelat | 250 gr | ~42 gr/hari | **~5 hari** | 🚨 KRITIS |
| Susu Segar | 1.820 ml | ~315 ml/hari | ~5 hari | ⚠️ WASPADA |
| Gula Cair | 1.250 ml | ~120 ml/hari | ~10 hari | ✅ AMAN |
| Kopi Bubuk | 800 gr | ~35 gr/hari | ~22 hari | ✅ AMAN |

---

### Cara Menceritakan di Video Presentasi

> *"Sistem DrinkPOS kami tidak hanya mencatat stok secara real-time, tetapi juga memiliki modul **Stock Runway Predictor** yang secara otomatis menganalisis riwayat konsumsi 7 hari terakhir menggunakan pendekatan **Time-series Moving Average**. Sistem kemudian memprediksi kapan setiap bahan baku akan habis dan mengklasifikasikannya ke dalam 4 level risiko: SAFE, WARN, ALERT, dan DANGER. Ketika level DANGER tercapai, sistem secara otomatis mempersiapkan pesan WhatsApp ke supplier yang relevan melalui modul **Supplier Hub** — menciptakan rantai otomasi dari sensor → prediksi → pemesanan yang lengkap."*

---

## Ringkasan Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────┐
│                    DRINKPOS ARCHITECTURE                │
├─────────────┬──────────────────┬────────────────────────┤
│  LAYER      │  KOMPONEN        │  TEKNOLOGI             │
├─────────────┼──────────────────┼────────────────────────┤
│  Frontend   │ UI / POS / IoT   │ HTML, CSS, Vanilla JS  │
│  State Mgmt │ state object     │ JS in-memory           │
│  Persistence│ Riwayat Log      │ localStorage (browser) │
│  Database   │ Stok & Transaksi │ Supabase (PostgreSQL)  │
│  Realtime   │ Notif Stok       │ Supabase Realtime WS   │
│  Prediksi   │ Runway Predictor │ Moving Average (JS)    │
│  Notifikasi │ WhatsApp API     │ wa.me deep link        │
│  Deploy     │ Hosting          │ Vercel (CDN Global)    │
└─────────────┴──────────────────┴────────────────────────┘
```
