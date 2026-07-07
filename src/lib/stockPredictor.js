import { supabase, isSupabaseConfigured } from './supabase.js'

// ================================================
// SMART FEATURE: Stock Runway Predictor
// Implementasi dari rpl_backend_improvement.md
// Algoritma: Moving Average 7 hari
// ================================================

/**
 * Memprediksi berapa hari stok akan bertahan.
 * Menggunakan data konsumsi dari Supabase stock_logs atau localStorage.
 * @param {Object} inventory - {ingredient_name: current_stock}
 * @returns {Object} prediksi per bahan baku
 */
export async function predictStockRunway(inventory) {
  let logs = []

  if (isSupabaseConfigured) {
    try {
      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

      const { data, error } = await supabase
        .from('stock_logs')
        .select('*')
        .gte('logged_at', sevenDaysAgo.toISOString())
        .order('logged_at', { ascending: true })

      if (!error && data) {
        logs = data
      }
    } catch (err) {
      console.error('[predictStockRunway] Supabase error:', err)
    }
  } else {
    // Fallback: localStorage
    logs = JSON.parse(localStorage.getItem('drinkpos_stock_logs') || '[]')
  }

  // Kelompokkan log per bahan dan per hari
  const consumptionByDayAndIngredient = {}
  logs.forEach(log => {
    const day = (log.logged_at || log.timestamp || '').slice(0, 10) // 'YYYY-MM-DD'
    const ingName = log.ingredient_name || log.ingredient
    if (!ingName) return

    if (!consumptionByDayAndIngredient[ingName]) {
      consumptionByDayAndIngredient[ingName] = {}
    }
    const dayMap = consumptionByDayAndIngredient[ingName]
    dayMap[day] = (dayMap[day] || 0) + (log.consumed || 0)
  })

  const predictions = {}

  for (const ingredient in inventory) {
    const dailyData = consumptionByDayAndIngredient[ingredient]

    if (!dailyData || Object.keys(dailyData).length === 0) {
      predictions[ingredient] = {
        daysLeft: null,
        avgPerDay: null,
        status: 'NO_DATA',
        label: 'Data belum cukup'
      }
      continue
    }

    // Hitung rata-rata konsumsi harian (dari 7 hari terakhir)
    const days = Object.values(dailyData)
    const recent = days.slice(-7)
    const avgPerDay = recent.reduce((a, b) => a + b, 0) / recent.length

    const currentStock = inventory[ingredient]
    const daysLeft = avgPerDay > 0 ? Math.floor(currentStock / avgPerDay) : Infinity

    // Klasifikasi risiko
    let status, label
    if (daysLeft === Infinity || daysLeft > 14) {
      status = 'SAFE'
      label = daysLeft === Infinity ? 'Aman (no usage data)' : `Aman ~${daysLeft} hari`
    } else if (daysLeft > 7) {
      status = 'WARN'
      label = `Perlu restock ~${daysLeft} hari`
    } else if (daysLeft > 3) {
      status = 'ALERT'
      label = `⚠️ Segera restock! ${daysLeft} hari`
    } else {
      status = 'DANGER'
      label = `🚨 KRITIS! Sisa ${daysLeft} hari`
    }

    predictions[ingredient] = {
      daysLeft,
      avgPerDay: avgPerDay.toFixed(1),
      status,
      label
    }
  }

  return predictions
}
