import React from 'react'
import { X } from 'lucide-react'

export default function CheckoutModal({ isOpen, total, onClose, onConfirm }) {
  if (!isOpen) return null

  const qrData = `DrinkPOS_ID_${Math.floor(Math.random() * 9000 + 1000)}_Amt_${total}`
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrData)}`

  return (
    <div className="modal-backdrop active" id="checkout-modal">
      <div className="modal-card glass-card">
        <div className="modal-header">
          <h3>QRIS Pembayaran Dinamis</h3>
          <button className="close-modal-btn" onClick={onClose} id="btn-close-checkout">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body text-center flex-col center-all">
          <p className="mb-4 text-gray-300">Pindai kode QRIS di bawah ini untuk menyelesaikan transaksi.</p>
          <div className="qris-box mb-4">
            <img id="qris-img" src={qrUrl} alt="QRIS Code" />
            <div className="qris-logo">QRIS</div>
          </div>
          <h2 className="text-2xl font-bold mb-4" id="modal-total-text">
            Total: Rp {total.toLocaleString('id-ID')}
          </h2>
          <div className="modal-actions">
            <button className="modal-btn secondary" onClick={onClose} id="btn-cancel-checkout">
              Batal
            </button>
            <button className="modal-btn primary" onClick={onConfirm} id="btn-confirm-payment">
              ✅ Konfirmasi Sukses
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
