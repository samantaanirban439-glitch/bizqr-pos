import React from 'react';
import { Package, Store } from 'lucide-react';

interface ProductImageProps {
  src?: string;
  alt: string;
  className?: string;
  variant?: 'item' | 'shop';
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src = '',
  alt,
  className = 'w-14 h-14',
  variant = 'item',
}) => {
  const isUploadedPhoto = src.startsWith('data:image/') || src.startsWith('blob:');

  if (isUploadedPhoto) {
    return (
      <div
        className={`relative overflow-hidden rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center shrink-0 ${className}`}
      >
        <img src={src} alt={alt} className="w-full h-full object-cover" />
      </div>
    );
  }

  const initial = alt.trim().charAt(0).toUpperCase();

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-slate-100 border border-slate-200/80 flex flex-col items-center justify-center shrink-0 text-slate-500 ${className}`}
      aria-label={alt || 'Product'}
    >
      {initial && variant === 'item' ? (
        <span className="text-base font-bold text-slate-700">{initial}</span>
      ) : variant === 'shop' ? (
        <Store className="w-5 h-5 text-slate-500" />
      ) : (
        <Package className="w-5 h-5 text-slate-500" />
      )}
    </div>
  );
};
