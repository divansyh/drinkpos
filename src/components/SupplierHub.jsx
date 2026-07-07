import React, { useState } from 'react'
import { MessageSquare, PackagePlus } from 'lucide-react'

const suppliers = [
  {
    id: 1,
    name: 'Penyuplai Cokelat Parepare',
    material: 'Bubuk Cokelat',
    phone: '+62 812-3456-7890',
    waPhone: '6281234567890',
    ingredient: 'bubuk_cokelat',
  },
  {
    id: 2,
    name: 'Distributor Susu Segar Sulsel',
    material: 'Susu Full Cream',
    phone: '+62 834-5678-9012',
    waPhone: '6283456789012',
    ingredient: 'susu',
  },
  {
    id: 3,
    name: 'Grosir Sembako Habibie',
    material: 'Gula Cair',
    phone: '+62 823-4567-8901',
    waPhone: '6282345678901',
    ingredient: 'gula_cair',
  },
  {
    id: 4,
    name: 'Toraja Coffee Hub',
    material: 'Biji Kopi Toraja',
    phone: '+62 845-6789-0123',
    waPhone: '6284567890123',
    ingredient: 'kopi',
  },
]

export default function SupplierHub({ onRestock, limits }) {
  const [restockingId, setRestockingId] = useState(null)

  const handleWhatsApp = (supplier) => {
    const message = `Halo ${supplier.name}, kami ingin memesan ${supplier.material.toLowerCase()} untuk restok.`
    const url = `https://wa.me/${supplier.waPhone}?text=${encodeURIComponent(message)}`
    window.open(url, '_blank')
  }

  const handleManualRestock = async (supplier) => {
    setRestockingId(supplier.id)
    const max = limits ? (limits[supplier.ingredient] || 1000) : 1000
    await onRestock(supplier.ingredient, max)
    
    // Tampilkan efek tombol sesaat
    setTimeout(() => {
      setRestockingId(null)
      alert(`Stok ${supplier.material} berhasil diisi penuh ke ${max}!`)
    }, 500)
  }

  return (
    <section id="sec-supplier" className="content-section active">
      <div className="glass-card">
        <div className="card-header">
          <h3>Hub Pemasok Bahan Baku Terintegrasi</h3>
          <p>Hubungi supplier langsung menggunakan link WhatsApp yang terenkripsi pesan pesanan Anda.</p>
        </div>
        <div className="card-body">
          <div className="table-container">
            <table className="premium-table">
              <thead>
                <tr>
                  <th>Nama Pemasok</th>
                  <th>Bahan Baku</th>
                  <th>Kontak WhatsApp</th>
                  <th>Hubungi Sekali Klik</th>
                  <th>Simulasi (Demo)</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map(supplier => (
                  <tr key={supplier.id}>
                    <td><strong>{supplier.name}</strong></td>
                    <td>{supplier.material}</td>
                    <td>{supplier.phone}</td>
                    <td>
                      <button
                        className="wa-btn"
                        onClick={() => handleWhatsApp(supplier)}
                        id={`btn-wa-${supplier.ingredient}`}
                      >
                        <MessageSquare size={14} />
                        Hubungi WA
                      </button>
                    </td>
                    <td>
                      <button
                        className="tbl-action-btn"
                        onClick={() => handleManualRestock(supplier)}
                        disabled={restockingId === supplier.id}
                        style={{ background: 'rgba(99,102,241,0.1)', borderColor: 'rgba(99,102,241,0.3)', color: '#818CF8' }}
                      >
                        <PackagePlus size={14} />
                        {restockingId === supplier.id ? 'Mengisi...' : 'Restok Penuh'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
