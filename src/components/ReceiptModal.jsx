import React from 'react'
import { CheckCircle, Printer } from 'lucide-react'

export default function ReceiptModal({ isOpen, receiptData, onClose }) {
  if (!isOpen || !receiptData) return null

  const { receiptId, items, tax, total } = receiptData

  return (
    <div className="modal-backdrop active" id="receipt-modal">
      <div className="modal-card receipt-card">
        <div className="receipt-header">
          <CheckCircle size={48} className="text-green-500 huge-icon" />
          <h3>Transaksi Sukses!</h3>
          <p>Nota Transaksi #<span id="receipt-id">{receiptId}</span></p>
        </div>

        <div className="receipt-body">
          <div className="receipt-row font-bold">
            <span>Menu</span>
            <span>Total</span>
          </div>
          <hr className="receipt-divider" />

          <div id="receipt-items-list">
            {items.map((item, idx) => (
              <div key={idx} className="receipt-row mt-1">
                <span>{item.name} (x{item.qty})</span>
                <span>Rp {(item.price * item.qty).toLocaleString('id-ID')}</span>
              </div>
            ))}
          </div>

          <hr className="receipt-divider" />
          <div className="receipt-row">
            <span>PPN (11%)</span>
            <span id="receipt-tax">Rp {tax.toLocaleString('id-ID')}</span>
          </div>
          <div className="receipt-row grand-total mt-2">
            <span>Total</span>
            <span id="receipt-total">Rp {total.toLocaleString('id-ID')}</span>
          </div>
        </div>

        <div className="receipt-footer mt-6">
          <button className="modal-btn primary full-width" onClick={onClose} id="btn-close-receipt">
            <Printer size={16} /> Selesai &amp; Cetak Struk
          </button>
        </div>
      </div>
    </div>
  )
}
