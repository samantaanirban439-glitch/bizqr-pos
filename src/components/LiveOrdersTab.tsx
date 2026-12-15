import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ClipboardPaste,
  MessageCircle,
  Minus,
  Plus,
  Receipt,
  Trash2,
  User,
  Phone,
  Utensils,
  X,
} from 'lucide-react';
import { CustomerOrder, MenuItem, ShopProfile } from '../types';
import { getCountryByCode } from '../data/countries';
import {
  formatWhatsAppOrderConfirmationUrl,
  parseWhatsAppOrderMessage,
} from '../utils/storage';

interface LiveOrdersTabProps {
  profile: ShopProfile;
  items: MenuItem[];
  orders: CustomerOrder[];
  onConfirmOrder: (orderId: string) => void;
  onCreateBillFromOrder: (order: CustomerOrder) => void;
  onAddOrder: (order: CustomerOrder) => void;
  onDeleteOrder: (orderId: string) => void;
}

type OrderFilter = 'active' | 'pending' | 'confirmed' | 'completed' | 'all';

export const LiveOrdersTab: React.FC<LiveOrdersTabProps> = ({
  profile,
  items,
  orders,
  onConfirmOrder,
  onCreateBillFromOrder,
  onAddOrder,
  onDeleteOrder,
}) => {
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;

  const [filter, setFilter] = useState<OrderFilter>('active');
  const [showManualDrawer, setShowManualDrawer] = useState(false);

  // Paste Customer Order state
  const [waPasteText, setWaPasteText] = useState('');
  const [pasteError, setPasteError] = useState('');
  const [pasteSuccess, setPasteSuccess] = useState('');

  // Quick Manual / Table Order state
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [tableNo, setTableNo] = useState(profile.tables[0] || 'Table 1');
  const [note, setNote] = useState('');
  const [selectedQty, setSelectedQty] = useState<Record<string, number>>({});
  const [manualError, setManualError] = useState('');

  const counts = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'pending').length;
    const confirmed = orders.filter((o) => o.status === 'confirmed').length;
    const completed = orders.filter((o) => o.status === 'completed').length;
    return { pending, confirmed, completed, active: pending + confirmed };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (filter === 'active') return orders.filter((o) => o.status !== 'completed');
    if (filter === 'all') return orders;
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  const availableItems = useMemo(() => items.filter((it) => it.available), [items]);

  const manualCartItems = useMemo(() => {
    return availableItems
      .filter((it) => (selectedQty[it.id] || 0) > 0)
      .map((it) => ({
        name: it.name,
        price: it.price,
        qty: selectedQty[it.id],
      }));
  }, [availableItems, selectedQty]);

  const manualTotal = useMemo(
    () => manualCartItems.reduce((sum, it) => sum + it.price * it.qty, 0),
    [manualCartItems]
  );

  const handleParseWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseWhatsAppOrderMessage(waPasteText, items);
    if (!parsed) {
      setPasteError(
        'Could not read order details. Paste the customer WhatsApp order message including items, customer name, or table.'
      );
      setPasteSuccess('');
      return;
    }

    const orderNum = parsed.orderNumber || `ORD-${Date.now().toString().slice(-4)}`;
    const newOrder: CustomerOrder = {
      id: `ord-${Date.now()}`,
      orderNumber: orderNum,
      customerName: parsed.customerName,
      customerPhone: parsed.customerPhone,
      tableName: parsed.tableName,
      note: parsed.note,
      items: parsed.items,
      total: parsed.total,
      createdAt: Date.now(),
      status: 'pending',
    };

    onAddOrder(newOrder);
    setWaPasteText('');
    setPasteError('');
    setPasteSuccess(`Imported #${orderNum} into Live Orders!`);
    setTimeout(() => setPasteSuccess(''), 3000);
    setFilter('active');
  };

  const handleAddManualOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) {
      setManualError('Enter customer name.');
      return;
    }
    if (manualCartItems.length === 0) {
      setManualError('Select at least one item.');
      return;
    }

    const newOrder: CustomerOrder = {
      id: `ord-${Date.now()}`,
      orderNumber: `ORD-${Date.now().toString().slice(-4)}`,
      customerName: custName.trim(),
      customerPhone: custPhone.trim() || 'N/A',
      tableName: tableNo.trim() || undefined,
      note: note.trim() || undefined,
      items: manualCartItems,
      total: manualTotal,
      createdAt: Date.now(),
      status: 'pending',
    };

    onAddOrder(newOrder);
    setCustName('');
    setCustPhone('');
    setNote('');
    setSelectedQty({});
    setManualError('');
    setShowManualDrawer(false);
    setFilter('active');
  };

  const buildCustomerWhatsAppReply = (order: CustomerOrder): string => {
    return formatWhatsAppOrderConfirmationUrl(order, profile);
  };

  return (
    <div className="space-y-5">
      {/* Live Orders Header & Summary */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#006AFF]/10 text-[#006AFF] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Live Orders</h1>
              <p className="text-xs text-slate-500">
                Confirm incoming table/QR orders and convert to a bill in one tap
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowManualDrawer((prev) => !prev)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2 shrink-0"
          >
            {showManualDrawer ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showManualDrawer ? 'Close Table Form' : '+ Quick Table Order'}</span>
          </button>
        </div>

        {/* Prominent Always-Visible Paste / Import Customer Order Box */}
        <form
          onSubmit={handleParseWhatsApp}
          className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <ClipboardPaste className="w-4 h-4 text-[#006AFF]" />
              <span>📥 Paste / Import Customer Order</span>
            </div>
            <span className="text-[11px] text-slate-500">
              Plays chime &amp; adds to Live Orders
            </span>
          </div>

          <div className="flex flex-col md:flex-row gap-2.5">
            <textarea
              rows={3}
              value={waPasteText}
              onChange={(e) => {
                setWaPasteText(e.target.value);
                if (pasteError) setPasteError('');
              }}
              placeholder={`Paste customer WhatsApp order here (e.g.\nOrder ID: #ORD-4821\nTable No: Table 2\nCustomer Name: Rahul\n• 2x Masala Chai — ${sym}40.00\nTotal: ${sym}40.00)`}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 font-mono-num focus:outline-none focus:border-[#006AFF]"
            />
            <button
              type="submit"
              disabled={!waPasteText.trim()}
              className="min-h-[44px] md:self-end px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors"
            >
              Import Order
            </button>
          </div>

          {pasteError && <p className="text-xs font-semibold text-red-600">{pasteError}</p>}
          {pasteSuccess && (
            <p className="text-xs font-semibold text-emerald-700">{pasteSuccess}</p>
          )}
        </form>

        {/* 3 Status Counters */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
            <div className="text-[11px] font-semibold text-blue-700">New Orders</div>
            <div className="font-mono-num text-xl font-bold text-slate-900 mt-0.5">
              {counts.pending}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
            <div className="text-[11px] font-semibold text-amber-800">Confirmed</div>
            <div className="font-mono-num text-xl font-bold text-slate-900 mt-0.5">
              {counts.confirmed}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
            <div className="text-[11px] font-semibold text-emerald-700">Billed</div>
            <div className="font-mono-num text-xl font-bold text-slate-900 mt-0.5">
              {counts.completed}
            </div>
          </div>
        </div>

        {/* Quick Manual Table Order Drawer */}
        {showManualDrawer && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Utensils className="w-4 h-4 text-[#006AFF]" />
              <span>Quick Table Entry</span>
            </div>
            <form onSubmit={handleAddManualOrder} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Customer Name *"
                    className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="tel"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="Phone Number"
                    className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="text"
                    value={tableNo}
                    onChange={(e) => setTableNo(e.target.value)}
                    placeholder="Table No (e.g. Table 2)"
                    className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                </div>

                {availableItems.length > 0 && (
                  <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                    {availableItems.map((it) => {
                      const q = selectedQty[it.id] || 0;
                      return (
                        <div
                          key={it.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">{it.name}</span>
                            <span className="ml-2 font-mono-num text-[#006AFF] font-bold">
                              {sym}
                              {it.price}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedQty((prev) => ({
                                  ...prev,
                                  [it.id]: Math.max(0, (prev[it.id] || 0) - 1),
                                }))
                              }
                              className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-700"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center font-mono-num font-bold">{q}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedQty((prev) => ({
                                  ...prev,
                                  [it.id]: (prev[it.id] || 0) + 1,
                                }))
                              }
                              className="w-7 h-7 rounded-lg bg-[#006AFF] text-white flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note (e.g. less spicy)"
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />

                {manualError && <p className="text-xs font-medium text-red-600">{manualError}</p>}

                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-num text-sm font-bold text-slate-900">
                    Total: {sym}
                    {manualTotal.toFixed(2)}
                  </span>
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-bold hover:bg-[#0055CC]"
                  >
                    Add to Live Orders
                  </button>
                </div>
              </form>
          </div>
        )}

        {/* Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          {(
            [
              { id: 'active', label: `Active (${counts.active})` },
              { id: 'pending', label: `New (${counts.pending})` },
              { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
              { id: 'completed', label: `Billed (${counts.completed})` },
              { id: 'all', label: `All (${orders.length})` },
            ] as Array<{ id: OrderFilter; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                filter === f.id
                  ? 'border-[#006AFF] bg-[#006AFF] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <section className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <BellRing className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-800">
            {filter === 'active' ? 'No active orders right now' : 'No matching orders'}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Orders placed from your Table QR Menu appear here automatically, or tap &quot;+ Add /
            Paste WhatsApp Order&quot; to log an order received on WhatsApp.
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => {
            const isPending = order.status === 'pending';
            const isConfirmed = order.status === 'confirmed';
            const isCompleted = order.status === 'completed';

            return (
              <article
                key={order.id}
                className={`rounded-2xl bg-white border p-4 sm:p-5 space-y-3.5 ${
                  isPending
                    ? 'border-[#006AFF]/40 shadow-xs'
                    : isConfirmed
                    ? 'border-amber-300'
                    : 'border-slate-200'
                }`}
              >
                {/* Order Top Row */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-sm font-bold text-slate-900">
                        {order.orderNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          isPending
                            ? 'bg-blue-50 text-[#006AFF] border border-blue-200'
                            : isConfirmed
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {isPending ? 'New Order' : isConfirmed ? 'Confirmed' : 'Billed'}
                      </span>
                      {order.tableName && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-bold">
                          Table: {order.tableName}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(order.createdAt).toLocaleString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-lg font-bold text-[#006AFF]">
                      {sym}
                      {order.total.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteOrder(order.id)}
                      aria-label="Delete order"
                      title="Delete order"
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Customer Details */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span>{order.customerName}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-num text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{order.customerPhone}</span>
                  </span>
                  {order.tableName && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#006AFF]">
                      <Utensils className="w-3.5 h-3.5" />
                      <span>{order.tableName}</span>
                    </span>
                  )}
                </div>

                {/* Items List */}
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl px-3.5">
                  {order.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-slate-800">
                        <span className="font-mono-num font-bold">{it.qty}×</span> {it.name}
                        {it.variant ? ` (${it.variant})` : ''}
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900">
                        {sym}
                        {(it.price * it.qty).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.note && (
                  <div className="text-xs text-slate-600 bg-amber-50/60 border border-amber-200/70 rounded-lg px-3 py-2">
                    <span className="font-semibold text-slate-800">Note:</span> {order.note}
                  </div>
                )}

                {/* Order Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {isPending && (
                    <button
                      type="button"
                      onClick={() => onConfirmOrder(order.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4 text-amber-700" />
                      <span>Confirm Order</span>
                    </button>
                  )}

                  {!isCompleted && (
                    <button
                      type="button"
                      onClick={() => onCreateBillFromOrder(order)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-bold hover:bg-[#0055CC] inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Receipt className="w-4 h-4" />
                      <span>Convert to Bill</span>
                    </button>
                  )}

                  <a
                    href={buildCustomerWhatsAppReply(order)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-emerald-700 text-xs font-semibold hover:bg-emerald-50 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Customer</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
