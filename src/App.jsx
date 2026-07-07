import React, { useState, useCallback } from 'react'
import Sidebar from './components/Sidebar.jsx'
import Header from './components/Header.jsx'
import Dashboard from './components/Dashboard.jsx'
import POSKasir from './components/POSKasir.jsx'
import SensorIoT from './components/SensorIoT.jsx'
import PrediksiAI from './components/PrediksiAI.jsx'
import SupplierHub from './components/SupplierHub.jsx'
import CheckoutModal from './components/CheckoutModal.jsx'
import ReceiptModal from './components/ReceiptModal.jsx'
import StockToast from './components/StockToast.jsx'
import { useInventory } from './hooks/useInventory.js'
import { useCart } from './hooks/useCart.js'
import { useTransactions } from './hooks/useTransactions.js'
import { validateStock, kurangi_stok, saveTransaction } from './lib/inventoryEngine.js'

export default function App() {
  // Navigation state
  const [activeSection, setActiveSection] = useState('dashboard')

  // Cooler state (IoT simulation)
  const [coolerTemp, setCoolerTemp] = useState(4.2)
  const [coolerHumidity] = useState(62.5)

  // Modal states
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [receiptData, setReceiptData] = useState(null)

  // Stock alerts state
  const [stockAlerts, setStockAlerts] = useState([])

  // Hooks
  const {
    ingredients, products, inventory, thresholds, limits,
    loading, isOffline, updateInventoryAfterSale, simulateIngredientStock, handleRestock
  } = useInventory()

  const {
    cart, subtotal, tax, total, totalQty,
    addToCart, updateQty, clearCart
  } = useCart()

  const { financials, addTransaction } = useTransactions()

  // Derived alert count
  const lowStockCount = ingredients.filter(i => i.current_stock < (thresholds[i.name] || 0)).length
  const alertCount = lowStockCount + (coolerTemp > 8.0 ? 1 : 0)

  // ── HANDLERS ──────────────────────────────────────────

  const handleNavigate = (section) => {
    setActiveSection(section)
  }

  const handleCheckout = () => {
    if (cart.length === 0) {
      alert('Pilih menu minuman terlebih dahulu.')
      return
    }
    setCheckoutOpen(true)
  }

  const handleConfirmPayment = async () => {
    // LANGKAH 1: Validasi stok SEBELUM konfirmasi (dari rpl_backend_improvement.md)
    const validation = validateStock(cart, inventory)
    if (!validation.valid) {
      alert(`❌ Transaksi dibatalkan!\n${validation.reason}`)
      setCheckoutOpen(false)
      return
    }

    // Tutup modal checkout
    setCheckoutOpen(false)

    // LANGKAH 2: Kurangi stok dengan fungsi baru
    const { updatedInventory, alerts } = await kurangi_stok(
      cart,
      inventory,
      thresholds,
      (newAlerts) => setStockAlerts(newAlerts)
    )

    // Update inventory state
    updateInventoryAfterSale(updatedInventory)

    // LANGKAH 3: Simpan transaksi ke Supabase
    const receiptId = Math.floor(Math.random() * 9000) + 10000
    const receiptCode = `TRX-${receiptId}`
    await saveTransaction(cart, { subtotal, tax, total }, receiptCode, products)

    // LANGKAH 4: Update financials
    addTransaction(cart, { subtotal, tax, total })

    // LANGKAH 5: Tampilkan receipt
    setReceiptData({
      receiptId,
      items: [...cart],
      tax,
      total
    })

    // Clear cart
    clearCart()
  }

  const handleCloseReceipt = () => {
    setReceiptData(null)
  }

  const handleSimulateStock = (ingName, value) => {
    simulateIngredientStock(ingName, value)
  }

  const handleSimulateTemp = (value) => {
    setCoolerTemp(value)
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p>Memuat DrinkPOS...</p>
      </div>
    )
  }

  return (
    <div className="app-container">
      <Sidebar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        alertCount={alertCount}
        isOffline={isOffline}
      />

      <main className="main-content">
        <Header
          activeSection={activeSection}
          alertCount={alertCount}
          isOffline={isOffline}
        />

        {/* Sections — only active section visible */}
        {activeSection === 'dashboard' && (
          <Dashboard
            financials={financials}
            ingredients={ingredients}
            thresholds={thresholds}
            coolerTemp={coolerTemp}
          />
        )}

        {activeSection === 'pos' && (
          <POSKasir
            products={products}
            cart={cart}
            subtotal={subtotal}
            tax={tax}
            total={total}
            onAddToCart={addToCart}
            onUpdateQty={updateQty}
            onClear={clearCart}
            onCheckout={handleCheckout}
          />
        )}

        {activeSection === 'iot' && (
          <SensorIoT
            ingredients={ingredients}
            limits={limits}
            thresholds={thresholds}
            coolerTemp={coolerTemp}
            coolerHumidity={coolerHumidity}
            onSimulateStock={handleSimulateStock}
            onSimulateTemp={handleSimulateTemp}
          />
        )}

        {activeSection === 'ai' && (
          <PrediksiAI
            ingredients={ingredients}
            inventory={inventory}
            thresholds={thresholds}
          />
        )}

        {activeSection === 'supplier' && <SupplierHub onRestock={handleRestock} limits={limits} />}
      </main>

      {/* Modals */}
      <CheckoutModal
        isOpen={checkoutOpen}
        total={total}
        onClose={() => setCheckoutOpen(false)}
        onConfirm={handleConfirmPayment}
      />

      <ReceiptModal
        isOpen={!!receiptData}
        receiptData={receiptData}
        onClose={handleCloseReceipt}
      />

      {/* Stock Alerts Toast */}
      <StockToast
        alerts={stockAlerts}
        onDismiss={() => setStockAlerts([])}
      />
    </div>
  )
}
