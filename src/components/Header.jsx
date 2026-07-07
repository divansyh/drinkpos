import React from 'react'
import { Bell, Wifi } from 'lucide-react'

const pageTitles = {
  dashboard: { title: 'Dasbor Utama', subtitle: 'Ringkasan performa bisnis dan status sistem terintegrasi Anda.' },
  pos: { title: 'Point of Sale (POS) Kasir', subtitle: 'Layanan pesanan penjualan minuman dan kalkulasi pembayaran kasir.' },
  iot: { title: 'Monitoring Sensor IoT', subtitle: 'Data pemantauan berat timbangan load-cell dan suhu penyimpanan real-time.' },
  ai: { title: 'Prediksi Kebutuhan AI', subtitle: 'Estimasi penjualan proaktif 7 hari ke depan oleh Stock Runway Predictor.' },
  supplier: { title: 'Supplier Hub', subtitle: 'Kontak terintegrasi pemesanan bahan baku otomatis via WhatsApp.' },
}

export default function Header({ activeSection, alertCount, isOffline }) {
  const { title, subtitle } = pageTitles[activeSection] || pageTitles.dashboard

  return (
    <header className="top-header">
      <div className="header-title">
        <h1 id="page-title">{title}</h1>
        <p id="page-subtitle">{subtitle}</p>
      </div>
      <div className="header-actions">
        <div className={`connection-status ${isOffline ? 'offline' : 'connected'}`}>
          <span className="status-dot"></span>
          <span className="status-text">
            {isOffline ? 'Mode Offline (localStorage)' : 'Supabase Online'}
          </span>
        </div>
        <div className="alert-bell" id="btn-notifications">
          <Bell size={20} />
          {alertCount > 0 && (
            <span className="bell-badge" id="bell-badge">{alertCount}</span>
          )}
        </div>
      </div>
    </header>
  )
}
