import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  EyeOff,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  Search,
  Settings,
  Store,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AdminSubscriptionRecord, WithdrawalRequest } from '../types';
import {
  exportAdminLedgerJson,
  generateReferralCode,
  getAdminLedgerSync,
  getAdminPin,
  getAllUsers,
  getShopProfile,
  getTodayDateKey,
  getWithdrawals,
  loadAdminLedger,
  parseAdminBackupJson,
  parseAdminWhatsAppImport,
  saveAdminLedger,
  saveAdminPin,
  saveWithdrawals,
} from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

type AdminTab = 'overview' | 'subscribers' | 'payouts' | 'settings';

interface MasterAdminAppProps {
  adminEmail: string;
  isUnlocked: boolean;
  onUnlock: () => void;
  onPreviewShopPos: () => void;
  onSignOut: () => void;
}

export const MasterAdminApp: React.FC<MasterAdminAppProps> = ({
  adminEmail,
  isUnlocked,
  onUnlock,
  onPreviewShopPos,
  onSignOut,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [ledger, setLedger] = useState<AdminSubscriptionRecord[]>(() => getAdminLedgerSync());
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>(() => getWithdrawals());

  // Tab 1: Overview & Import
  const [waImportText, setWaImportText] = useState('');
  const [importStatus, setImportStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [showManualForm, setShowManualForm] = useState(false);
  const [formUserName, setFormUserName] = useState('');
  const [formUserEmail, setFormUserEmail] = useState('');
  const [formDate, setFormDate] = useState(() => getTodayDateKey());
  const [formSubAmt, setFormSubAmt] = useState('299');
  const [formRefCode, setFormRefCode] = useState('');
  const [formBonus, setFormBonus] = useState('50');
  const [formUpiId, setFormUpiId] = useState('');
  const [formStatus, setFormStatus] = useState<'Pending' | 'Paid'>('Pending');

  // Tab 2: Subscribers search
  const [subscriberSearch, setSubscriberSearch] = useState('');

  // Tab 3: Payouts copy state
  const [copiedUpiId, setCopiedUpiId] = useState<string | null>(null);

  // Tab 4: Settings (Backup + PIN Change)
  const [backupNotice, setBackupNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinUpdateMsg, setPinUpdateMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!isUnlocked) return;
    let cancelled = false;
    void loadAdminLedger().then((records) => {
      if (!cancelled) {
        setLedger(records);
      }
    });
    setWithdrawals(getWithdrawals());
    return () => {
      cancelled = true;
    };
  }, [isUnlocked]);

  const subscriberCards = useMemo(() => {
    const localProfiles = getAllUsers().map((u) => ({
      user: u,
      shop: getShopProfile(u.email),
    }));

    const seenEmails = new Set(ledger.map((r) => r.userEmail.toLowerCase()));
    const merged: AdminSubscriptionRecord[] = [...ledger];

    for (const { user, shop } of localProfiles) {
      const email = user.email.toLowerCase();
      if (email === adminEmail.toLowerCase() || seenEmails.has(email)) continue;
      seenEmails.add(email);
      merged.push({
        id: `local-${email}`,
        userName: shop?.ownerName || shop?.shopName || user.name,
        userEmail: email,
        date: new Date(user.createdAt).toISOString().slice(0, 10),
        subscriptionAmount: shop?.subscriptionActive ? 299 : 0,
        referredByCode: shop?.referredBy || '—',
        referralBonus: shop?.referredBy ? 50 : 0,
        withdrawalStatus: 'Pending',
        source: 'local',
        createdAt: user.createdAt,
      });
    }

    return merged
      .map((rec) => {
        const profile = getShopProfile(rec.userEmail);
        const ownCode = profile?.referralCode || generateReferralCode(rec.userEmail);
        const referralsByCode = merged.filter(
          (other) =>
            other.referredByCode &&
            other.referredByCode !== '—' &&
            other.referredByCode.toUpperCase() === ownCode.toUpperCase()
        ).length;
        const totalReferrals = Math.max(referralsByCode, profile?.referralCount || 0);
        const bonusEarned = totalReferrals > 0 ? totalReferrals * 50 : rec.referralBonus || 0;

        return {
          ...rec,
          ownCode,
          totalReferrals,
          bonusEarned,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [ledger, adminEmail]);

  const payoutItems = useMemo(() => {
    const list = [...withdrawals];
    const existingKeys = new Set(
      list.map((w) => `${w.userEmail.toLowerCase()}__${w.upiId.toLowerCase()}__${w.amount}`)
    );

    for (const rec of ledger) {
      if (!rec.upiId) continue;
      const amt = rec.referralBonus > 0 ? rec.referralBonus : 50;
      const key = `${rec.userEmail.toLowerCase()}__${rec.upiId.toLowerCase()}__${amt}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      list.push({
        id: `ledger-wd-${rec.id}`,
        userEmail: rec.userEmail,
        shopName: rec.userName,
        upiId: rec.upiId,
        amount: amt,
        status: rec.withdrawalStatus === 'Paid' ? 'approved' : 'pending',
        createdAt: rec.createdAt,
      });
    }

    return list
      .map((w) => {
        const profile = getShopProfile(w.userEmail);
        const referralCode = profile?.referralCode || generateReferralCode(w.userEmail);
        return {
          ...w,
          referralCode,
          isPaid: w.status === 'approved',
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [withdrawals, ledger]);

  const summary = useMemo(() => {
    const totalSubscribers = subscriberCards.length;
    const totalRevenue = subscriberCards.reduce(
      (sum, r) => sum + (Number(r.subscriptionAmount) || 0),
      0
    );
    const pendingPayoutItems = payoutItems.filter((p) => !p.isPaid && p.status !== 'rejected');
    const pendingPayouts = pendingPayoutItems.reduce(
      (sum, p) => sum + (Number(p.amount) || 0),
      0
    );
    return {
      totalSubscribers,
      totalRevenue,
      pendingPayouts,
      pendingCount: pendingPayoutItems.length,
    };
  }, [subscriberCards, payoutItems]);

  const filteredSubscribers = useMemo(() => {
    const q = subscriberSearch.trim().toLowerCase();
    if (!q) return subscriberCards;
    return subscriberCards.filter(
      (s) =>
        s.userName.toLowerCase().includes(q) ||
        s.userEmail.toLowerCase().includes(q) ||
        s.ownCode.toLowerCase().includes(q) ||
        (s.referredByCode || '').toLowerCase().includes(q)
    );
  }, [subscriberCards, subscriberSearch]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === getAdminPin()) {
      setPinError('');
      setPinInput('');
      onUnlock();
    } else {
      setPinError('Incorrect 6-digit Admin PIN.');
    }
  };

  const handleImportWhatsApp = () => {
    const parsed = parseAdminWhatsAppImport(waImportText);
    if (!parsed) {
      setImportStatus({
        type: 'err',
        text: 'Could not read WhatsApp report. Paste text with Gmail, Referral Code (BIZQ...), Amount, or UPI ID.',
      });
      return;
    }

    const updatedLedger = [parsed, ...ledger];
    setLedger(updatedLedger);
    saveAdminLedger(updatedLedger);

    if (parsed.upiId) {
      const wd: WithdrawalRequest = {
        id: `wd-${Date.now()}`,
        userEmail: parsed.userEmail,
        shopName: parsed.userName,
        upiId: parsed.upiId,
        amount: parsed.referralBonus > 0 ? parsed.referralBonus : 50,
        status: 'pending',
        createdAt: Date.now(),
      };
      const updatedWd = [wd, ...withdrawals];
      setWithdrawals(updatedWd);
      saveWithdrawals(updatedWd);
    }

    setWaImportText('');
    setImportStatus({
      type: 'ok',
      text: `Logged ${parsed.userEmail}${
        parsed.upiId ? ` · UPI ${parsed.upiId} added to Payouts` : ''
      }.`,
    });
  };

  const handleAddManualRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = formUserEmail.trim().toLowerCase();
    const cleanName = formUserName.trim() || cleanEmail.split('@')[0] || 'Subscriber';
    if (!cleanEmail) return;

    const cleanUpi = formUpiId.trim() || undefined;
    const bonusAmt = Math.max(0, Number(formBonus) || 0);

    const record: AdminSubscriptionRecord = {
      id: `adm-${Date.now()}`,
      userName: cleanName,
      userEmail: cleanEmail,
      date: formDate || getTodayDateKey(),
      subscriptionAmount: Math.max(0, Number(formSubAmt) || 0),
      referredByCode: formRefCode.trim().toUpperCase() || '—',
      referralBonus: bonusAmt,
      upiId: cleanUpi,
      withdrawalStatus: formStatus,
      source: 'manual',
      createdAt: Date.now(),
    };

    const updatedLedger = [record, ...ledger];
    setLedger(updatedLedger);
    saveAdminLedger(updatedLedger);

    if (cleanUpi) {
      const wd: WithdrawalRequest = {
        id: `wd-${Date.now()}`,
        userEmail: cleanEmail,
        shopName: cleanName,
        upiId: cleanUpi,
        amount: bonusAmt > 0 ? bonusAmt : 50,
        status: formStatus === 'Paid' ? 'approved' : 'pending',
        createdAt: Date.now(),
        processedAt: formStatus === 'Paid' ? Date.now() : undefined,
      };
      const updatedWd = [wd, ...withdrawals];
      setWithdrawals(updatedWd);
      saveWithdrawals(updatedWd);
    }

    setFormUserName('');
    setFormUserEmail('');
    setFormRefCode('');
    setFormUpiId('');
    setFormSubAmt('299');
    setFormBonus('50');
    setFormStatus('Pending');
    setShowManualForm(false);
    setImportStatus({ type: 'ok', text: `Added manual record for ${cleanEmail}.` });
  };

  const handleDeleteLedgerRecord = (id: string) => {
    if (id.startsWith('local-')) return;
    const updated = ledger.filter((r) => r.id !== id);
    setLedger(updated);
    saveAdminLedger(updated);
  };

  const handleTogglePayoutPaid = (item: (typeof payoutItems)[number]) => {
    const nextPaid = !item.isPaid;

    if (!item.id.startsWith('ledger-wd-')) {
      const updatedWd = withdrawals.map((w) =>
        w.id === item.id
          ? {
              ...w,
              status: nextPaid ? ('approved' as const) : ('pending' as const),
              processedAt: nextPaid ? Date.now() : undefined,
            }
          : w
      );
      setWithdrawals(updatedWd);
      saveWithdrawals(updatedWd);
    }

    const targetLedgerId = item.id.startsWith('ledger-wd-')
      ? item.id.replace(/^ledger-wd-/, '')
      : null;
    const updatedLedger = ledger.map((r) => {
      const matchesId = targetLedgerId ? r.id === targetLedgerId : false;
      const matchesEmailUpi =
        r.userEmail.toLowerCase() === item.userEmail.toLowerCase() &&
        (r.upiId || '').toLowerCase() === item.upiId.toLowerCase();
      if (matchesId || matchesEmailUpi) {
        return {
          ...r,
          withdrawalStatus: nextPaid ? ('Paid' as const) : ('Pending' as const),
        };
      }
      return r;
    });
    setLedger(updatedLedger);
    saveAdminLedger(updatedLedger);
  };

  const handleCopyUpi = async (upiId: string) => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpiId(upiId);
      setTimeout(() => setCopiedUpiId(null), 1800);
    } catch {
      // Clipboard blocked cleanly
    }
  };

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAdminBackupJson(text);
      if (!parsed) {
        setBackupNotice({
          type: 'err',
          text: 'Invalid backup JSON file. Export a backup from Settings first.',
        });
        return;
      }
      setLedger(parsed.records);
      saveAdminLedger(parsed.records);
      setWithdrawals(parsed.withdrawals);
      saveWithdrawals(parsed.withdrawals);
      setBackupNotice({
        type: 'ok',
        text: `Restored ${parsed.records.length} subscriber records and ${parsed.withdrawals.length} UPI payout entries.`,
      });
    } catch {
      setBackupNotice({ type: 'err', text: 'Failed to read JSON backup file.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleUpdatePin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNew = newPin.trim();
    const cleanConfirm = confirmPin.trim();
    if (!/^\d{6}$/.test(cleanNew)) {
      setPinUpdateMsg({ type: 'err', text: 'PIN must be exactly 6 digits (0-9).' });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setPinUpdateMsg({ type: 'err', text: 'Confirmation PIN does not match.' });
      return;
    }
    if (saveAdminPin(cleanNew)) {
      setNewPin('');
      setConfirmPin('');
      setPinUpdateMsg({ type: 'ok', text: '6-digit Admin PIN updated successfully.' });
    } else {
      setPinUpdateMsg({ type: 'err', text: 'Unable to save new PIN.' });
    }
  };

  // Full-Screen 6-Digit Admin PIN Gate
  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
          <div className="text-sm sm:text-base font-bold text-slate-900 truncate">
            👑 BizQR POS — Master Admin Panel
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-600 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold text-slate-900">Master Admin PIN</h1>
                <p className="text-xs text-slate-500 truncate">{adminEmail}</p>
              </div>
            </div>

            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Enter 6-Digit Admin PIN
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (pinError) setPinError('');
                    }}
                    placeholder="••••••"
                    className="w-full min-h-[48px] rounded-xl border border-slate-200 px-4 pr-11 py-2.5 font-mono-num text-lg tracking-[0.35em] text-center text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {pinError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {pinError}
                </div>
              )}

              <button
                type="submit"
                disabled={pinInput.length !== 6}
                className="w-full min-h-[46px] rounded-xl bg-slate-900 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                Unlock Master Admin Panel
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const adminTabs: Array<{
    id: AdminTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'subscribers',
      label: 'Subscribers',
      icon: <Users className="w-5 h-5" />,
      badge: subscriberCards.length > 0 ? subscriberCards.length : undefined,
    },
    {
      id: 'payouts',
      label: 'Payouts',
      icon: <Wallet className="w-5 h-5" />,
      badge: summary.pendingCount > 0 ? summary.pendingCount : undefined,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-5 h-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col">
      {/* Dedicated Full-Screen Admin Top Bar (h-14) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="text-sm sm:text-base font-bold text-slate-900 truncate whitespace-nowrap">
            👑 BizQR POS — Master Admin Panel
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-600 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 space-y-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Summary Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1">
                <div className="text-xs font-semibold text-slate-500">Total Subscribers</div>
                <div className="font-mono-num text-3xl font-bold text-slate-900">
                  {summary.totalSubscribers}
                </div>
                <div className="text-xs text-slate-500">Tracked locally in Admin Ledger</div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1">
                <div className="text-xs font-semibold text-slate-500">Total Revenue</div>
                <div className="font-mono-num text-3xl font-bold text-[#006AFF]">
                  ₹{summary.totalRevenue.toFixed(0)}
                </div>
                <div className="text-xs text-slate-500">Cumulative recorded plans</div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1">
                <div className="text-xs font-semibold text-slate-500">Pending Payouts</div>
                <div className="font-mono-num text-3xl font-bold text-amber-700">
                  ₹{summary.pendingPayouts.toFixed(0)}
                </div>
                <div className="text-xs text-slate-500">
                  {summary.pendingCount} pending UPI request{summary.pendingCount === 1 ? '' : 's'}
                </div>
              </div>
            </section>

            {/* Quick Import from WhatsApp + Add Manual Record */}
            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ClipboardPaste className="w-5 h-5 text-[#006AFF]" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Quick Import from WhatsApp
                    </h2>
                    <p className="text-xs text-slate-500">
                      Paste any WhatsApp subscription, referral verification, or UPI payout report
                      to log it in 1 tap.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowManualForm((v) => !v)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  {showManualForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showManualForm ? 'Close Manual Form' : '+ Add Manual Record'}</span>
                </button>
              </div>

              <div className="flex flex-col md:flex-row gap-3">
                <textarea
                  rows={4}
                  value={waImportText}
                  onChange={(e) => {
                    setWaImportText(e.target.value);
                    if (importStatus) setImportStatus(null);
                  }}
                  placeholder="Paste incoming WhatsApp report here (e.g. New User Gmail, Subscription Plan, Referrer Code BIZQ0360, Withdrawal Amount, UPI ID)..."
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F7F8FA] px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />
                <button
                  type="button"
                  onClick={handleImportWhatsApp}
                  className="min-h-[48px] md:self-end px-6 py-3 rounded-xl bg-[#006AFF] text-white text-sm font-bold hover:bg-[#0055CC] whitespace-nowrap shrink-0 transition-colors"
                >
                  Log Report in 1 Tap
                </button>
              </div>

              {importStatus && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    importStatus.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {importStatus.text}
                </div>
              )}

              {showManualForm && (
                <form
                  onSubmit={handleAddManualRecord}
                  className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  <input
                    type="text"
                    required
                    value={formUserName}
                    onChange={(e) => setFormUserName(e.target.value)}
                    placeholder="User / Shop Name *"
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="email"
                    required
                    value={formUserEmail}
                    onChange={(e) => setFormUserEmail(e.target.value)}
                    placeholder="User Gmail *"
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="number"
                    min="0"
                    value={formSubAmt}
                    onChange={(e) => setFormSubAmt(e.target.value)}
                    placeholder="Plan Amount ₹ (299)"
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-mono-num text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="text"
                    value={formRefCode}
                    onChange={(e) => setFormRefCode(e.target.value)}
                    placeholder="Referred By (e.g. BIZQ0360)"
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-mono-num uppercase text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="number"
                    min="0"
                    value={formBonus}
                    onChange={(e) => setFormBonus(e.target.value)}
                    placeholder="Bonus ₹ (50)"
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-mono-num text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <input
                    type="text"
                    value={formUpiId}
                    onChange={(e) => setFormUpiId(e.target.value)}
                    placeholder="UPI ID (Optional)"
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                  <div className="flex gap-2">
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as 'Pending' | 'Paid')}
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                    </select>
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 whitespace-nowrap"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}

        {activeTab === 'subscribers' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-slate-900">Subscribers &amp; Referrals</h1>
                <p className="text-xs text-slate-500">
                  {filteredSubscribers.length} of {subscriberCards.length} accounts shown
                </p>
              </div>

              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={subscriberSearch}
                  onChange={(e) => setSubscriberSearch(e.target.value)}
                  placeholder="Search name, Gmail, or BIZQ code..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />
              </div>
            </div>

            {filteredSubscribers.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-bold text-slate-800">No matching subscribers</div>
                <p className="text-xs text-slate-500">
                  Import a WhatsApp message or add a manual record from the Overview tab.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredSubscribers.map((sub) => (
                  <article
                    key={sub.id}
                    className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-slate-900 truncate">
                          {sub.userName}
                        </h2>
                        <div className="text-xs text-slate-500 truncate">{sub.userEmail}</div>
                        <div className="text-xs text-slate-400 font-mono-num mt-1">
                          {sub.date} ·{' '}
                          {new Date(sub.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · Code: {sub.ownCode}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <div className="text-[11px] text-slate-500">Plan</div>
                          <div className="font-mono-num text-base font-bold text-[#006AFF]">
                            ₹{sub.subscriptionAmount}
                          </div>
                        </div>
                        {!sub.id.startsWith('local-') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteLedgerRecord(sub.id)}
                            aria-label="Delete subscriber record"
                            className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-slate-500">Referred By</div>
                        <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                          {sub.referredByCode || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Referrals</div>
                        <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                          {sub.totalReferrals}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">₹50 Bonus</div>
                        <div className="font-mono-num font-bold text-emerald-700 mt-0.5">
                          ₹{sub.bonusEarned}
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'payouts' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-lg font-bold text-slate-900">UPI Referral Payouts</h1>
              <p className="text-xs text-slate-500">
                Copy user UPI IDs in 1 tap and mark withdrawals as Paid once sent.
              </p>
            </div>

            {payoutItems.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
                <IndianRupee className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-bold text-slate-800">No UPI withdrawal requests</div>
                <p className="text-xs text-slate-500">
                  Paste incoming withdrawal WhatsApp messages in Overview to list them here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {payoutItems.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{item.shopName}</span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono-num text-sm font-bold text-emerald-700">
                          ₹{item.amount}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
                        <span>{item.userEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num font-semibold text-[#006AFF]">
                          {item.referralCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="font-mono-num text-xs font-bold text-slate-900">
                          UPI: {item.upiId}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyUpi(item.upiId)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                        >
                          {copiedUpiId === item.upiId ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy UPI</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePayoutPaid(item)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                          item.isPaid
                            ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-[#006AFF] text-white hover:bg-[#0055CC]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{item.isPaid ? 'Paid (Tap to Undo)' : 'Mark as Paid'}</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Backup & Shop Preview */}
            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Admin Backup &amp; Workspace
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Export or restore all Admin records as JSON, or switch to Shop Preview.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => exportAdminLedgerJson(ledger, withdrawals)}
                  className="w-full min-h-[48px] rounded-xl bg-[#006AFF] px-4 py-3 text-sm font-bold text-white hover:bg-[#0055CC] inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Export JSON Backup</span>
                </button>

                <label className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-[#006AFF]" />
                  <span>Import JSON Backup</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportJsonBackup}
                    className="hidden"
                  />
                </label>

                {backupNotice && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      backupNotice.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {backupNotice.text}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <button
                    type="button"
                    onClick={onPreviewShopPos}
                    className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Store className="w-4 h-4 text-[#006AFF]" />
                    <span>Switch to Shop Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full min-h-[48px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-100 inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout ({adminEmail})</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Change 6-Digit Admin PIN */}
            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-[#006AFF]" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Change 6-Digit Admin PIN</h2>
                  <p className="text-xs text-slate-500">
                    Update the PIN required when signing into {adminEmail}.
                  </p>
                </div>
              </div>

              <form onSubmit={handleUpdatePin} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    New 6-Digit PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => {
                      setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setPinUpdateMsg(null);
                    }}
                    placeholder="Enter 6 digits"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono-num text-sm tracking-widest text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirm New PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => {
                      setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setPinUpdateMsg(null);
                    }}
                    placeholder="Re-enter 6 digits"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono-num text-sm tracking-widest text-slate-900 focus:outline-none focus:border-[#006AFF]"
                  />
                </div>

                {pinUpdateMsg && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      pinUpdateMsg.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {pinUpdateMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                >
                  Save New Admin PIN
                </button>
              </form>
            </section>
          </div>
        )}
      </main>

      {/* Dedicated 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Master Admin Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-4 h-16 items-center">
          {adminTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative h-full min-h-[48px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  isActive ? 'text-[#006AFF]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <div className={`relative ${isActive ? 'scale-105' : ''} transition-transform`}>
                  {tab.icon}
                  {tab.badge && (
                    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-slate-900 text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] sm:text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
