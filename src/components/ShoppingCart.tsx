import { useEffect, useState } from 'react';
import { X, Trash2, Plus, Minus, ShoppingCart as CartIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { CartItem } from '../types/database';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';

interface ShoppingCartProps {
  isOpen: boolean;
  onClose: () => void;
  onCheckout: () => void;
}

export default function ShoppingCart({ isOpen, onClose, onCheckout }: ShoppingCartProps) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    if (isOpen) {
      // Clear any lingering toasts when opening the cart
      window.dispatchEvent(new CustomEvent('ui:clear-toasts'));
    }
    if (isOpen && user) {
      fetchCartItems();
    }
  }, [isOpen, user]);

  // Realtime updates for this user's cart when the drawer is open
  useEffect(() => {
    if (!isOpen || !user) return;
    const channel = supabase
      .channel(`cart:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cart_items', filter: `user_id=eq.${user.id}` },
        () => fetchCartItems()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [isOpen, user]);

  const fetchCartItems = async () => {
    if (!user) return;

    setLoading(true);
    const { data, error } = await supabase
      .from('cart_items')
      .select('*, products(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching cart items:', error);
    } else {
      setCartItems(data || []);
    }
    setLoading(false);
  };

  const updateQuantity = async (itemId: string, newQuantity: number) => {
    const current = cartItems.find(ci => ci.id === itemId);
    if (!current) return;

    // If decremented to zero or less, delete the item
    if (newQuantity <= 0) {
      const next = cartItems.filter(ci => ci.id !== itemId);
      setCartItems(next); // optimistic
      // Immediate badge update and clear toasts
      const nextCount = next.reduce((sum, it) => sum + (it.quantity ?? 0), 0);
      window.dispatchEvent(new CustomEvent('cart:count', { detail: nextCount }));
      window.dispatchEvent(new CustomEvent('ui:clear-toasts'));

      const { error } = await supabase.from('cart_items').delete().eq('id', itemId);
      if (error) {
        console.error('Error removing item:', error);
        fetchCartItems();
      } else {
        // Now that DB is updated, trigger a fetch-sync
        window.dispatchEvent(new CustomEvent('cart:update'));
      }
      return;
    }

    // Clamp to available stock if product info present
    const maxQty = current.products?.stock_quantity ?? newQuantity;
    const clamped = Math.min(newQuantity, maxQty);

    const next = cartItems.map(ci => (ci.id === itemId ? { ...ci, quantity: clamped } : ci));
    setCartItems(next); // optimistic
    // Immediate badge update
    const nextCount = next.reduce((sum, it) => sum + (it.quantity ?? 0), 0);
    window.dispatchEvent(new CustomEvent('cart:count', { detail: nextCount }));

    const { error } = await supabase
      .from('cart_items')
      .update({ quantity: clamped })
      .eq('id', itemId);

    if (error) {
      console.error('Error updating quantity:', error);
      fetchCartItems();
    } else {
      window.dispatchEvent(new CustomEvent('cart:update'));
    }
  };

  const removeItem = async (itemId: string) => {
    const next = cartItems.filter(ci => ci.id !== itemId);
    setCartItems(next); // optimistic
    // Immediate badge update and clear toasts
    const nextCount = next.reduce((sum, it) => sum + (it.quantity ?? 0), 0);
    window.dispatchEvent(new CustomEvent('cart:count', { detail: nextCount }));
    window.dispatchEvent(new CustomEvent('ui:clear-toasts'));

    const { error } = await supabase.from('cart_items').delete().eq('id', itemId);
    if (error) {
      console.error('Error removing item:', error);
      fetchCartItems();
    } else {
      window.dispatchEvent(new CustomEvent('cart:update'));
    }
  };

  const total = cartItems.reduce((sum, item) => {
    return sum + (item.products?.price || 0) * item.quantity;
  }, 0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-end z-50">
      <div className="bg-white h-full w-full max-w-md shadow-xl flex flex-col">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <CartIcon size={24} className="text-gray-900" />
            <span>Shopping Cart</span>
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <p>Your cart is empty</p>
            </div>
          ) : (
            <div className="space-y-4">
              {cartItems.map((item) => (
                <div key={item.id} className="flex gap-4 border-b pb-4">
                  <div className="w-20 h-20 bg-gray-200 rounded flex items-center justify-center flex-shrink-0">
                    {item.products?.image_url ? (
                      <img
                        src={item.products.image_url}
                        alt={item.products.name}
                        className="w-full h-full object-cover rounded"
                      />
                    ) : (
                      <div className="text-gray-400 text-2xl">📦</div>
                    )}
                  </div>

                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">{item.products?.name}</h3>
                    <p className="text-lg font-bold text-gray-900">{formatPrice(item.products?.price || 0)}</p>

                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="p-1 rounded hover:bg-gray-100"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-8 text-center font-medium">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="p-1 rounded hover:bg-gray-100"
                        disabled={item.quantity >= (item.products?.stock_quantity || 0)}
                      >
                        <Plus size={16} />
                      </button>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="ml-auto p-1 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="border-t p-6 space-y-4">
            <div className="flex justify-between text-xl font-bold">
              <span>Total:</span>
              <span>{formatPrice(total)}</span>
            </div>
            <button
              onClick={() => {
                onClose();
                onCheckout();
              }}
              className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 transition-colors font-medium text-lg"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
