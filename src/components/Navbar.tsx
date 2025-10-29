import { ShoppingCart, User, LogOut, Package, History, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useCurrency } from '../contexts/CurrencyContext';

type View = 'landing' | 'home' | 'orders' | 'admin' | 'electronics' | 'profile';

interface NavbarProps {
  onCartClick: () => void;
  onAuthClick: () => void;
  onOrdersClick: () => void;
  currentView: View;
  onViewChange: (view: View) => void;
}

export default function Navbar({ onCartClick, onAuthClick, onOrdersClick, currentView, onViewChange }: NavbarProps) {
  const { user, profile, signOut, isAdmin } = useAuth();
  const { currency, setCurrency } = useCurrency();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const fetchCartCount = async () => {
    if (!user) {
      setCartCount(0);
      return;
    }
    const { data, error } = await supabase
      .from('cart_items')
      .select('quantity')
      .eq('user_id', user.id);
    if (error) {
      console.error('Error fetching cart count:', error);
      return;
    }
    const count = (data || []).reduce((sum, row) => sum + (row.quantity ?? 0), 0);
    setCartCount(count);
  };

  useEffect(() => {
    fetchCartCount();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`cart-count:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cart_items', filter: `user_id=eq.${user.id}` },
        fetchCartCount
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Also refresh cart count on local cart events (works even if Realtime is disabled)
  useEffect(() => {
    const handler = () => fetchCartCount();
    const immediate = (e: Event) => {
      const custom = e as CustomEvent<unknown>;
      const count = typeof custom.detail === 'number' ? custom.detail : undefined;
      if (typeof count === 'number') setCartCount(count);
    };
    window.addEventListener('cart:update', handler as EventListener);
    window.addEventListener('cart:count', immediate as EventListener);
    return () => {
      window.removeEventListener('cart:update', handler as EventListener);
      window.removeEventListener('cart:count', immediate as EventListener);
    };
  }, [user]);

  return (
    <nav className="bg-white shadow-md sticky top-0 z-40">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <button
            onClick={() => onViewChange('home')}
            className="flex items-center gap-2 text-2xl font-bold text-blue-600 hover:text-blue-700 transition-colors"
          >
            <img src="/shophub-logo.svg" alt="ShopHub" className="h-8 w-8" />
            ShopHub
          </button>

          {/* Desktop actions */}
          <div className="hidden sm:flex items-center gap-4">
            {user && (
              <>
                <button
                  onClick={() => onViewChange('home')}
                  className={`px-4 py-2 rounded-lg transition-colors font-medium ${
                    currentView === 'home' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Package className="inline mr-2" size={18} /> Products
                </button>


                <button
                  onClick={onOrdersClick}
                  className={`px-4 py-2 rounded-lg transition-colors font-medium ${
                    currentView === 'orders' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <History className="inline mr-2" size={18} /> Orders
                </button>

                {isAdmin && (
                  <button
                    onClick={() => onViewChange('admin')}
                    className={`px-4 py-2 rounded-lg transition-colors font-medium ${
                      currentView === 'admin' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <Settings className="inline mr-2" size={18} /> Admin
                  </button>
                )}

                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="px-2 py-1 border rounded text-sm text-gray-700 hover:bg-gray-50"
                  title="Currency"
                >
                  <option value="INR">INR ₹</option>
                  <option value="USD">USD $</option>
                  <option value="EUR">EUR €</option>
                </select>

                <button
                  onClick={onCartClick}
                  className="relative p-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <ShoppingCart size={24} />
                  {cartCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                      {Math.min(cartCount, 99)}
                    </span>
                  )}
                </button>
              </>
            )}

            {user ? (
              <div className="relative">
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  <User size={18} />
                  <span className="text-sm font-medium text-gray-700">{profile?.full_name || 'Account'}</span>
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
                    <button
                      onClick={() => { setMenuOpen(false); onViewChange('profile'); }}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      Profile
                    </button>
                    <button
                      onClick={async () => { setMenuOpen(false); await signOut(); onViewChange('home'); }}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                    >
                      <LogOut size={16} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={onAuthClick}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Sign In
              </button>
            )}
          </div>

          {/* Mobile actions */}
          <div className="sm:hidden flex items-center gap-2">
            {user && (
              <button
                onClick={onCartClick}
                className="relative p-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                <ShoppingCart size={22} />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                    {Math.min(cartCount, 99)}
                  </span>
                )}
              </button>
            )}
            <button
              onClick={() => setMobileOpen(o => !o)}
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-700"
              aria-label="Menu"
            >
              {/* simple hamburger */}
              <span className="block w-5 h-0.5 bg-gray-700 mb-1"></span>
              <span className="block w-5 h-0.5 bg-gray-700 mb-1"></span>
              <span className="block w-5 h-0.5 bg-gray-700"></span>
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileOpen && (
          <div className="sm:hidden border-t py-2 space-y-1">
            {user ? (
              <>
                <div className="px-2">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-2 py-2 border rounded text-sm text-gray-700"
                  >
                    <option value="INR">INR ₹</option>
                    <option value="USD">USD $</option>
                    <option value="EUR">EUR €</option>
                  </select>
                </div>
                <button className={`w-full text-left px-4 py-2 ${currentView === 'home' ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50'}`} onClick={() => { setMobileOpen(false); onViewChange('home'); }}>
                  Products
                </button>
                <button className={`w-full text-left px-4 py-2 ${currentView === 'orders' ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50'}`} onClick={() => { setMobileOpen(false); onOrdersClick(); }}>
                  Orders
                </button>
                {isAdmin && (
                  <button className={`w-full text-left px-4 py-2 ${currentView === 'admin' ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50'}`} onClick={() => { setMobileOpen(false); onViewChange('admin'); }}>
                    Admin
                  </button>
                )}
                <button className="w-full text-left px-4 py-2 hover:bg-gray-50" onClick={() => { setMobileOpen(false); onViewChange('profile'); }}>
                  Profile
                </button>
                <button className="w-full text-left px-4 py-2 hover:bg-gray-50" onClick={async () => { setMobileOpen(false); await signOut(); onViewChange('home'); }}>
                  Sign Out
                </button>
              </>
            ) : (
              <div className="px-2">
                <button onClick={() => { setMobileOpen(false); onAuthClick(); }} className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                  Sign In
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
