import { useState, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'

/**
 * Hook untuk mengelola transaksi (dashboard financials, riwayat)
 */
export function useTransactions() {
  const [financials, setFinancials] = useState({
    income: 845000,
    ordersCount: 38,
  })

  const addTransaction = useCallback((cartItems, totals) => {
    setFinancials(prev => ({
      income: prev.income + totals.total,
      ordersCount: prev.ordersCount + cartItems.reduce((sum, item) => sum + item.qty, 0),
    }))
  }, [])

  const fetchTodayFinancials = useCallback(async () => {
    if (!isSupabaseConfigured) return

    try {
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const { data, error } = await supabase
        .from('transactions')
        .select('total_amount, quantity')
        .gte('sold_at', today.toISOString())

      if (error || !data) return

      const income = data.reduce((sum, t) => sum + t.total_amount, 0)
      const ordersCount = data.reduce((sum, t) => sum + t.quantity, 0)

      setFinancials({ income, ordersCount })
    } catch (err) {
      console.error('[useTransactions] Error:', err)
    }
  }, [])

  return { financials, addTransaction, fetchTodayFinancials }
}
