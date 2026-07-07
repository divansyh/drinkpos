import React, { useEffect, useState } from 'react'
import { Sparkles, RefreshCw } from 'lucide-react'
import { predictStockRunway } from '../lib/stockPredictor.js'

const forecastData = [
  { day: 'Rabu', cokelat: 26, kopi: 21 },
  { day: 'Kamis', cokelat: 28, kopi: 22 },
  { day: 'Jumat', cokelat: 38, kopi: 31 },
  { day: 'Sabtu', cokelat: 55, kopi: 48, isWeekend: true },
  { day: 'Minggu', cokelat: 60, kopi: 52, isWeekend: true },
  { day: 'Senin', cokelat: 22, kopi: 19 },
  { day: 'Selasa', cokelat: 25, kopi: 20 },
]

// 7-day prediction needs: (avg daily) * 7
const PREDICTION_7D = {
  bubuk_cokelat: { needed: 540.0, label: '540.0 gr', unit: 'gr', safe: 300.0 },
  susu: { needed: 2700.0, label: '2,700.0 ml', unit: 'ml', safe: 1000.0 },
  gula_cair: { needed: 420.0, label: '420.0 ml', unit: 'ml', safe: 500.0 },
  kopi: { needed: 210.0, label: '210.0 gr', unit: 'gr', safe: 200.0 },
}

const statusColors = {
  SAFE: 'green',
  WARN: 'yellow',
  ALERT: 'orange',
  DANGER: 'red',
  NO_DATA: 'gray',
}

