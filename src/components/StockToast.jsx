import React, { useEffect } from 'react'
import { AlertTriangle, X } from 'lucide-react'

/**
 * StockToast — menampilkan notifikasi stok kritis (auto-dismiss 5s)
 * Implementasi dari rpl_backend_improvement.md: showStockAlerts()
 */
export default function StockToast({ alerts, onDismiss }) {
  useEffect(() => {
    if (alerts.length === 0) return
    const timer = setTimeout(() => {
      onDismiss()
    }, 5000)
    return () => clearTimeout(timer)
  }, [alerts, onDismiss])

  if (alerts.length === 0) return null

  return (
    <div className="toast-container">
      {alerts.map((alert, idx) => (
        <div
          key={idx}
          className={`stock-toast ${alert.type === 'OUT_OF_STOCK' ? 'toast-danger' : 'toast-warning'}`}
        >
          <AlertTriangle size={20} />
          <div>
            <strong>{alert.type === 'OUT_OF_STOCK' ? 'STOK HABIS' : 'STOK KRITIS'}</strong>
            <p>{alert.message}</p>
          </div>
          <button className="toast-close" onClick={onDismiss}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
