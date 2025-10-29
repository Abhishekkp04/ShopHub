import { useState, useEffect } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { CurrencyProvider } from './contexts/CurrencyContext';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import ProductList from './components/ProductList';
import ProductDetail from './components/ProductDetail';
import ShoppingCart from './components/ShoppingCart';
import Checkout from './components/Checkout';
import OrderHistory from './components/OrderHistory';
import AdminDashboard from './components/AdminDashboard';
import ProfileAccount from './components/ProfileAccount';

type View = 'landing' | 'home' | 'orders' | 'admin' | 'electronics' | 'profile';

function App() {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
const [currentView, setCurrentView] = useState<View>('landing');
  const [cartRefreshKey, setCartRefreshKey] = useState(0);

  // Splash persistence: show landing only once for 4s, then never again (until storage cleared)
  useEffect(() => {
    try {
      const seen = localStorage.getItem('splash_done');
      if (seen) {
        setCurrentView('home');
        return;
      }
      // If not seen, stay on landing for 4 seconds then switch
      const t = setTimeout(() => {
        localStorage.setItem('splash_done', '1');
        setCurrentView('home');
      }, 4000);
      return () => clearTimeout(t);
    } catch {
      // Fallback if storage blocked
      const t = setTimeout(() => setCurrentView('home'), 4000);
      return () => clearTimeout(t);
    }
  }, []);

  const handleProductClick = (productId: string) => {
    setSelectedProductId(productId);
  };

  const handleCheckout = () => {
    setShowCheckout(true);
  };

  const handleOrderComplete = () => {
    setCurrentView('orders');
  };

  const handleCartUpdate = () => {
    setCartRefreshKey(prev => prev + 1);
  };

  return (
    <AuthProvider>
      <CurrencyProvider>
        <div className="min-h-screen bg-gray-50">
{currentView !== 'landing' && (
          <Navbar
            onCartClick={() => setShowCart(true)}
            onAuthClick={() => setShowAuthModal(true)}
            onOrdersClick={() => setCurrentView('orders')}
            currentView={currentView}
            onViewChange={setCurrentView}
          />
        )}

        <main className="container mx-auto px-4 py-8">
          {currentView === 'landing' && (
            <div className="relative overflow-hidden rounded-2xl shadow-2xl">
              <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600"></div>
              <div className="absolute -top-10 -left-10 w-80 h-80 bg-white/10 rounded-full blur-3xl"></div>
              <div className="absolute -bottom-10 -right-10 w-96 h-96 bg-white/10 rounded-full blur-3xl"></div>
              <div className="relative px-6 py-20 sm:py-28 flex flex-col items-center text-center text-white">
                <div className="mb-6 h-20 w-20 sm:h-24 sm:w-24 rounded-2xl bg-white/10 backdrop-blur flex items-center justify-center ring-1 ring-white/30 shadow-lg animate-pulse">
                  <img src="/shophub-logo.svg" alt="ShopHub" className="h-12 w-12 sm:h-14 sm:w-14" />
                </div>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight drop-shadow-md">ShopHub</h1>
                <p className="mt-3 text-white/90 max-w-2xl text-base sm:text-lg">
                  Discover premium electronics and everyday essentials—curated, affordable, and delightful.
                </p>
                <div className="mt-8 flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => {
                      try { localStorage.setItem('splash_done', '1'); } catch {}
                      setCurrentView('home');
                    }}
                    className="px-8 py-3 rounded-lg bg-white text-gray-900 font-semibold hover:bg-white/90 transition-colors shadow"
                  >
                    Enter Shop
                  </button>
                  <button
                    onClick={() => {
                      try { localStorage.setItem('splash_done', '1'); } catch {}
                      setCurrentView('electronics');
                    }}
                    className="px-8 py-3 rounded-lg bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors ring-1 ring-white/30"
                  >
                    Explore Electronics
                  </button>
                </div>
              </div>
            </div>
          )}

          {currentView === 'home' && (
            <div>
              <div className="mb-8">
                <h1 className="text-4xl font-bold text-gray-900 mb-2">
                  Welcome to ShopHub
                </h1>
                <p className="text-lg text-gray-600">
                  Discover amazing products at great prices
                </p>
              </div>
              <ProductList 
                onProductClick={handleProductClick}
                onCartUpdate={handleCartUpdate}
              />
            </div>
          )}

          {currentView === 'electronics' && (
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-6">Electronics</h1>
              <ProductList
                onProductClick={handleProductClick}
                onCartUpdate={handleCartUpdate}
                initialCategoryName="Electronics"
              />
            </div>
          )}

          {currentView === 'orders' && (
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-8">Order History</h1>
              <OrderHistory />
            </div>
          )}

          {currentView === 'profile' && (
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-8">My Account</h1>
              <ProfileAccount />
            </div>
          )}

          {currentView === 'admin' && <AdminDashboard />}
        </main>

        <AuthModal
          isOpen={showAuthModal}
          onClose={() => setShowAuthModal(false)}
        />

        <ShoppingCart
          key={cartRefreshKey}
          isOpen={showCart}
          onClose={() => setShowCart(false)}
          onCheckout={handleCheckout}
        />

        {selectedProductId && (
          <ProductDetail
            key={selectedProductId}
            productId={selectedProductId}
            onClose={() => setSelectedProductId(null)}
          />
        )}

        <Checkout
          isOpen={showCheckout}
          onClose={() => setShowCheckout(false)}
          onOrderComplete={handleOrderComplete}
        />
        </div>
      </CurrencyProvider>
    </AuthProvider>
  );
}

export default App;