export default function PrediksiAI({ ingredients, inventory, thresholds }) {
  const [predictions, setPredictions] = useState({})
  const [loading, setLoading] = useState(false)

  const runPrediction = async () => {
    setLoading(true)
    try {
      const result = await predictStockRunway(inventory)
      setPredictions(result)
    } catch (err) {
      console.error('[PrediksiAI] Error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (Object.keys(inventory).length > 0) {
      runPrediction()
    }
  }, [])

  const tableIngredients = [
    { key: 'bubuk_cokelat', label: 'Bubuk Cokelat' },
    { key: 'susu', label: 'Susu Full Cream' },
    { key: 'gula_cair', label: 'Gula Cair' },
    { key: 'kopi', label: 'Kopi Bubuk' },
  ]

  // Ingredients that need restocking
  const criticalItems = tableIngredients.filter(({ key }) => {
    const pred = PREDICTION_7D[key]
    return pred && (inventory[key] || 0) < pred.needed
  })

  const handleOrderSupplier = (ingredient, deficit) => {
    const contacts = {
      bubuk_cokelat: { name: 'Penyuplai Cokelat Parepare', phone: '6281234567890', unit: 'gram' },
      susu: { name: 'Distributor Susu Segar Sulsel', phone: '6283456789012', unit: 'ml' },
      gula_cair: { name: 'Grosir Sembako Habibie', phone: '6282345678901', unit: 'ml' },
      kopi: { name: 'Toraja Coffee Hub', phone: '6284567890123', unit: 'gr' },
    }
    const supplier = contacts[ingredient]
    if (!supplier) return
    const message = `Halo ${supplier.name}, kami dari kedai DrinkPOS. Ingin memesan bahan baku ${ingredient.replace(/_/g, ' ')} sebanyak ${deficit.toFixed(0)} ${supplier.unit} untuk restok proaktif.`
    window.open(`https://wa.me/${supplier.phone}?text=${encodeURIComponent(message)}`, '_blank')
  }

  return (
    <section id="sec-ai" className="content-section active">
      {/* AI Banner */}
      <div className="glass-card mb-6">
        <div className="card-header">
          <h3>Rekomendasi Restok Proaktif (Stock Runway Predictor)</h3>
          <p>AI memproyeksikan penjualan 7 hari mendatang dan menghitung kebutuhan bahan dari data sensor IoT.</p>
        </div>
        <div className="card-body">
          {criticalItems.length > 0 && (
            <div className="ai-alert-banner">
              <div className="ai-icon">
                <Sparkles size={24} />
              </div>
              <div className="ai-banner-text">
                <h4>Rekomendasi AI Terkini</h4>
                <p>
                  Sistem merekomendasikan pembelian segera untuk{' '}
                  <strong>{criticalItems.map(i => i.label).join(', ')}</strong>{' '}
                  karena estimasi penjualan akhir pekan melonjak dan stok IoT tidak mencukupi.
                </p>
              </div>
            </div>
          )}

          {/* Stock Runway Table */}
          <div className="section-header-row mt-6">
            <h4 style={{ color: '#94A3B8', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              📊 Stock Runway Predictor — Moving Average 7 Hari
            </h4>
            <button className="tbl-refresh-btn" onClick={runPrediction} disabled={loading}>
              <RefreshCw size={14} className={loading ? 'spinning' : ''} />
              {loading ? 'Menghitung...' : 'Refresh'}
            </button>
          </div>

          <div className="table-container mt-3">
            <table className="premium-table">
              <thead>
                <tr>
                  <th>Bahan Baku</th>
                  <th>Stok IoT Saat Ini</th>
                  <th>Prediksi Kebutuhan (7 Hari)</th>
                  <th>Batas Aman</th>
                  <th>Status Tindakan</th>
                  <th>Saran Pembelian</th>
                  <th>Prediksi Runway</th>
                  <th>Tindakan Restok</th>
                </tr>
              </thead>
              <tbody>
                {tableIngredients.map(({ key, label }) => {
                  const ing = ingredients.find(i => i.name === key)
                  const pred7d = PREDICTION_7D[key]
                  const currentStock = inventory[key] || 0
                  const deficit = Math.max(0, pred7d.needed - currentStock)
                  const needsRestock = currentStock < pred7d.needed
                  const runway = predictions[key]

                  return (
                    <tr key={key}>
                      <td><strong>{label}</strong></td>
                      <td
                        id={`ai-stock-${key}`}
                        className={currentStock < (thresholds[key] || 0) ? 'text-red' : ''}
                      >
                        {currentStock.toLocaleString('id-ID', { minimumFractionDigits: 1 })} {pred7d.unit}
                      </td>
                      <td>{pred7d.label}</td>
                      <td>{pred7d.safe.toLocaleString('id-ID')} {pred7d.unit}</td>
                      <td>
                        <span className={`status-badge ${needsRestock ? 'red' : 'green'}`}>
                          {needsRestock ? 'RESTOK!' : 'AMAN'}
                        </span>
                      </td>
                      <td>
                        <strong id={`ai-buy-${key}`}>
                          {deficit > 0 ? `${deficit.toFixed(1)} ${pred7d.unit}` : `0.0 ${pred7d.unit}`}
                        </strong>
                      </td>
                      <td>
                        {runway ? (
                          <span className={`runway-badge ${statusColors[runway.status] || 'gray'}`}>
                            {runway.label}
                          </span>
                        ) : (
                          <span className="runway-badge gray">—</span>
                        )}
                      </td>
                      <td>
                        {needsRestock ? (
                          <button
                            className="tbl-action-btn"
                            onClick={() => handleOrderSupplier(key, deficit)}
                            id={`btn-order-${key}`}
                          >
                            Pesan via WA
                          </button>
                        ) : (
                          <span className="text-gray-400">Tidak Perlu</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 7-Day Forecast Cards */}
      <div className="card-header">
        <h3>Prediksi Penjualan Produk 7 Hari Ke Depan (Cup)</h3>
      </div>
      <div className="forecast-cards-grid mt-4">
        {forecastData.map(({ day, cokelat, kopi, isWeekend }) => (
          <div key={day} className={`f-card ${isWeekend ? 'weekend' : ''}`}>
            <h5>{day}</h5>
            <div className="f-data">
              <span>Cokelat: <strong>{cokelat}</strong></span>
              <span>Kopi: <strong>{kopi}</strong></span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
