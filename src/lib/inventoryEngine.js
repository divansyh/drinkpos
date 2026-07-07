import { supabase, isSupabaseConfigured } from './supabase.js'

// ================================================
// MODUL: INVENTORY ENGINE
// Implementasi dari rpl_backend_improvement.md
// ================================================

/**
 * Memvalidasi apakah stok mencukupi SEBELUM transaksi diproses.
 * @param {Array} cartItems - [{name, qty, price, recipe: {ingredient_name: qty}}]
 * @param {Object} inventory - {ingredient_name: current_stock}
 * @returns {{ valid: boolean, reason: string }}
 */
export function validateStock(cartItems, inventory) {
  const required = {}

  for (const item of cartItems) {
    if (!item.recipe || Object.keys(item.recipe).length === 0) {
      return { valid: false, reason: `Resep untuk "${item.name}" tidak ditemukan.` }
    }

    for (const ingredient in item.recipe) {
      const needed = item.recipe[ingredient] * item.qty
      required[ingredient] = (required[ingredient] || 0) + needed
    }
  }

  for (const ingredient in required) {
    const available = inventory[ingredient] ?? 0
    if (available < required[ingredient]) {
      const ingLabel = ingredient.replace(/_/g, ' ')
      return {
        valid: false,
        reason: `Stok ${ingLabel} tidak cukup! Dibutuhkan: ${required[ingredient]}, Tersedia: ${available.toFixed(1)}`
      }
    }
  }

  return { valid: true, reason: 'OK' }
}

/**
 * Mengurangi stok berdasarkan resep setiap item yang terjual.
 * Dipanggil HANYA setelah validateStock() lolos.
 * @param {Array} cartItems - Array item di keranjang
 * @param {Object} inventory - current inventory state
 * @param {Object} thresholds - low stock thresholds
 * @param {Function} onAlerts - callback untuk menampilkan alert
 * @returns {{ updatedInventory: Object, stockLog: Array, alerts: Array }}
 */
export async function kurangi_stok(cartItems, inventory, thresholds, onAlerts) {
  const stockLog = []
  const alerts = []
  const updatedInventory = { ...inventory }

  for (const item of cartItems) {
    if (!item.recipe) continue

    for (const ingredient in item.recipe) {
      const consumed = item.recipe[ingredient] * item.qty
      const stockBefore = updatedInventory[ingredient] ?? 0
      const stockAfter = Math.max(0, stockBefore - consumed)

      // --- UPDATE STOK IN MEMORY ---
      updatedInventory[ingredient] = stockAfter

      // --- AUDIT TRAIL ---
      stockLog.push({
        ingredient_name: ingredient,
        consumed,
        stock_before: stockBefore,
        stock_after: stockAfter,
        logged_at: new Date().toISOString()
      })

      // --- CEK THRESHOLD & BUAT NOTIFIKASI ---
      const threshold = thresholds[ingredient] ?? 0
      if (stockAfter < threshold && stockBefore >= threshold) {
        alerts.push({
          type: stockAfter === 0 ? 'OUT_OF_STOCK' : 'LOW_STOCK',
          ingredient,
          stockAfter,
          threshold,
          message: `Stok ${ingredient.replace(/_/g, ' ')} kritis! Sisa: ${stockAfter.toFixed(1)} (Batas: ${threshold})`
        })
      }
    }
  }

  // --- PERSIST TO SUPABASE (if configured) ---
  if (isSupabaseConfigured) {
    try {
      // Update each ingredient stock in database
      for (const log of stockLog) {
        await supabase
          .from('ingredients')
          .update({
            current_stock: log.stock_after,
            updated_at: new Date().toISOString()
          })
          .eq('name', log.ingredient_name)

        // Save stock log for runway predictor
        await supabase.from('stock_logs').insert({
          ingredient_name: log.ingredient_name,
          consumed: log.consumed,
          stock_before: log.stock_before,
          stock_after: log.stock_after,
          logged_at: log.logged_at
        })
      }

      // Save alerts to stock_alerts table
      for (const alert of alerts) {
        await supabase.from('stock_alerts').insert({
          ingredient_name: alert.ingredient,
          stock_at_alert: alert.stockAfter,
          threshold: alert.threshold,
          alert_type: alert.type
        })
      }
    } catch (err) {
      console.error('[kurangi_stok] Supabase error:', err)
    }
  } else {
    // Fallback: localStorage (mode offline)
    const existingLogs = JSON.parse(localStorage.getItem('drinkpos_stock_logs') || '[]')
    existingLogs.push(...stockLog)
    localStorage.setItem('drinkpos_stock_logs', JSON.stringify(existingLogs.slice(-500)))
  }

  // --- TAMPILKAN NOTIFIKASI ---
  if (alerts.length > 0 && onAlerts) {
    onAlerts(alerts)
  }

  console.log('[kurangi_stok] Audit Log:', stockLog)
  return { updatedInventory, stockLog, alerts }
}

/**
 * Menyimpan transaksi ke database Supabase.
 * @param {Array} cartItems
 * @param {Object} totals - {subtotal, tax, total}
 * @param {string} receiptCode
 * @param {Array} products - daftar produk dari DB (untuk product_id)
 */
export async function saveTransaction(cartItems, totals, receiptCode, products) {
  if (!isSupabaseConfigured) {
    // Simpan ke localStorage sebagai fallback
    const existing = JSON.parse(localStorage.getItem('drinkpos_transactions') || '[]')
    const records = cartItems.map(item => ({
      receipt_code: receiptCode,
      product_name: item.name,
      quantity: item.qty,
      unit_price: item.price,
      subtotal: item.price * item.qty,
      tax_amount: Math.round(item.price * item.qty * 0.11),
      total_amount: Math.round(item.price * item.qty * 1.11),
      sold_at: new Date().toISOString()
    }))
    existing.push(...records)
    localStorage.setItem('drinkpos_transactions', JSON.stringify(existing.slice(-1000)))
    return { success: true, offline: true }
  }

  try {
    const records = cartItems.map(item => {
      const product = products.find(p => p.name === item.name)
      const itemSubtotal = item.price * item.qty
      const itemTax = Math.round(itemSubtotal * 0.11)
      return {
        receipt_code: receiptCode,
        product_id: product?.id || null,
        product_name: item.name,
        quantity: item.qty,
        unit_price: item.price,
        subtotal: itemSubtotal,
        tax_amount: itemTax,
        total_amount: itemSubtotal + itemTax,
        sold_at: new Date().toISOString()
      }
    })

    const { error } = await supabase.from('transactions').insert(records)
    if (error) throw error
    return { success: true }
  } catch (err) {
    console.error('[saveTransaction] Error:', err)
    return { success: false, error: err.message }
  }
}

/**
 * Mengisi ulang stok bahan baku (Restock) hingga ke batas maksimum (max_capacity).
 * @param {string} ingredientName
 * @param {number} maxCapacity
 */
export async function restockIngredient(ingredientName, maxCapacity) {
  if (isSupabaseConfigured) {
    try {
      await supabase
        .from('ingredients')
        .update({
          current_stock: maxCapacity,
          updated_at: new Date().toISOString()
        })
        .eq('name', ingredientName)
    } catch (err) {
      console.error('[restockIngredient] Supabase error:', err)
    }
  } else {
    // Mode offline
    const savedInventory = JSON.parse(localStorage.getItem('drinkpos_inventory') || '{}')
    savedInventory[ingredientName] = maxCapacity
    localStorage.setItem('drinkpos_inventory', JSON.stringify(savedInventory))
  }
}
