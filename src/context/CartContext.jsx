import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CART_STORAGE_KEY,
  addCartItem,
  cartCount,
  cartTotal,
  readStoredCart,
  removeCartItem,
  sanitizeCartItems,
  writeStoredCart,
} from '../utils/cart';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => readStoredCart());
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    writeStoredCart(null, items);
  }, [items]);

  // Keep multiple open tabs in sync.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onStorage = (event) => {
      if (event.key !== CART_STORAGE_KEY) return;
      try {
        setItems(sanitizeCartItems(event.newValue ? JSON.parse(event.newValue) : []));
      } catch {
        setItems([]);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addItem = useCallback((product) => {
    setItems((current) => addCartItem(current, product));
  }, []);

  const removeItem = useCallback((id) => {
    setItems((current) => removeCartItem(current, id));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const openCart = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeCart = useCallback(() => {
    setIsOpen(false);
  }, []);

  const hasItem = useCallback(
    (id) => items.some((item) => item.id === String(id || '')),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      count: cartCount(items),
      subtotal: cartTotal(items),
      isOpen,
      addItem,
      removeItem,
      clearCart,
      hasItem,
      openCart,
      closeCart,
    }),
    [items, isOpen, addItem, removeItem, clearCart, hasItem, openCart, closeCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    return {
      items: [],
      count: 0,
      subtotal: 0,
      isOpen: false,
      addItem: () => {},
      removeItem: () => {},
      clearCart: () => {},
      hasItem: () => false,
      openCart: () => {},
      closeCart: () => {},
    };
  }
  return context;
}

export default CartContext;
