import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  Image as ImageIcon,
  Download,
  Share2,
  X,
  CheckCircle2,
  ClipboardList,
  Receipt,
  Calendar,
  FileDown,
  FileSpreadsheet,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { Bill, CustomerOrder, ShopProfile, UdhaarEntry } from '../types';
import { getCountryByCode } from '../data/countries';
import { t } from '../data/translations';
import {
  formatWhatsAppBillUrl,
  formatWhatsAppOrderConfirmationUrl,
  getCreditBookLabel,
} from '../utils/storage';
import { generateReceiptPng, triggerReceiptDownload } from '../utils/receiptCanvas';
import { downloadSalesReportPdf } from '../utils/salesPdf';
import { downloadSalesCsv } from '../utils/salesCsv';

interface SalesTabProps {
  profile: ShopProfile;
  bills: Bill[];
  orders: CustomerOrder[];
  udhaarEntries: UdhaarEntry[];
  onToggleOrderStatus: (orderId: string) => void;
  onCreateBillFromOrder: (order: CustomerOrder) => void;
  onClearBillHistory: () => void;
}

function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toLocalMonthKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export const SalesTab: React.FC<SalesTabProps> = ({
  profile,
  bills,
  orders,
  udhaarEntries,
  onToggleOrderStatus,
  onCreateBillFromOrder,
  onClearBillHistory,
}) => {
  const lang = profile.language;
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;
  const creditLabel = getCreditBookLabel(country.code);

  const todayKey = toLocalDateKey(Date.now());
  const currentMonthKey = toLocalMonthKey(Date.now());

  const [filterMode, setFilterMode] = useState<'date' | 'month' | 'all'>('date');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

  const [receiptModal, setReceiptModal] = useState<{
    bill: Bill;
    dataUrl: string;
    file: File;
    waUrl: string;
  } | null>(null);
  const [loadingBillId, setLoadingBillId] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState('');

  const requiredConfirmPhrase = profile.shopName.trim() || 'CLEAR';
  const isClearConfirmMatched = clearConfirmText.trim() === requiredConfirmPhrase;

  const stats = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfToday - now.getDay() * 24 * 60 * 60 * 1000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const calc = (list: Bill[]) => ({
      amount: list.reduce((s, b) => s + b.total, 0),
      count: list.length,
    });

    return {
      today: calc(bills.filter((b) => b.createdAt >= startOfToday)),
      week: calc(bills.filter((b) => b.createdAt >= startOfWeek)),
      month: calc(bills.filter((b) => b.createdAt >= startOfMonth)),
      total: calc(bills),
    };
  }, [bills]);

  const cards = [
    { label: t(lang, 'todaySale'), data: stats.today, accent: true },
    { label: t(lang, 'thisWeek'), data: stats.week, accent: false },
    { label: t(lang, 'thisMonth'), data: stats.month, accent: false },
    { label: t(lang, 'totalSale'), data: stats.total, accent: false },
  ];

  const filteredBills = useMemo(() => {
    if (filterMode === 'all') return bills;
    if (filterMode === 'month') {
      return bills.filter((b) => toLocalMonthKey(b.createdAt) === selectedMonth);
    }
    return bills.filter((b) => toLocalDateKey(b.createdAt) === selectedDate);
  }, [bills, filterMode, selectedDate, selectedMonth]);

  const filteredOrders = useMemo(() => {
    if (filterMode === 'all') return orders;
    if (filterMode === 'month') {
      return orders.filter((o) => toLocalMonthKey(o.createdAt) === selectedMonth);
    }
    return orders.filter((o) => toLocalDateKey(o.createdAt) === selectedDate);
  }, [orders, filterMode, selectedDate, selectedMonth]);

  const filteredUdhaar = useMemo(() => {
    if (filterMode === 'all') return udhaarEntries;
    if (filterMode === 'month') {
      return udhaarEntries.filter((u) => toLocalMonthKey(u.createdAt) === selectedMonth);
    }
    return udhaarEntries.filter((u) => toLocalDateKey(u.createdAt) === selectedDate);
  }, [udhaarEntries, filterMode, selectedDate, selectedMonth]);

  const cashOnlineCollected = useMemo(() => {
    const billsCollected = filteredBills.reduce((s, b) => s + b.total, 0);
    const creditPaidCollected = filteredUdhaar.reduce((s, u) => s + u.paidAmount, 0);
    return billsCollected + creditPaidCollected;
  }, [filteredBills, filteredUdhaar]);

  const creditDueTotal = useMemo(
    () =>
      filteredUdhaar
        .filter((u) => u.status === 'unpaid')
        .reduce((s, u) => s + u.dueAmount, 0),
    [filteredUdhaar]
  );

  const filteredSalesTotal = useMemo(() => {
    const pendingQrSum = filteredOrders
      .filter((o) => o.status !== 'completed')
      .reduce((s, o) => s + o.total, 0);
    return cashOnlineCollected + creditDueTotal + pendingQrSum;
  }, [cashOnlineCollected, creditDueTotal, filteredOrders]);

  const filteredTotalCount = useMemo(() => {
    const pendingQrCount = filteredOrders.filter((o) => o.status !== 'completed').length;
    return filteredBills.length + pendingQrCount;
  }, [filteredBills, filteredOrders]);

  const filterTitle = useMemo(() => {
    if (filterMode === 'all') return 'All Bills';
    if (filterMode === 'month') return `Month (${selectedMonth})`;
    if (selectedDate === todayKey) return `Today (${selectedDate})`;
    return selectedDate;
  }, [filterMode, selectedDate, selectedMonth, todayKey]);

  const handleDownloadSalesPdf = () => {
    const useFiltered =
      filterMode !== 'all' && (filteredBills.length > 0 || filteredOrders.length > 0);
    const exportBills = useFiltered ? filteredBills : bills;
    const exportOrders = useFiltered ? filteredOrders : orders;
    const label = useFiltered ? filterTitle : 'All Bills';
    const suffix = useFiltered
      ? filterMode === 'month'
        ? selectedMonth
        : selectedDate
      : `all-${todayKey}`;
    downloadSalesReportPdf(profile, exportBills, exportOrders, label, suffix);
  };

  const handleExportSalesCsv = () => {
    const useFiltered =
      filterMode !== 'all' &&
      (filteredBills.length > 0 || filteredOrders.length > 0 || filteredUdhaar.length > 0);
    const exportBills = useFiltered ? filteredBills : bills;
    const exportOrders = useFiltered ? filteredOrders : orders;
    const exportUdhaar = useFiltered ? filteredUdhaar : udhaarEntries;
    const suffix = useFiltered
      ? filterMode === 'month'
        ? selectedMonth
        : selectedDate
      : `all-${todayKey}`;
    downloadSalesCsv(profile, exportBills, exportOrders, exportUdhaar, suffix);
  };

  const handleDownloadFullPdf = () => {
    const timestamps = [
      ...bills.map((b) => b.createdAt),
      ...orders.map((o) => o.createdAt),
    ];
    let rangeLabel = 'All Bills';
    if (timestamps.length > 0) {
      const minDate = toLocalDateKey(Math.min(...timestamps));
      const maxDate = toLocalDateKey(Math.max(...timestamps));
      rangeLabel = minDate === maxDate ? minDate : `${minDate} to ${maxDate}`;
    }
    downloadSalesReportPdf(profile, bills, orders, rangeLabel, `all-${todayKey}`);
  };

  const handleOpenReceipt = async (bill: Bill) => {
    setLoadingBillId(bill.id);
    try {
      const generated = await generateReceiptPng(profile, bill);
      setReceiptModal({
        bill,
        dataUrl: generated.dataUrl,
        file: generated.file,
        waUrl: formatWhatsAppBillUrl(bill.customerPhone, profile, bill),
      });
    } finally {
      setLoadingBillId(null);
    }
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
        });
      } catch {
        // Cancelled after download
      }
    }
  };

  const pendingOrdersCount = filteredOrders.filter((o) => o.status !== 'completed').length;

  return (
    <div className="space-y-6">
      {/* 4 Big Clear Sales Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-3"
          >
            <span className="text-xs font-semibold text-slate-500">{card.label}</span>
            <div
              className={`font-mono-num text-2xl sm:text-3xl font-bold tracking-tight ${
                card.accent ? 'text-[#006AFF]' : 'text-slate-900'
              }`}
            >
              {sym}
              {card.data.amount.toFixed(2)}
            </div>
            <span className="text-xs text-slate-400 font-mono-num">
              {card.data.count} {t(lang, 'billsCount')}
            </span>
          </div>
        ))}
      </div>

      {/* Date & Month Filter + PDF Download & Clear History Actions */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Date Picker, Month Picker & Quick Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="date"
                aria-label="Filter by date"
                value={selectedDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setSelectedDate(e.target.value);
                  setFilterMode('date');
                }}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <input
              type="month"
              aria-label="Filter by month"
              value={selectedMonth}
              onChange={(e) => {
                if (!e.target.value) return;
                setSelectedMonth(e.target.value);
                setFilterMode('month');
              }}
              className={`min-h-[42px] rounded-xl border px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#006AFF] ${
                filterMode === 'month'
                  ? 'border-[#006AFF] bg-[#006AFF]/5 text-[#006AFF]'
                  : 'border-slate-200 bg-white text-slate-800'
              }`}
            />

            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayKey);
                setSelectedMonth(currentMonthKey);
                setFilterMode('date');
              }}
              className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                filterMode === 'date' && selectedDate === todayKey
                  ? 'border-[#006AFF] bg-[#006AFF] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                filterMode === 'all'
                  ? 'border-[#006AFF] bg-[#006AFF] text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              All Bills
            </button>
          </div>

          {/* PDF Download, CSV Export & Clear Bill History */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportSalesCsv}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Sales CSV (Excel)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSalesPdf}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>Download Sales PDF</span>
            </button>

            <button
              type="button"
              disabled={bills.length === 0 && orders.length === 0}
              onClick={() => {
                setClearConfirmText('');
                setShowClearConfirm(true);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Bill History</span>
            </button>
          </div>
        </div>

        {/* Daily Summary: Total Sales, Cash/Online Collected, Credit Due */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">
              Total Sales · {filterTitle}
            </div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-[#006AFF] mt-1">
              {sym}
              {filteredSalesTotal.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 font-mono-num mt-0.5">
              {filteredTotalCount} bill{filteredTotalCount === 1 ? '' : 's'}/order{filteredTotalCount === 1 ? '' : 's'}
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-3.5">
            <div className="text-[11px] font-semibold text-emerald-800">
              Cash / Online Collected
            </div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-emerald-700 mt-1">
              {sym}
              {cashOnlineCollected.toFixed(2)}
            </div>
            <div className="text-[11px] text-emerald-700/80 mt-0.5">Paid bills &amp; advances</div>
          </div>

          <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-3.5">
            <div className="text-[11px] font-semibold text-amber-900">
              {creditLabel} Due
            </div>
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-amber-700 mt-1">
              {sym}
              {creditDueTotal.toFixed(2)}
            </div>
            <div className="text-[11px] text-amber-800/80 mt-0.5">
              Unpaid {creditLabel.toLowerCase()} entries
            </div>
          </div>
        </div>
      </section>

      {/* Filtered Customer QR Orders */}
      {filteredOrders.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#006AFF]" />
              <h2 className="text-base font-bold text-slate-900">
                QR Customer Orders · {filterTitle}
              </h2>
            </div>
            <span className="text-xs font-mono-num text-slate-500">
              {pendingOrdersCount} pending · {filteredOrders.length} total
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredOrders.map((order) => {
              const isDone = order.status === 'completed';
              const waCustomerUrl = formatWhatsAppOrderConfirmationUrl(order, profile);

              return (
                <div
                  key={order.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                      <span className="font-mono-num">{order.orderNumber}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-normal text-slate-500">
                        {new Date(order.createdAt).toLocaleString()}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span>{order.customerName}</span>
                      <span className="font-mono-num text-xs font-medium text-slate-500">
                        {order.customerPhone}
                      </span>
                      {order.tableName && (
                        <span className="text-xs font-semibold text-[#006AFF]">
                          · {order.tableName}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      {order.items
                        .map((it) => `${it.qty}x ${it.name}${it.variant ? ` (${it.variant})` : ''}`)
                        .join(', ')}
                    </div>
                    {order.note && (
                      <div className="text-xs text-slate-500">Note: {order.note}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="font-mono-num text-base font-bold text-slate-900 mr-2">
                      {sym}
                      {order.total.toFixed(2)}
                    </span>

                    {!isDone && (
                      <button
                        type="button"
                        onClick={() => onCreateBillFromOrder(order)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#006AFF] text-xs font-semibold text-white hover:bg-[#0055CC] inline-flex items-center gap-1.5"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Confirm Order / Generate Bill</span>
                      </button>
                    )}

                    <a
                      href={waCustomerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => onToggleOrderStatus(order.id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isDone ? 'Completed' : 'Mark Done'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Date-Filtered Bills Ledger */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {t(lang, 'recentBills')} · {filterTitle}
          </h2>
          <span className="text-xs text-slate-500 font-mono-num">
            {filteredBills.length} {t(lang, 'billsCount')}
          </span>
        </div>

        {filteredBills.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {bills.length === 0
              ? t(lang, 'noBillsYet')
              : `No bills recorded on ${filterTitle}.`}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredBills.map((bill) => {
              const customerInfo = [bill.customerName, bill.customerPhone]
                .filter(Boolean)
                .join(' · ');

              return (
                <div
                  key={bill.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                      <span className="font-mono-num">{bill.billNumber}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs font-normal text-slate-500">
                        {new Date(bill.createdAt).toLocaleString()}
                      </span>
                      {customerInfo && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs font-medium text-slate-600">{customerInfo}</span>
                        </>
                      )}
                    </div>
                    <div className="text-xs text-slate-600">
                      {bill.items
                        .map(
                          (it) =>
                            `${it.qty}x ${it.name}${
                              it.variantLabel && it.variantLabel !== '1 Pc'
                                ? ` (${it.variantLabel})`
                                : ''
                            }`
                        )
                        .join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <span className="font-mono-num text-base font-bold text-slate-900 mr-1">
                      {sym}
                      {bill.total.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenReceipt(bill)}
                      disabled={loadingBillId === bill.id}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#006AFF]" />
                      <span>{loadingBillId === bill.id ? 'Rendering...' : 'Receipt PNG'}</span>
                    </button>
                    <a
                      href={formatWhatsAppBillUrl(bill.customerPhone, profile, bill)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Strict Double-Lock Clear Bill History Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Clear Bill History?</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Please download your Sales PDF first so you keep a permanent record on your phone.
                  Clearing will permanently remove all saved bills and QR order history, while
                  keeping your Shop Profile and Menu Items completely intact.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadFullPdf}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 inline-flex items-center justify-center gap-2"
            >
              <FileDown className="w-4 h-4 text-[#006AFF]" />
              <span>Download Sales PDF First</span>
            </button>

            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 space-y-2">
              <label
                htmlFor="clear-history-confirm-input"
                className="block text-xs font-semibold text-red-900 leading-relaxed"
              >
                To prevent accidental deletion, type your exact{' '}
                {profile.shopName.trim() ? 'Shop Name' : 'confirmation word'}:{' '}
                <span className="font-mono-num font-bold bg-white border border-red-200 px-1.5 py-0.5 rounded text-red-700 select-all">
                  {requiredConfirmPhrase}
                </span>
              </label>
              <input
                id="clear-history-confirm-input"
                type="text"
                autoFocus
                autoComplete="off"
                value={clearConfirmText}
                onChange={(e) => setClearConfirmText(e.target.value)}
                placeholder={`Type "${requiredConfirmPhrase}" here`}
                className="w-full min-h-[44px] rounded-xl border border-red-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setClearConfirmText('');
                  setShowClearConfirm(false);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!isClearConfirmMatched}
                onClick={() => {
                  if (!isClearConfirmMatched) return;
                  setClearConfirmText('');
                  setShowClearConfirm(false);
                  onClearBillHistory();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              >
                Confirm &amp; Clear History
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Image Preview Modal */}
      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Receipt {receiptModal.bill.billNumber}
              </h3>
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
