import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  MessageCircle,
  CheckCircle2,
  BellRing,
  Calendar,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ShopProfile, UdhaarEntry } from '../types';
import { getCountryByCode } from '../data/countries';
import {
  formatWhatsAppUdhaarReminderUrl,
  getCreditBookLabel,
  getTodayDateKey,
} from '../utils/storage';

interface UdhaarTabProps {
  profile: ShopProfile;
  entries: UdhaarEntry[];
  onSaveEntries: (next: UdhaarEntry[]) => void;
}

export const UdhaarTab: React.FC<UdhaarTabProps> = ({
  profile,
  entries,
  onSaveEntries,
}) => {
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;
  const todayKey = getTodayDateKey();
  const isBengali = profile.language === 'bn';
  const creditLabel = getCreditBookLabel(country.code);

  const [showAddForm, setShowAddForm] = useState(entries.length === 0);
  const [filter, setFilter] = useState<'unpaid' | 'due' | 'settled' | 'all'>('unpaid');
  const [search, setSearch] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [totalBillInput, setTotalBillInput] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('0');
  const [dueDate, setDueDate] = useState(todayKey);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const parsedTotal = Math.max(0, Number(totalBillInput) || 0);
  const parsedPaid = Math.max(0, Math.min(parsedTotal, Number(paidAmountInput) || 0));
  const calculatedDue = Math.max(0, parsedTotal - parsedPaid);

  const dueTodayOrOverdue = useMemo(
    () => entries.filter((e) => e.status === 'unpaid' && e.dueAmount > 0 && e.dueDate <= todayKey),
    [entries, todayKey]
  );

  const totalPendingDue = useMemo(
    () =>
      entries
        .filter((e) => e.status === 'unpaid')
        .reduce((sum, e) => sum + e.dueAmount, 0),
    [entries]
  );

  const settledCount = useMemo(
    () => entries.filter((e) => e.status === 'settled').length,
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === 'unpaid' && e.status !== 'unpaid') return false;
      if (filter === 'due' && !(e.status === 'unpaid' && e.dueDate <= todayKey)) return false;
      if (filter === 'settled' && e.status !== 'settled') return false;
      if (q) {
        return (
          e.customerName.toLowerCase().includes(q) ||
          e.customerPhone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [entries, filter, search, todayKey]);

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();

    if (!cleanName) {
      setFormError('Please enter customer name.');
      return;
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 6) {
      setFormError('Please enter a valid phone / WhatsApp number.');
      return;
    }
    if (parsedTotal <= 0) {
      setFormError('Please enter a Total Bill amount greater than 0.');
      return;
    }
    if (!dueDate) {
      setFormError('Please select a due date.');
      return;
    }

    const isAlreadySettled = calculatedDue <= 0;
    const newEntry: UdhaarEntry = {
      id: `udhaar-${Date.now()}`,
      customerName: cleanName,
      customerPhone: cleanPhone,
      totalBill: parsedTotal,
      paidAmount: parsedPaid,
      dueAmount: calculatedDue,
      dueDate,
      note: note.trim() || undefined,
      status: isAlreadySettled ? 'settled' : 'unpaid',
      createdAt: Date.now(),
      settledAt: isAlreadySettled ? Date.now() : undefined,
    };

    onSaveEntries([newEntry, ...entries]);
    setCustomerName('');
    setCustomerPhone('');
    setTotalBillInput('');
    setPaidAmountInput('0');
    setDueDate(todayKey);
    setNote('');
    setFormError('');
    setShowAddForm(false);
  };

  const handleMarkSettled = (id: string) => {
    const next = entries.map((e) =>
      e.id === id
        ? {
            ...e,
            paidAmount: e.totalBill,
            dueAmount: 0,
            status: 'settled' as const,
            settledAt: Date.now(),
          }
        : e
    );
    onSaveEntries(next);
  };

  const handleDeleteEntry = (id: string) => {
    onSaveEntries(entries.filter((e) => e.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Header + Summary Cards */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#006AFF]/10 text-[#006AFF] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBengali ? 'বাকি খাতা / Credit Book' : `${creditLabel} Book`}
            </h1>
            <p className="text-xs text-slate-500">
              Offline customer due ledger with WhatsApp due-date reminders
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setShowAddForm((v) => !v);
          }}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-bold hover:bg-[#0055CC] inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAddForm ? 'Close Form' : `+ Add ${creditLabel}`}</span>
        </button>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-xs font-semibold text-slate-500">Total Remaining Due</span>
          <div className="font-mono-num text-2xl font-bold text-[#006AFF]">
            {sym}
            {totalPendingDue.toFixed(2)}
          </div>
        </div>

        <div
          className={`rounded-2xl border p-4 space-y-1 ${
            dueTodayOrOverdue.length > 0
              ? 'bg-amber-50 border-amber-200'
              : 'bg-white border-slate-200'
          }`}
        >
          <span className="text-xs font-semibold text-slate-600">Due Today / Overdue</span>
          <div
            className={`font-mono-num text-2xl font-bold ${
              dueTodayOrOverdue.length > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {dueTodayOrOverdue.length} customer{dueTodayOrOverdue.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-xs font-semibold text-slate-500">Paid / Settled</span>
          <div className="font-mono-num text-2xl font-bold text-emerald-700">{settledCount}</div>
        </div>
      </div>

      {/* Add Credit / Udhaar Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddEntry}
          className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">New {creditLabel} Entry</h2>
          </div>

          {formError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Amit Das"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number ({country.dialCode}) *
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder={`${country.dialCode} 9876543210`}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Due Date *
              </label>
              <div className="relative flex items-center">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Total Bill ({sym}) *
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={totalBillInput}
                onChange={(e) => setTotalBillInput(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono-num text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Paid Amount ({sym})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={paidAmountInput}
                onChange={(e) => setPaidAmountInput(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono-num text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Remaining Due (Auto-Calculated)
              </label>
              <div className="min-h-[44px] rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 flex items-center justify-between font-mono-num text-base font-bold text-[#006AFF]">
                <span>Due:</span>
                <span>
                  {sym}
                  {calculatedDue.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Note (Optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Monthly groceries or Party catering balance"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 whitespace-nowrap"
            >
              Save {creditLabel} Entry
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'unpaid', label: 'Pending Due' },
                { id: 'due', label: `Due Today / Overdue (${dueTodayOrOverdue.length})` },
                { id: 'settled', label: 'Paid / Settled' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  filter === tab.id
                    ? 'border-[#006AFF] bg-[#006AFF] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or phone..."
              className="w-full min-h-[38px] rounded-xl border border-slate-200 pl-9 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#006AFF]"
            />
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {entries.length === 0
              ? `No ${creditLabel.toLowerCase()} entries recorded yet. Tap "+ Add ${creditLabel}" to save one.`
              : `No matching ${creditLabel.toLowerCase()} entries in this view.`}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredEntries.map((entry) => {
              const isSettled = entry.status === 'settled';
              const isOverdue = !isSettled && entry.dueDate < todayKey;
              const isDueToday = !isSettled && entry.dueDate === todayKey;

              return (
                <div
                  key={entry.id}
                  className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    isDueToday || isOverdue ? 'bg-amber-50/40' : ''
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{entry.customerName}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono-num text-xs font-medium text-slate-600">
                        {entry.customerPhone}
                      </span>
                      {isSettled ? (
                        <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Paid / Settled</span>
                        </span>
                      ) : isOverdue ? (
                        <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1">
                          <BellRing className="w-3.5 h-3.5" />
                          <span>Overdue ({entry.dueDate})</span>
                        </span>
                      ) : isDueToday ? (
                        <span className="text-xs font-bold text-amber-700 inline-flex items-center gap-1">
                          <BellRing className="w-3.5 h-3.5" />
                          <span>Due Today ({entry.dueDate})</span>
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">
                          Due: {entry.dueDate}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono-num">
                      <span>
                        Total: {sym}
                        {entry.totalBill.toFixed(2)}
                      </span>
                      <span>·</span>
                      <span>
                        Paid: {sym}
                        {entry.paidAmount.toFixed(2)}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-bold ${
                          isSettled ? 'text-emerald-700' : 'text-[#006AFF]'
                        }`}
                      >
                        Due: {sym}
                        {entry.dueAmount.toFixed(2)}
                      </span>
                    </div>

                    {entry.note && <div className="text-xs text-slate-500">{entry.note}</div>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isSettled && (
                      <>
                        <a
                          href={formatWhatsAppUdhaarReminderUrl(entry, profile)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Send WhatsApp Reminder</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => handleMarkSettled(entry.id)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-bold hover:bg-[#0055CC] inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Paid / Settled</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      aria-label={`Delete ${entry.customerName}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
