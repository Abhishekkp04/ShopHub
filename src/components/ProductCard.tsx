import { ShoppingCart } from 'lucide-react';
import { Product } from '../types/database';
import { useCurrency } from '../contexts/CurrencyContext';

interface ProductCardProps {
  product: Product;
  onAddToCart: (productId: string) => void;
  onClick: (productId: string) => void;
}

export default function ProductCard({ product, onAddToCart, onClick }: ProductCardProps) {
  const { formatPrice } = useCurrency();
  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-xl transition-shadow flex flex-col h-full">
      {/* Clickable product info area */}
      <div onClick={() => onClick(product.id)} className="cursor-pointer flex-1 flex flex-col">
        <div className="aspect-square bg-gray-200 flex items-center justify-center">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="text-gray-400 text-4xl">📦</div>
          )}
        </div>
        <div className="p-4 flex-1 flex flex-col">
          <h3 className="text-lg font-semibold text-gray-900 mb-2 line-clamp-2">
            {product.name}
          </h3>
          {product.description && (
            <p className="text-sm text-gray-600 mb-3 line-clamp-3 flex-1">
              {product.description}
            </p>
          )}
          <div className="flex items-center justify-between mt-auto pt-2">
            <span className="text-2xl font-bold text-gray-900">{formatPrice(product.price)}</span>
            {product.stock_quantity > 0 ? (
              <span className="text-sm text-green-600 font-medium">In Stock</span>
            ) : (
              <span className="text-sm text-red-600 font-medium">Out of Stock</span>
            )}
          </div>
        </div>
      </div>
      
      {/* Add to cart button - always at bottom */}
      <div className="p-4 pt-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onAddToCart(product.id);
          }}
          disabled={product.stock_quantity === 0}
          className="w-full bg-blue-600 text-white py-2.5 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 font-medium text-sm sm:text-base"
        >
          <ShoppingCart size={18} className="flex-shrink-0" />
          <span>Add to Cart</span>
        </button>
      </div>
    </div>
  );
}
