import React, { useEffect, useRef } from 'react'
import { DollarSign, ShoppingBag, Thermometer, AlertTriangle, ArrowUpRight } from 'lucide-react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  Title, Tooltip, Legend, Filler
} from 'chart.js'
import { Line } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const weeklyData = {
  labels: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'],
  datasets: [
    {
      label: 'Es Cokelat Premium (Cup)',
      data: [22, 24, 25, 28, 38, 55, 60],
      borderColor: '#6366F1',
      backgroundColor: 'rgba(99,102,241,0.15)',
      fill: true,
      tension: 0.4,
      borderWidth: 3,
      pointBackgroundColor: '#6366F1',
      pointRadius: 4,
    },
    {
      label: 'Es Kopi Susu (Cup)',
      data: [18, 20, 21, 22, 31, 48, 52],
      borderColor: '#10B981',
      backgroundColor: 'rgba(16,185,129,0.15)',
      fill: true,
      tension: 0.4,
      borderWidth: 3,
      pointBackgroundColor: '#10B981',
      pointRadius: 4,
    },
  ],
}

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: { color: '#9CA3AF', font: { family: 'Plus Jakarta Sans', size: 11 } }
    },
    tooltip: {
      backgroundColor: 'rgba(15,23,42,0.95)',
      titleColor: '#F1F5F9',
      bodyColor: '#94A3B8',
      borderColor: 'rgba(99,102,241,0.3)',
      borderWidth: 1,
    }
  },
  scales: {
    x: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#9CA3AF' } },
    y: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#9CA3AF' } },
  },
}

export default function Dashboard({ financials, ingredients, thresholds, coolerTemp }) {
  // Detect low stock alerts
  const lowStockItems = ingredients.filter(ing =>
    ing.current_stock < (thresholds[ing.name] || 0)
  )
  const alarmsCount = lowStockItems.length + (coolerTemp > 8.0 ? 1 : 0)

  const alertText = alarmsCount === 0
    ? 'Sistem Normal'
    : `${alarmsCount} Alarm Aktif`

  const alertDetail = alarmsCount === 0
    ? 'Kapasitas & Suhu optimal.'
    : lowStockItems.map(i => `${i.display_name} menipis!`).join(' • ')

  return (
    <section id="sec-dashboard" className="content-section active">
      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon income">
            <DollarSign size={22} />
          </div>
          <div className="stat-info">
            <p className="stat-label">Pendapatan Hari Ini</p>
            <h3 className="stat-value" id="dash-income">
              Rp {financials.income.toLocaleString('id-ID')}
            </h3>
            <span className="stat-trend positive">
              <ArrowUpRight size={12} /> +12.5% dari kemarin
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon orders">
            <ShoppingBag size={22} />
          </div>
          <div className="stat-info">
            <p className="stat-label">Transaksi Terproses</p>
            <h3 className="stat-value" id="dash-orders">
              {financials.ordersCount} cup
            </h3>
            <span className="stat-trend positive">
              <ArrowUpRight size={12} /> +8.2%
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon temperature">
            <Thermometer size={22} />
          </div>
          <div className="stat-info">
            <p className="stat-label">Suhu Kulkas Susu</p>
            <h3 className="stat-value" id="dash-temp">
              {coolerTemp.toFixed(1)} °C
            </h3>
            <span className={`stat-trend ${coolerTemp > 8 ? 'negative' : 'neutral'}`}>
              {coolerTemp > 8 ? `⚠️ Melebihi 8°C!` : 'Stabil (Batas < 8°C)'}
            </span>
          </div>
        </div>

        <div className="stat-card" id="alert-card">
          <div className={`stat-icon stock-alert ${alarmsCount > 0 ? 'danger' : 'warn'}`}>
            <AlertTriangle size={22} />
          </div>
          <div className="stat-info">
            <p className="stat-label">Notifikasi Sistem</p>
            <h3 className="stat-value" id="dash-alert">{alertText}</h3>
            <span className={`stat-trend ${alarmsCount > 0 ? 'negative' : 'neutral'}`} id="dash-alert-detail">
              {alertDetail}
            </span>
          </div>
        </div>
      </div>

      {/* Charts and Mini Inventory */}
      <div className="grid-2-1">
        <div className="glass-card chart-container">
          <div className="card-header">
            <h3>Grafik Penjualan Mingguan</h3>
            <p>Transaksi Es Cokelat vs Es Kopi Susu</p>
          </div>
          <div className="card-body" style={{ height: '280px' }}>
            <Line data={weeklyData} options={chartOptions} />
          </div>
        </div>

        <div className="glass-card list-container">
          <div className="card-header">
            <h3>Bahan Baku Terpakai (IoT)</h3>
            <p>Volume tangki timbangan aktual</p>
          </div>
          <div className="card-body">
            <div className="mini-inventory-list">
              {ingredients.filter(i => i.name !== 'kopi').map(ing => {
                const isCritical = ing.current_stock < (thresholds[ing.name] || 0)
                return (
                  <div key={ing.id} className="mini-inv-item">
                    <div className="inv-name-sec">
                      <span className={`indicator ${isCritical ? 'red' : 'green'}`}></span>
                      <div>
                        <h4>{ing.display_name}</h4>
                        <p>Batas aman: {ing.low_stock_threshold} {ing.unit}</p>
                      </div>
                    </div>
                    <span className={`inv-weight ${isCritical ? 'text-red' : ''}`}>
                      {ing.current_stock.toFixed(1)} {ing.unit}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
