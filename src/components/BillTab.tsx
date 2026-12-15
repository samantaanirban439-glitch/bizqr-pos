import React, { useMemo, useState } from 'react';
import {
  Minus,
  Plus,
  MessageCircle,
  Check,
  Trash2,
  Lock,
  Receipt,
  Download,
  Share2,
  X,
  Image as ImageIcon,
  Search,
} from 'lucide-react';
import { Bill, BillLineItem, MenuItem, ShopProfile } from '../types';
import { getCountryByCode } from '../data/countries';
import { t } from '../data/translations';
import { formatWhatsAppBillUrl } from '../utils/storage';
import { generateReceiptPng, triggerReceiptDownload } from '../utils/receiptCanvas';
import { ProductImage } from './ProductImage';

interface BillTabProps {
  profile: ShopProfile;
  items: MenuItem[];
  billsCount: number;
  isLocked: boolean;
  onSaveBill: (bill: Bill) => void;
  onRequireUpgrade: () => void;
}

interface ReceiptModalState {
  bill: Bill;
  dataUrl: string;
  file: File;
  waUrl: string;
}

export const BillTab: React.FC<BillTabProps> = ({
  profile,
  items,
  billsCount,
  isLocked,
  onSaveBill,
  onRequireUpgrade,
}) => {
  const [cart, setCart] = useState<BillLineItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [includeTax, setIncludeTax] = useState(profile.taxRate > 0);
  const [discountMode, setDiscountMode] = useState<'flat' | 'percent'>('flat');
  const [discountInput, setDiscountInput] = useState('0');
  const [tipInput, setTipInput] = useState('0');
  const [customerPhone, setCustomerPhone] = useState('');
  const [variantPickerItem, setVariantPickerItem] = useState<MenuItem | null>(null);
  const [savedBanner, setSavedBanner] = useState('');
  const [lastSavedBill, setLastSavedBill] = useState<Bill | null>(null);
  const [isGeneratingReceipt, setIsGeneratingReceipt] = useState(false);
  const [receiptModal, setReceiptModal] = useState<ReceiptModalState | null>(null);

  const lang = profile.language;
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;
  const availableItems = useMemo(() => items.filter((i) => i.available), [items]);
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return availableItems;
    return availableItems.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.variants || []).some((v) => v.label.toLowerCase().includes(q))
    );
  }, [availableItems, searchQuery]);

  const addToCart = (item: MenuItem, variantLabel = '1 Pc', unitPrice = item.price) => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex(
        (l) => l.itemId === item.id && (l.variantLabel || '1 Pc') === variantLabel
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          itemId: item.id,
          name: item.name,
          variantLabel,
          unitPrice,
          qty: 1,
        },
      ];
    });
  };

  const handleItemTap = (item: MenuItem) => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    if (item.variants && item.variants.length > 0) {
      setVariantPickerItem(item);
      return;
    }
    addToCart(item, '1 Pc', item.price);
  };

  const updateQty = (index: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const newQty = next[index].qty + delta;
      if (newQty <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = { ...next[index], qty: newQty };
      }
      return next;
    });
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, l) => sum + l.unitPrice * l.qty, 0),
    [cart]
  );
  const rawDiscountVal = Math.max(0, Number(discountInput) || 0);
  const discountAmount = useMemo(() => {
    if (subtotal <= 0 || rawDiscountVal <= 0) return 0;
    if (discountMode === 'percent') {
      const pct = Math.min(100, rawDiscountVal);
      return Number(((subtotal * pct) / 100).toFixed(2));
    }
    return Number(Math.min(subtotal, rawDiscountVal).toFixed(2));
  }, [subtotal, discountMode, rawDiscountVal]);
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const effectiveTaxRate = includeTax ? profile.taxRate : 0;
  const taxAmount = (discountedSubtotal * effectiveTaxRate) / 100;
  const tipAmount = Math.max(0, Number(tipInput) || 0);
  const total = discountedSubtotal + taxAmount + tipAmount;

  const createBillObject = (sentViaWhatsApp: boolean): Bill => {
    const nextNum = 100 + billsCount + 1;
    return {
      id: `bill-${Date.now()}`,
      billNumber: `INV-${nextNum}`,
      items: cart,
      subtotal,
      ...(discountAmount > 0
        ? {
            discountAmount,
            discountMode,
            discountValue: discountMode === 'percent' ? Math.min(100, rawDiscountVal) : discountAmount,
          }
        : {}),
      taxLabel: country.taxLabel,
      taxRate: effectiveTaxRate,
      taxAmount,
      tipAmount,
      total,
      customerPhone: customerPhone.trim(),
      createdAt: Date.now(),
      sentViaWhatsApp,
    };
  };

  const handleSaveOnly = () => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    if (cart.length === 0) return;
    const bill = createBillObject(false);
    onSaveBill(bill);
    setLastSavedBill(bill);
    setCart([]);
    setDiscountInput('0');
    setTipInput('0');
    setCustomerPhone('');
    setSavedBanner(`Bill ${bill.billNumber} saved!`);
    setTimeout(() => setSavedBanner(''), 4000);
  };

  const openReceiptModalForBill = async (bill: Bill, autoDownloadAndWhatsApp: boolean) => {
    setIsGeneratingReceipt(true);
    try {
      const generated = await generateReceiptPng(profile, bill, items);
      const waUrl = formatWhatsAppBillUrl(bill.customerPhone, profile, bill);

      if (autoDownloadAndWhatsApp) {
        triggerReceiptDownload(generated.dataUrl, bill.billNumber);
        // Try native Web Share with PNG file on mobile if supported and no specific phone number forced
        const canShareFiles =
          typeof navigator !== 'undefined' &&
          typeof navigator.share === 'function' &&
          typeof navigator.canShare === 'function' &&
          navigator.canShare({ files: [generated.file] });

        if (canShareFiles && !bill.customerPhone.trim()) {
          try {
            await navigator.share({
              files: [generated.file],
              title: `${profile.shopName} — ${bill.billNumber}`,
              text: `Receipt ${bill.billNumber} from ${profile.shopName}`,
            });
          } catch {
            // User cancelled share; preview modal still lets them download or open WhatsApp
          }
        } else {
          window.open(waUrl, '_blank', 'noopener,noreferrer');
        }
      }

      setReceiptModal({
        bill,
        dataUrl: generated.dataUrl,
        file: generated.file,
        waUrl,
      });
    } finally {
      setIsGeneratingReceipt(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    if (cart.length === 0 || isGeneratingReceipt) return;
    const bill = createBillObject(true);
    onSaveBill(bill);
    setLastSavedBill(bill);
    setCart([]);
    setDiscountInput('0');
    setTipInput('0');
    setCustomerPhone('');
    setSavedBanner(`Receipt ${bill.billNumber} generated & saved!`);
    setTimeout(() => setSavedBanner(''), 4000);

    await openReceiptModalForBill(bill, true);
  };

  const supportsFileShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    (receiptModal ? navigator.canShare({ files: [receiptModal.file] }) : true);

  const handleSaveOrShareImage = async () => {
    if (!receiptModal) return;
    triggerReceiptDownload(receiptModal.dataUrl, receiptModal.bill.billNumber);
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [receiptModal.file] })
    ) {
      try {
        await navigator.share({
          files: [receiptModal.file],
          title: `${profile.shopName} — ${receiptModal.bill.billNumber}`,
          text: `Receipt ${receiptModal.bill.billNumber} (${sym}${receiptModal.bill.total.toFixed(2)})`,
        });
      } catch {
        // Native share cancelled after saving PNG
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Item Tap Grid + Quick Search */}
      <section className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">{t(lang, 'tapItemsToAdd')}</h2>
          <span className="text-xs text-slate-500 font-mono-num">
            {filteredItems.length} of {availableItems.length} available
          </span>
        </div>

        {availableItems.length > 0 && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items to add to bill..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-10 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#006AFF]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear item search"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {availableItems.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            No available items yet. Add items in the Items tab first.
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            No items match &ldquo;{searchQuery.trim()}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const qtyInCart = cart
                .filter((l) => l.itemId === item.id)
                .reduce((s, l) => s + l.qty, 0);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemTap(item)}
                  className="relative rounded-2xl bg-white border border-slate-200 p-3 text-left hover:border-[#006AFF] active:scale-[0.98] transition-all flex flex-col gap-2.5 min-h-[120px]"
                >
                  {qtyInCart > 0 && (
                    <span className="absolute top-2.5 right-2.5 min-w-[24px] h-6 px-1.5 rounded-lg bg-[#006AFF] text-white text-xs font-mono-num font-bold flex items-center justify-center">
                      {qtyInCart}
                    </span>
                  )}
                  <ProductImage src={item.imageUrl} alt={item.name} className="w-12 h-12" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                      {item.name}
                    </div>
                    <div className="mt-1 font-mono-num text-sm font-bold text-[#006AFF]">
                      {item.variants && item.variants.length > 0
                        ? `${item.variants[0].label} ${sym}${item.variants[0].price}`
                        : `${sym}${item.price}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Current Bill & WhatsApp Receipt Image Checkout */}
      <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4 lg:sticky lg:top-20">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#006AFF]" />
            <h2 className="text-base font-bold text-slate-900">{t(lang, 'currentBill')}</h2>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs font-semibold text-slate-500 hover:text-red-600 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t(lang, 'clearBill')}</span>
            </button>
          )}
        </div>

        {savedBanner && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{savedBanner}</span>
            </div>
            {lastSavedBill && (
              <button
                type="button"
                onClick={() => openReceiptModalForBill(lastSavedBill, false)}
                className="underline font-bold text-emerald-900 shrink-0"
              >
                View PNG
              </button>
            )}
          </div>
        )}

        {cart.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">{t(lang, 'emptyCart')}</div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
            {cart.map((line, index) => (
              <div
                key={`${line.itemId}-${line.variantLabel}`}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {line.name}
                    {line.variantLabel && line.variantLabel !== '1 Pc' && (
                      <span className="text-xs font-normal text-slate-500 ml-1">
                        ({line.variantLabel})
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono-num text-slate-500">
                    {sym}
                    {line.unitPrice} × {line.qty} ={' '}
                    <span className="font-bold text-slate-800">
                      {sym}
                      {(line.unitPrice * line.qty).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQty(index, -1)}
                    aria-label="Decrease quantity"
                    className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 hover:bg-slate-100"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-6 text-center font-mono-num text-sm font-bold text-slate-900">
                    {line.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(index, 1)}
                    aria-label="Increase quantity"
                    className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 hover:bg-slate-100"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Totals Breakdown */}
        <div className="border-t border-slate-200 pt-3 space-y-2.5 text-sm">
          <div className="flex items-center justify-between text-slate-600">
            <span>{t(lang, 'subtotal')}</span>
            <span className="font-mono-num font-semibold text-slate-900">
              {sym}
              {subtotal.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-slate-600">
            <div className="flex items-center gap-2">
              <span>Discount</span>
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDiscountMode('flat')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${
                    discountMode === 'flat'
                      ? 'bg-white text-[#006AFF] shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {sym}
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountMode('percent')}
                  className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${
                    discountMode === 'percent'
                      ? 'bg-white text-[#006AFF] shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  %
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono-num text-xs text-slate-400">
                {discountMode === 'percent' ? '%' : sym}
              </span>
              <input
                type="number"
                min="0"
                max={discountMode === 'percent' ? '100' : undefined}
                step="1"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                aria-label="Discount"
                className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-right font-mono-num text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>
          </div>

          {discountAmount > 0 && (
            <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold">
              <span>Discount Applied</span>
              <span className="font-mono-num">
                -{sym}
                {discountAmount.toFixed(2)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-slate-600">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTax}
                onChange={(e) => setIncludeTax(e.target.checked)}
                className="rounded border-slate-300 text-[#006AFF] focus:ring-[#006AFF]"
              />
              <span>
                {country.taxLabel} ({profile.taxRate}%)
              </span>
            </label>
            <span className="font-mono-num font-semibold text-slate-900">
              {sym}
              {taxAmount.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-600">
            <span>{t(lang, 'tip')}</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono-num text-xs text-slate-400">{sym}</span>
              <input
                type="number"
                min="0"
                step="1"
                value={tipInput}
                onChange={(e) => setTipInput(e.target.value)}
                className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-right font-mono-num text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-base font-bold text-slate-900">
            <span>{t(lang, 'total')}</span>
            <span className="font-mono-num text-xl text-[#006AFF]">
              {sym}
              {total.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Customer Phone & Actions */}
        <div className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t(lang, 'customerPhone')} ({country.dialCode})
            </label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder={`${country.dialCode} 9876543210 (no contact save needed)`}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#006AFF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={(cart.length === 0 && !isLocked) || isGeneratingReceipt}
              onClick={handleSendWhatsApp}
              className="sm:col-span-2 min-h-[48px] rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {isLocked ? <Lock className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
              <span>{isGeneratingReceipt ? 'Generating...' : t(lang, 'sendWhatsApp')}</span>
            </button>

            <button
              type="button"
              disabled={cart.length === 0 && !isLocked}
              onClick={handleSaveOnly}
              className="min-h-[48px] rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              {t(lang, 'saveBillOnly')}
            </button>
          </div>

          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Generates an authentic printed PNG receipt image with shop QR.</span>
          </p>
        </div>
      </section>

      {/* Variant Picker Modal */}
      {variantPickerItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4">
          <div className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-3">
              <ProductImage
                src={variantPickerItem.imageUrl}
                alt={variantPickerItem.name}
                className="w-12 h-12"
              />
              <div>
                <h3 className="text-base font-bold text-slate-900">{variantPickerItem.name}</h3>
                <p className="text-xs text-slate-500">Choose size / option</p>
              </div>
            </div>

            <div className="space-y-2">
              {variantPickerItem.variants?.map((vr) => (
                <button
                  key={vr.id}
                  type="button"
                  onClick={() => {
                    addToCart(variantPickerItem, vr.label, vr.price);
                    setVariantPickerItem(null);
                  }}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 px-4 py-2.5 flex items-center justify-between text-sm font-semibold text-slate-900 hover:border-[#006AFF]"
                >
                  <span>{vr.label}</span>
                  <span className="font-mono-num text-[#006AFF]">
                    {sym}
                    {vr.price}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setVariantPickerItem(null)}
              className="w-full min-h-[44px] rounded-xl bg-slate-100 text-sm font-semibold text-slate-700 hover:bg-slate-200"
            >
              {t(lang, 'cancel')}
            </button>
          </div>
        </div>
      )}

      {/* Digital PNG Receipt Preview Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Digital Receipt ({receiptModal.bill.billNumber})
                </h3>
                <p className="text-xs text-slate-500">
                  Printed PNG receipt downloaded — share or attach to WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 flex justify-center">
              <img
                src={receiptModal.dataUrl}
                alt={`Receipt ${receiptModal.bill.billNumber}`}
                className="w-full max-w-[340px] rounded-lg border border-slate-200 bg-white shadow-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={receiptModal.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleSaveOrShareImage}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-2"
              >
                {supportsFileShare ? (
                  <Share2 className="w-4 h-4 text-[#006AFF]" />
                ) : (
                  <Download className="w-4 h-4 text-[#006AFF]" />
                )}
                <span>Save / Share Image</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
