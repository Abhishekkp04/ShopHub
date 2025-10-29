import { useEffect } from 'react';
import { CheckCircle, X } from 'lucide-react';

interface AddToCartToastProps {
  message: string;
  onClose: () => void;
}

export default function AddToCartToast({ message, onClose }: AddToCartToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);

    const clear = () => onClose();
    window.addEventListener('ui:clear-toasts', clear as EventListener);
    window.addEventListener('cart:update', clear as EventListener);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('ui:clear-toasts', clear as EventListener);
      window.removeEventListener('cart:update', clear as EventListener);
    };
  }, [onClose]);

  return (
    <div 
      className="fixed bottom-4 right-4 z-40"
      style={{
        animation: 'slideUp 0.3s ease-out'
      }}
    >
      <style>{`
        @keyframes slideUp {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `}</style>
      <div className="bg-green-500 text-white px-4 sm:px-6 py-3 sm:py-4 rounded-lg shadow-lg flex items-center gap-2 sm:gap-3 min-w-[280px] sm:min-w-[300px] max-w-[90vw]">
        <CheckCircle size={20} className="flex-shrink-0 sm:w-6 sm:h-6" />
        <p className="flex-1 font-medium text-sm sm:text-base">{message}</p>
        <button
          onClick={onClose}
          className="text-white hover:text-green-100 transition-colors flex-shrink-0"
        >
          <X size={18} className="sm:w-5 sm:h-5" />
        </button>
      </div>
    </div>
  );
}
