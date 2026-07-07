import React from 'react'
import { CupSoda, Coffee, Plus } from 'lucide-react'
import CartPanel from './CartPanel.jsx'

const productIcons = {
  'Es Cokelat Premium': { Icon: CupSoda, className: 'img-cokelat' },
  'Es Kopi Susu': { Icon: Coffee, className: 'img-kopi' },
}

export default function POSKasir({ products, cart, subtotal, tax, total, onAddToCart, onUpdateQty, onClear, onCheckout }) {
  return (
    <section id="sec-pos" className="content-section active">
      <div className="pos-layout">
        {/* Products Grid */}
        <div className="pos-products">
          <div className="category-tabs">
            <button className="cat-btn active" id="cat-semua">Semua Menu</button>
            <button className="cat-btn" id="cat-kopi">Kopi</button>
            <button className="cat-btn" id="cat-cokelat">Cokelat</button>
          </div>

          <div className="products-grid">
            {products.filter(p => p.is_active).map(product => {
              const { Icon, className } = productIcons[product.name] || { Icon: CupSoda, className: 'img-cokelat' }
              const recipeText = Object.entries(product.recipe || {})
                .map(([ing, qty]) => {
                  const unit = ing === 'bubuk_cokelat' || ing === 'kopi' ? 'g' : 'ml'
                  const label = ing === 'bubuk_cokelat' ? 'Cokelat' :
                    ing === 'susu' ? 'Susu' :
                    ing === 'gula_cair' ? 'Gula' :
                    ing === 'kopi' ? 'Kopi' : ing
                  return `${label} ${qty}${unit}`
                })
                .join(', ')

              return (
                <div
                  key={product.id}
                  className="product-card"
                  onClick={() => onAddToCart(product)}
                  id={`product-${product.id}`}
                >
                  <div className={`prod-img ${className}`}>
                    <Icon size={32} />
                  </div>
                  <div className="prod-info">
                    <h3>{product.name}</h3>
                    <p className="prod-recipe">Resep: {recipeText}</p>
                    <div className="prod-footer">
                      <span className="prod-price">
                        Rp {product.price.toLocaleString('id-ID')}
                      </span>
                      <button
                        className="add-btn"
                        onClick={(e) => { e.stopPropagation(); onAddToCart(product) }}
                        id={`btn-add-${product.id}`}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Cart Panel */}
        <CartPanel
          cart={cart}
          subtotal={subtotal}
          tax={tax}
          total={total}
          onUpdateQty={onUpdateQty}
          onClear={onClear}
          onCheckout={onCheckout}
        />
      </div>
    </section>
  )
}
