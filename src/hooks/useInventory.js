import { useState, useEffect, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase.js'

// Mock data untuk mode offline
const MOCK_INGREDIENTS = [
  { id: 1, name: 'bubuk_cokelat', display_name: 'Bubuk Cokelat', unit: 'gr', current_stock: 250.0, max_capacity: 1000.0, low_stock_threshold: 300.0 },
  { id: 2, name: 'susu', display_name: 'Susu Segar', unit: 'ml', current_stock: 1820.0, max_capacity: 2000.0, low_stock_threshold: 1000.0 },
  { id: 3, name: 'gula_cair', display_name: 'Gula Cair', unit: 'ml', current_stock: 1250.0, max_capacity: 1500.0, low_stock_threshold: 500.0 },
  { id: 4, name: 'kopi', display_name: 'Kopi Bubuk', unit: 'gr', current_stock: 800.0, max_capacity: 1000.0, low_stock_threshold: 200.0 },
]

const MOCK_PRODUCTS = [
  {
    id: 1, name: 'Es Cokelat Premium', price: 18000, category: 'Cokelat', is_active: true,
    recipe: { bubuk_cokelat: 30, susu: 150, gula_cair: 20 }
  },
  {
    id: 2, name: 'Es Kopi Susu', price: 22000, category: 'Kopi', is_active: true,
    recipe: { kopi: 15, susu: 120, gula_cair: 25 }
  },
]

/**
 * Hook untuk mengelola inventory dari Supabase (atau mock data jika offline)
 */
export function useInventory() {
  const [ingredients, setIngredients] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [isOffline, setIsOffline] = useState(!isSupabaseConfigured)

  // Derived maps untuk akses cepat
  const inventory = ingredients.reduce((acc, ing) => {
    acc[ing.name] = ing.current_stock
    return acc
  }, {})

  const thresholds = ingredients.reduce((acc, ing) => {
    acc[ing.name] = ing.low_stock_threshold
    return acc
  }, {})

  const limits = ingredients.reduce((acc, ing) => {
    acc[ing.name] = ing.max_capacity
    return acc
  }, {})

  const fetchData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      // Mode offline: gunakan mock data
      // Cek localStorage untuk stok yang sudah diupdate
      const savedInventory = localStorage.getItem('drinkpos_inventory')
      if (savedInventory) {
        const saved = JSON.parse(savedInventory)
        const updatedMock = MOCK_INGREDIENTS.map(ing => ({
          ...ing,
          current_stock: saved[ing.name] ?? ing.current_stock
        }))
        setIngredients(updatedMock)
      } else {
        setIngredients(MOCK_INGREDIENTS)
      }
      setProducts(MOCK_PRODUCTS)
      setLoading(false)
      setIsOffline(true)
      return
    }

    try {
      setLoading(true)

      // Fetch ingredients
      const { data: ings, error: ingError } = await supabase
        .from('ingredients')
        .select('*')
        .order('id')

      if (ingError) throw ingError

      // Fetch products with recipes
      const { data: prods, error: prodError } = await supabase
        .from('products')
        .select(`
          *,
          recipes (
            quantity_used,
            ingredients ( name )
          )
        `)
        .eq('is_active', true)
        .order('id')

      if (prodError) throw prodError

      // Transform products to include recipe map
      const productsWithRecipes = (prods || []).map(p => ({
        ...p,
        recipe: (p.recipes || []).reduce((acc, r) => {
          if (r.ingredients?.name) {
            acc[r.ingredients.name] = r.quantity_used
          }
          return acc
        }, {})
      }))

      setIngredients(ings || [])
      setProducts(productsWithRecipes)
      setIsOffline(false)
    } catch (err) {
      console.error('[useInventory] Error fetching:', err)
      // Fallback ke mock data jika error
      setIngredients(MOCK_INGREDIENTS)
      setProducts(MOCK_PRODUCTS)
      setIsOffline(true)
    } finally {
      setLoading(false)
    }
  }, [])

  // Update inventory after a transaction (both online and offline)
  const updateInventoryAfterSale = useCallback((updatedInventoryMap) => {
    setIngredients(prev => prev.map(ing => ({
      ...ing,
      current_stock: updatedInventoryMap[ing.name] ?? ing.current_stock
    })))

    // Save to localStorage as backup
    const savedMap = ingredients.reduce((acc, ing) => {
      acc[ing.name] = updatedInventoryMap[ing.name] ?? ing.current_stock
      return acc
    }, {})
    localStorage.setItem('drinkpos_inventory', JSON.stringify(savedMap))
  }, [ingredients])

  // Update inventory from slider simulation (IoT simulation)
  const simulateIngredientStock = useCallback((name, value) => {
    setIngredients(prev => prev.map(ing =>
      ing.name === name ? { ...ing, current_stock: parseFloat(value) } : ing
    ))
  }, [])

  // Restock logic (manual override for demo)
  const handleRestock = useCallback(async (ingredientName, maxCapacity) => {
    // Optimistic update locally
    setIngredients(prev => prev.map(ing =>
      ing.name === ingredientName ? { ...ing, current_stock: maxCapacity } : ing
    ))
    
    // Call engine function to persist
    const { restockIngredient } = await import('../lib/inventoryEngine.js')
    await restockIngredient(ingredientName, maxCapacity)
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Realtime subscription (only when Supabase is configured)
  useEffect(() => {
    if (!isSupabaseConfigured) return

    const channel = supabase
      .channel('ingredients-changes')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'ingredients' },
        (payload) => {
          setIngredients(prev =>
            prev.map(ing => ing.id === payload.new.id ? payload.new : ing)
          )
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return {
    ingredients,
    products,
    inventory,
    thresholds,
    limits,
    loading,
    isOffline,
    refetch: fetchData,
    updateInventoryAfterSale,
    simulateIngredientStock,
    handleRestock
  }
}
