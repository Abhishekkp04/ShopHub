import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Product, Category } from '../types/database';
import ProductCard from './ProductCard';
import AddToCartToast from './AddToCartToast';
import { useAuth } from '../contexts/AuthContext';

interface ProductListProps {
  onProductClick: (productId: string) => void;
  onCartUpdate?: () => void;
  initialCategoryName?: string | null;
}

export default function ProductList({ onProductClick, onCartUpdate, initialCategoryName = null }: ProductListProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<string>('');
  const { user } = useAuth();

  useEffect(() => {
    fetchCategories();
  }, []);

  // Clear any toasts when cart updates or a global clear is requested
  useEffect(() => {
    const clear = () => setToastMessage('');
    window.addEventListener('cart:update', clear as EventListener);
    window.addEventListener('ui:clear-toasts', clear as EventListener);
    return () => {
      window.removeEventListener('cart:update', clear as EventListener);
      window.removeEventListener('ui:clear-toasts', clear as EventListener);
    };
  }, []);

  useEffect(() => {
    // Auto-select category by name/slug if provided and categories are loaded
    if (initialCategoryName && categories.length > 0 && selectedCategory === null) {
      const needle = initialCategoryName.toLowerCase();
      const match = categories.find((c) => {
        const name = c.name?.toLowerCase() || '';
        const slug = c.slug?.toLowerCase() || '';
        return name === needle || slug === needle || name.includes(needle) || slug.includes(needle);
      });
      if (match) setSelectedCategory(match.id);
    }
  }, [initialCategoryName, categories, selectedCategory]);

  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory]);

  // Realtime refresh when products under the selected category change
  useEffect(() => {
    if (!selectedCategory) return;
    const channel = supabase
      .channel(`products:${selectedCategory}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products', filter: `category_id=eq.${selectedCategory}` },
        () => fetchProducts()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedCategory]);

  const fetchCategories = async () => {
    const { data, error } = await supabase.from('categories').select('*').order('name');

    if (error) {
      console.error('Error fetching categories:', error);
    } else {
      setCategories(data || []);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    let query = supabase
      .from('products')
      .select('id,name,slug,description,price,stock_quantity,image_url,category_id,is_active,created_at,updated_at')
      .eq('is_active', true);

    if (selectedCategory) {
      // Include selected category and all of its descendant categories
      const ids = new Set<string>();
      ids.add(selectedCategory);
      let added = true;
      while (added) {
        added = false;
        for (const c of categories) {
          if (c.parent_category_id && ids.has(c.parent_category_id) && !ids.has(c.id)) {
            ids.add(c.id);
            added = true;
          }
        }
      }
      query = query.in('category_id', Array.from(ids));
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching products:', error);
    } else {
      setProducts(data || []);
    }
    setLoading(false);
  };

  const handleAddToCart = async (productId: string) => {
    if (!user) {
      setToastMessage('Please sign in to add items to your cart');
      return;
    }

    try {
      const { data: existingItem } = await supabase
        .from('cart_items')
        .select('*')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .maybeSingle();

      if (existingItem) {
        await supabase
          .from('cart_items')
          .update({ quantity: existingItem.quantity + 1 })
          .eq('id', existingItem.id);
      } else {
        await supabase.from('cart_items').insert([
          {
            user_id: user.id,
            product_id: productId,
            quantity: 1,
          },
        ]);
      }

      // Trigger cart refresh
      if (onCartUpdate) {
        onCartUpdate();
      }
      
      // Show success toast
      const product = products.find(p => p.id === productId);
      setToastMessage(`${product?.name || 'Product'} added to cart!`);
      // Notify navbar/cart badge locally
      window.dispatchEvent(new CustomEvent('cart:update'));
    } catch (error) {
      console.error('Error adding to cart:', error);
      setToastMessage('Failed to add product to cart');
    }
  };

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4">
        <input
          type="text"
          placeholder="Search products..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      </div>

      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            selectedCategory === null
              ? 'bg-blue-600 text-white'
              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
          }`}
        >
          All Products
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            onClick={() => setSelectedCategory(category.id)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              selectedCategory === category.id
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {category.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No products found
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onAddToCart={handleAddToCart}
              onClick={onProductClick}
            />
          ))}
        </div>
      )}
      </div>

      {toastMessage && (
        <AddToCartToast 
          message={toastMessage}
          onClose={() => setToastMessage('')}
        />
      )}
    </>
  );
}
