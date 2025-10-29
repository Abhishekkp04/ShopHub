import { useEffect, useState } from 'react';
import { X, Star, ShoppingCart } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Product, Review } from '../types/database';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';

interface ProductDetailProps {
  productId: string;
  onClose: () => void;
}

export default function ProductDetail({ productId, onClose }: ProductDetailProps) {
  const { formatPrice } = useCurrency();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [categoryDescription, setCategoryDescription] = useState<string | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    setLoading(true);
    setProduct(null);
    let cancelled = false;

    const load = async () => {
      // Fetch only product columns to avoid accidental collisions with joined fields
      const { data: prod, error: prodErr } = await supabase
        .from('products')
.select('id,name,slug,description,price,stock_quantity,image_url,category_id,is_active,created_at,updated_at')
        .eq('id', productId)
        .maybeSingle();
      if (!cancelled) {
        if (prodErr) {
          console.error('Error fetching product:', prodErr);
        }
        console.log('ProductDetail loaded product:', prod);
        setProduct(prod || null);
        // Fetch category description as fallback if product description is empty
        if (prod?.category_id) {
          const { data: cat, error: catErr } = await supabase
            .from('categories')
            .select('description')
            .eq('id', prod.category_id)
            .maybeSingle();
          if (!cancelled) {
            if (catErr) console.error('Error fetching category description:', catErr);
            setCategoryDescription(cat?.description ?? null);
          }
        } else {
          setCategoryDescription(null);
        }
        setLoading(false);
      }

      const { data: revs, error: revErr } = await supabase
        .from('reviews')
        .select('*, profiles(full_name)')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });
      if (!cancelled) {
        if (revErr) {
          console.error('Error fetching reviews:', revErr);
        }
        setReviews(revs || []);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [productId]);


  const handleAddToCart = async () => {
    if (!user) {
      alert('Please sign in to add items to your cart');
      return;
    }

    if (!product) return;

    try {
      const { data: existingItem } = await supabase
        .from('cart_items')
        .select('*')
        .eq('user_id', user.id)
        .eq('product_id', product.id)
        .maybeSingle();

      if (existingItem) {
        await supabase
          .from('cart_items')
          .update({ quantity: existingItem.quantity + quantity })
          .eq('id', existingItem.id);
      } else {
        await supabase.from('cart_items').insert([
          {
            user_id: user.id,
            product_id: product.id,
            quantity,
          },
        ]);
      }

      // Notify navbar/cart badge to update
      window.dispatchEvent(new CustomEvent('cart:update'));

      alert('Product added to cart!');
      onClose();
    } catch (error) {
      console.error('Error adding to cart:', error);
      alert('Failed to add product to cart');
    }
  };

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : 0;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (!product) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full my-8">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-2xl font-bold text-gray-900">Product Details</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 grid md:grid-cols-2 gap-8">
          <div className="aspect-square bg-gray-200 rounded-lg flex items-center justify-center">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="w-full h-full object-cover rounded-lg"
              />
            ) : (
              <div className="text-gray-400 text-6xl">📦</div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">{product.name}</h1>
              <div className="flex items-center gap-2 mb-4">
                <div className="flex items-center">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={20}
                      className={
                        star <= averageRating
                          ? 'fill-yellow-400 text-yellow-400'
                          : 'text-gray-300'
                      }
                    />
                  ))}
                </div>
                <span className="text-sm text-gray-600">({reviews.length} reviews)</span>
              </div>
            </div>

            <p className="text-gray-600 text-lg">{product.description || categoryDescription}</p>

            <div className="border-t border-b py-4">
              <div className="text-4xl font-bold text-gray-900">{formatPrice(product.price)}</div>
              {product.stock_quantity > 0 ? (
                <span className="text-green-600 font-medium">In Stock ({product.stock_quantity} available)</span>
              ) : (
                <span className="text-red-600 font-medium">Out of Stock</span>
              )}
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Quantity</label>
                <input
                  type="number"
                  min="1"
                  max={product.stock_quantity}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-24 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <button
                onClick={handleAddToCart}
                disabled={product.stock_quantity === 0}
                className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 font-medium text-lg"
              >
                <ShoppingCart size={20} />
                Add to Cart
              </button>
            </div>
          </div>
        </div>

        {reviews.length > 0 && (
          <div className="p-6 border-t">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Customer Reviews</h3>
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {reviews.map((review) => (
                <div key={review.id} className="border-b pb-4 last:border-b-0">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={16}
                          className={
                            star <= review.rating
                              ? 'fill-yellow-400 text-yellow-400'
                              : 'text-gray-300'
                          }
                        />
                      ))}
                    </div>
                    <span className="font-medium text-gray-900">
                      {review.profiles?.full_name || 'Anonymous'}
                    </span>
                    <span className="text-sm text-gray-500">
                      {new Date(review.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  {review.comment && <p className="text-gray-600">{review.comment}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
