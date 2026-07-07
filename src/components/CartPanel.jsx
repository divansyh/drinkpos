import React from 'react'
import { ShoppingCart, Plus, Trash2, Wallet } from 'lucide-react'

export default function CartPanel({ cart, subtotal, tax, total, onUpdateQty, onClear, onCheckout }) {
  return (
    <div className="pos-cart glass-card">
      <div className="cart-header">
        <h3>Keranjang Transaksi</h3>
        <button className="clear-cart-btn" onClick={onClear} id="btn-clear-cart">
          <Trash2 size={14} /> Bersihkan
        </button>
      </div>

      <div className="cart-items" id="cart-list">
        {cart.length === 0 ? (
          <div className="empty-cart-msg">
            <ShoppingCart size={48} className="huge-icon" />
            <p>Keranjang masih kosong</p>
          </div>
        ) : (
          cart.map(item => (
            <div key={item.name} className="cart-item">
              <div className="cart-item-info">
                <h4>{item.name}</h4>
                <p>Rp {item.price.toLocaleString('id-ID')}</p>
              </div>
              <div className="cart-qty-ctrl">
                <button
                  className="qty-btn"
                  onClick={() => onUpdateQty(item.name, -1)}
                  id={`btn-qty-minus-${item.name.replace(/\s/g, '-')}`}
                >
                  −
                </button>
                <span className="qty-val">{item.qty}</span>
                <button
                  className="qty-btn"
                  onClick={() => onUpdateQty(item.name, 1)}
                  id={`btn-qty-plus-${item.name.replace(/\s/g, '-')}`}
                >
                  +
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="cart-totals">
        <div className="total-row">
          <span>Subtotal</span>
          <span id="cart-subtotal">Rp {subtotal.toLocaleString('id-ID')}</span>
        </div>
        <div className="total-row">
          <span>PPN (11%)</span>
          <span id="cart-tax">Rp {tax.toLocaleString('id-ID')}</span>
        </div>
        <hr className="divider" />
        <div className="total-row grand-total">
          <span>Total Belanja</span>
          <span id="cart-total">Rp {total.toLocaleString('id-ID')}</span>
        </div>
        <button
          className="pay-btn"
          onClick={onCheckout}
          id="btn-checkout"
          disabled={cart.length === 0}
        >
          <Wallet size={16} /> Proses Pembayaran
        </button>
      </div>
    </div>
  )
}
