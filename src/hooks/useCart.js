import { useState, useCallback } from 'react'

/**
 * Hook untuk mengelola keranjang belanja POS
 */
export function useCart() {
  const [cart, setCart] = useState([])

  const addToCart = useCallback((product) => {
    setCart(prev => {
      const existing = prev.find(item => item.name === product.name)
      if (existing) {
        return prev.map(item =>
          item.name === product.name
            ? { ...item, qty: item.qty + 1 }
            : item
        )
      }
      return [...prev, {
        name: product.name,
        price: product.price,
        recipe: product.recipe || {},
        qty: 1
      }]
    })
  }, [])

  const updateQty = useCallback((name, delta) => {
    setCart(prev => {
      const updated = prev.map(item =>
        item.name === name ? { ...item, qty: item.qty + delta } : item
      )
      return updated.filter(item => item.qty > 0)
    })
  }, [])

  const removeFromCart = useCallback((name) => {
    setCart(prev => prev.filter(item => item.name !== name))
  }, [])

  const clearCart = useCallback(() => {
    setCart([])
  }, [])

  // Kalkulasi totals
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
  const tax = Math.round(subtotal * 0.11)
  const total = subtotal + tax
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0)

  return {
    cart,
    subtotal,
    tax,
    total,
    totalQty,
    addToCart,
    updateQty,
    removeFromCart,
    clearCart
  }
}
