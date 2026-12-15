import React, { useEffect, useMemo, useState } from 'react';
import {
  Phone,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
  X,
  QrCode,
  MessageCircle,
} from 'lucide-react';
import { CustomerMenuSnapshot, CustomerOrder, LanguageCode } from '../types';
import {
  buildCustomerToCounterOrderText,
  buildCustomerToCounterWhatsAppUrl,
  getShopProfile,
  isValidPhoneNumber,
  sanitizeShopName,
  saveCustomerOrder,
} from '../utils/storage';
import { buildPaymentQrDataUrl } from '../utils/receiptCanvas';
import { ProductImage } from './ProductImage';

interface CustomerMenuViewProps {
  snapshot: CustomerMenuSnapshot;
  tableName?: string;
  language?: LanguageCode;
  onBackToPos?: () => void;
}

interface OrderCartItem {
  key: string;
  name: string;
  variant?: string;
  price: number;
  qty: number;
}

export const CustomerMenuView: React.FC<CustomerMenuViewProps> = ({
  snapshot,
  tableName,
  language = 'en',
  onBackToPos,
}) => {
  const [cart, setCart] = useState<Record<string, OrderCartItem>>({});
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderTable, setOrderTable] = useState(tableName || snapshot.t || '');
  const [customerNote, setCustomerNote] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<CustomerOrder | null>(null);
  const [generatedPayQr, setGeneratedPayQr] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedOrderText, setCopiedOrderText] = useState(false);

  const sym = snapshot.c || '$';
  const shopName = sanitizeShopName(snapshot.n);
  const shopPhone = isValidPhoneNumber(snapshot.p) ? snapshot.p.trim() : '';
  const activeTable = tableName || snapshot.t;
  const localProfile = useMemo(
    () => (snapshot.e ? getShopProfile(snapshot.e) : null),
    [snapshot.e]
  );

  const updateCart = (
    itemId: string,
    itemName: string,
    price: number,
    delta: number,
    variant?: string
  ) => {
    const key = `${itemId}__${variant || '1pc'}`;
    setCart((prev) => {
      const existing = prev[key];
      const nextQty = (existing?.qty || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return {
        ...prev,
        [key]: { key, name: itemName, variant, price, qty: nextQty },
      };
    });
  };

  const cartList = useMemo(() => Object.values(cart), [cart]);
  const totalItems = useMemo(() => cartList.reduce((s, c) => s + c.qty, 0), [cartList]);
  const totalAmount = useMemo(
    () => cartList.reduce((s, c) => s + c.price * c.qty, 0),
    [cartList]
  );

  const payQrAmount = confirmedOrder ? confirmedOrder.total : totalAmount;

  useEffect(() => {
    let cancelled = false;
    if (!localProfile?.paymentQrDataUrl && snapshot.u.trim()) {
      buildPaymentQrDataUrl(snapshot.u, shopName, payQrAmount).then((url) => {
        if (!cancelled) setGeneratedPayQr(url);
      });
    } else {
      setGeneratedPayQr('');
    }
    return () => {
      cancelled = true;
    };
  }, [localProfile?.paymentQrDataUrl, snapshot.u, shopName, payQrAmount]);

  const paymentQrSrc = localProfile?.paymentQrDataUrl || generatedPayQr;

  const handleOpenCheckout = () => {
    if (cartList.length === 0) return;
    setFormError('');
    setShowCheckoutModal(true);
  };

  const handleConfirmOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();

    if (!cleanName) {
      setFormError('Please enter your name.');
      return;
    }

    const order: CustomerOrder = {
      id: `ord-${Date.now()}`,
      orderNumber: `ORD-${Date.now().toString().slice(-4)}`,
      customerName: cleanName,
      customerPhone: cleanPhone || 'N/A',
      tableName: orderTable.trim() || undefined,
      note: customerNote.trim() || undefined,
      items: cartList.map((c) => ({
        name: c.name,
        variant: c.variant,
        price: c.price,
        qty: c.qty,
      })),
      total: totalAmount,
      createdAt: Date.now(),
      status: 'pending',
    };

    if (snapshot.e) {
      saveCustomerOrder(snapshot.e, order);
    }

    setConfirmedOrder(order);
    setShowCheckoutModal(false);
    setCart({});
    setCustomerNote('');
  };

  const handleCopyPaymentInfo = async () => {
    if (!snapshot.u) return;
    try {
      await navigator.clipboard.writeText(snapshot.u);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyOrderText = async () => {
    if (!confirmedOrder) return;
    const orderText = buildCustomerToCounterOrderText(confirmedOrder, shopName, sym);
    try {
      await navigator.clipboard.writeText(orderText);
      setCopiedOrderText(true);
      setTimeout(() => setCopiedOrderText(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  // Dedicated Order Token Card with Send Order to Counter (WhatsApp) + Copy Order
  if (confirmedOrder) {
    const tableLabel = confirmedOrder.tableName || 'Counter';
    const counterWaUrl = buildCustomerToCounterWhatsAppUrl(
      confirmedOrder,
      shopName,
      shopPhone,
      sym
    );

    return (
      <div className="min-h-screen bg-[#F7F8FA] pb-12">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3">
          <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
            {onBackToPos ? (
              <button
                type="button"
                onClick={onBackToPos}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to POS</span>
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#006AFF]">{shopName}</span>
            )}
            <span className="font-mono-num text-xs font-bold text-slate-700">
              #{confirmedOrder.orderNumber}
            </span>
          </div>
        </header>

        <main className="max-w-xl mx-auto px-4 pt-6 space-y-5">
          {/* Order Token Card */}
          <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h1 className="text-base sm:text-lg font-bold text-emerald-950 leading-snug">
                  ✅ Order #{confirmedOrder.orderNumber} Ready
                </h1>
                <p className="text-xs text-emerald-800">
                  Table: {tableLabel} · Total:{' '}
                  <span className="font-mono-num font-bold">
                    {sym}
                    {confirmedOrder.total.toFixed(2)}
                  </span>
                </p>
              </div>
            </div>

            {/* Primary WhatsApp Counter Delivery + Copy Order */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <a
                href={counterWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sm:col-span-2 min-h-[48px] rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 text-center"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>📲 Send Order to Counter (WhatsApp)</span>
              </a>

              <button
                type="button"
                onClick={handleCopyOrderText}
                className="min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5"
              >
                {copiedOrderText ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#006AFF]" />
                    <span>Copy Order</span>
                  </>
                )}
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Order ID</span>
                <span className="font-mono-num font-bold text-slate-900">
                  #{confirmedOrder.orderNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-semibold text-slate-900">{confirmedOrder.customerName}</span>
              </div>
              {confirmedOrder.customerPhone !== 'N/A' && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone</span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {confirmedOrder.customerPhone}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Table No</span>
                <span className="font-semibold text-slate-900">{tableLabel}</span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
              {confirmedOrder.items.map((it, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between text-sm">
                  <span className="text-slate-700">
                    <span className="font-mono-num font-semibold">{it.qty}×</span> {it.name}
                    {it.variant ? ` (${it.variant})` : ''}
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900">
                    {sym}
                    {(it.price * it.qty).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="pt-3 flex items-center justify-between text-base font-bold text-slate-900">
                <span>Total Amount</span>
                <span className="font-mono-num text-xl text-[#006AFF]">
                  {sym}
                  {confirmedOrder.total.toFixed(2)}
                </span>
              </div>
            </div>
          </section>

          {/* Direct Shop Payment QR Section */}
          {(paymentQrSrc || snapshot.u) && (
            <section className="rounded-2xl bg-white border border-slate-200 p-5 text-center space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 uppercase tracking-wide">
                <QrCode className="w-4 h-4 text-[#006AFF]" />
                <span>Pay {shopName} Directly</span>
              </div>

              {paymentQrSrc && (
                <div className="inline-block rounded-2xl border border-slate-200 bg-white p-3">
                  <img
                    src={paymentQrSrc}
                    alt="Shop Payment QR"
                    className="w-48 h-48 object-contain mx-auto"
                  />
                </div>
              )}

              {snapshot.u && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500">
                      Shop Payment Details
                    </div>
                    <div className="font-mono-num text-xs font-bold text-slate-900 truncate">
                      {snapshot.u}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPaymentInfo}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Actions */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setConfirmedOrder(null)}
              className="w-full min-h-[48px] rounded-xl bg-[#006AFF] text-sm font-bold text-white hover:bg-[#0055CC] transition-colors"
            >
              Place Another Order
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] pb-28">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          {onBackToPos ? (
            <button
              type="button"
              onClick={onBackToPos}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to POS</span>
            </button>
          ) : (
            <span className="text-xs font-semibold text-[#006AFF]">Digital Menu</span>
          )}

          {activeTable && (
            <span className="text-xs font-bold text-slate-900">{activeTable}</span>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 pt-5 space-y-5">
        {/* Shop Header Card */}
        <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {snapshot.cat}
              {activeTable ? ` · ${activeTable}` : ''}
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-0.5">{shopName}</h1>
          </div>

          {(shopPhone || snapshot.a) && (
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              {shopPhone && (
                <a
                  href={`tel:${shopPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#006AFF] hover:underline"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{shopPhone}</span>
                </a>
              )}
              {snapshot.a && (
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{snapshot.a}</span>
                </span>
              )}
            </div>
          )}

          {snapshot.u && (
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
              Pay via:{' '}
              <span className="font-mono-num font-semibold text-slate-900">{snapshot.u}</span>
            </div>
          )}
        </section>

        {/* Menu Items */}
        <section className="space-y-3">
          {snapshot.i.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
              No items available right now.
            </div>
          ) : (
            snapshot.i.map((item) => {
              const hasVariants = item.v && item.v.length > 0;
              const baseQty = cart[`${item.id}__1pc`]?.qty || 0;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-center gap-3.5">
                    <ProductImage src={item.img} alt={item.n} className="w-16 h-16" />
                    <div className="flex-1 min-w-0">
                      <h2 className="text-sm font-bold text-slate-900 truncate">{item.n}</h2>
                      <div className="font-mono-num text-sm font-bold text-[#006AFF] mt-0.5">
                        {sym}
                        {item.p}
                      </div>
                    </div>

                    {!hasVariants && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {baseQty > 0 ? (
                          <>
                            <button
                              type="button"
                              onClick={() => updateCart(item.id, item.n, item.p, -1)}
                              className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-6 text-center font-mono-num text-sm font-bold">
                              {baseQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCart(item.id, item.n, item.p, 1)}
                              className="w-10 h-10 rounded-xl bg-[#006AFF] text-white flex items-center justify-center"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => updateCart(item.id, item.n, item.p, 1)}
                            className="min-h-[40px] px-4 py-2 rounded-xl border border-[#006AFF] text-xs font-bold text-[#006AFF] hover:bg-[#006AFF]/5"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {hasVariants && (
                    <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.v?.map((vr) => {
                        const vQty = cart[`${item.id}__${vr.l}`]?.qty || 0;
                        return (
                          <div
                            key={vr.l}
                            className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"
                          >
                            <div>
                              <span className="text-xs font-semibold text-slate-800">{vr.l}</span>
                              <span className="ml-2 font-mono-num text-xs font-bold text-[#006AFF]">
                                {sym}
                                {vr.p}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {vQty > 0 ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => updateCart(item.id, item.n, vr.p, -1, vr.l)}
                                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="w-5 text-center font-mono-num text-xs font-bold">
                                    {vQty}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateCart(item.id, item.n, vr.p, 1, vr.l)}
                                    className="w-8 h-8 rounded-lg bg-[#006AFF] text-white flex items-center justify-center"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => updateCart(item.id, item.n, vr.p, 1, vr.l)}
                                  className="px-3 py-1 rounded-lg border border-[#006AFF] text-xs font-bold text-[#006AFF]"
                                >
                                  + Add
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>

      {totalItems > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 pb-safe">
          <div className="max-w-2xl mx-auto">
            <button
              type="button"
              onClick={handleOpenCheckout}
              className="w-full min-h-[50px] rounded-xl bg-[#006AFF] px-5 py-3 text-sm font-bold text-white hover:bg-[#0055CC] flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {totalItems} item{totalItems > 1 ? 's' : ''} · {sym}
                  {totalAmount.toFixed(2)}
                </span>
              </span>
              <span>Place Order →</span>
            </button>
          </div>
        </div>
      )}

      {/* Checkout Details Modal requiring Customer Name & Phone (+ optional Table Number) */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4">
          <form
            onSubmit={handleConfirmOrder}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Confirm Your Order</h2>
                <p className="text-xs text-slate-500">
                  {totalItems} item{totalItems > 1 ? 's' : ''} · {sym}
                  {totalAmount.toFixed(2)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rahul Verma"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. +91 9876543210"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Table Number
                </label>
                <input
                  type="text"
                  value={orderTable}
                  onChange={(e) => setOrderTable(e.target.value)}
                  placeholder="e.g. Table 2 or Takeaway"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Special Note (Optional)
                </label>
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="e.g. Less spicy, extra napkins"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#006AFF] px-4 py-3 text-sm font-bold text-white hover:bg-[#0055CC] transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Place Order</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
