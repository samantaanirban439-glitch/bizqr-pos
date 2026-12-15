import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  QrCode,
  Package,
  Receipt,
  BookOpen,
  BarChart3,
  Store,
  LogOut,
  Gift,
  Lock,
  Headphones,
  Info,
  BellRing,
  MessageCircle,
  X,
  Download,
  Share2,
  ClipboardList,
  CheckCircle2,
} from 'lucide-react';
import {
  ActiveTab,
  Bill,
  CustomerMenuSnapshot,
  CustomerOrder,
  LanguageCode,
  MenuItem,
  ShopProfile,
  UdhaarEntry,
} from './types';
import { getCountryByCode, getSubscriptionPrice } from './data/countries';
import { t } from './data/translations';
import {
  activateGooglePlayPro,
  buildCustomerMenuUrl,
  buildSupportMailtoUrl,
  clearShopBillHistory,
  deleteCustomerOrder,
  formatWhatsAppBillUrl,
  formatWhatsAppUdhaarReminderUrl,
  getCreditBookLabel,
  getCurrentSessionEmail,
  getShopBills,
  getShopItems,
  getShopOrders,
  getShopProfile,
  getShopUdhaar,
  getTodayDateKey,
  getTrialStatus,
  isSuperAdminEmail,
  isValidPhoneNumber,
  loginWithGoogleEmail,
  parseCustomerMenuFromUrl,
  parsePaymentParamsFromUrl,
  PaymentRouteParams,
  sanitizeShopName,
  saveCustomerOrder,
  saveShopBills,
  saveShopItems,
  saveShopProfile,
  saveShopUdhaar,
  seedInitialDemoDataIfNeeded,
  setCurrentSessionEmail,
  updateCustomerOrderStatus,
  verifyGooglePlayPurchasesForEmail,
} from './utils/storage';
import { generateReceiptPng, triggerReceiptDownload } from './utils/receiptCanvas';
import { playDueReminderChime, playOrderBell } from './utils/sound';
import { LoginScreen } from './components/LoginScreen';
import { QRTab } from './components/QRTab';
import { ItemsTab } from './components/ItemsTab';
import { BillTab } from './components/BillTab';
import { LiveOrdersTab } from './components/LiveOrdersTab';
import { UdhaarTab } from './components/UdhaarTab';
import { SalesTab } from './components/SalesTab';
import { ShopProfileModal } from './components/ShopProfileModal';
import { MasterAdminApp } from './components/MasterAdminApp';
import { CustomerMenuView } from './components/CustomerMenuView';
import { UpgradeModal } from './components/UpgradeModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PaymentScreen } from './components/PaymentScreen';

export default function App() {
  const [loginLang, setLoginLang] = useState<LanguageCode>('en');
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => {
    seedInitialDemoDataIfNeeded();
    return getCurrentSessionEmail();
  });
  const [profile, setProfile] = useState<ShopProfile | null>(() => {
    const email = getCurrentSessionEmail();
    return email ? getShopProfile(email) : null;
  });
  const [items, setItems] = useState<MenuItem[]>(() => {
    const email = getCurrentSessionEmail();
    return email ? getShopItems(email) : [];
  });
  const [bills, setBills] = useState<Bill[]>(() => {
    const email = getCurrentSessionEmail();
    return email ? getShopBills(email) : [];
  });
  const [orders, setOrders] = useState<CustomerOrder[]>(() => {
    const email = getCurrentSessionEmail();
    return email ? getShopOrders(email) : [];
  });
  const [udhaarEntries, setUdhaarEntries] = useState<UdhaarEntry[]>(() => {
    const email = getCurrentSessionEmail();
    return email ? getShopUdhaar(email) : [];
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('bill');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [adminPinUnlocked, setAdminPinUnlocked] = useState(false);
  const [isPreviewingShop, setIsPreviewingShop] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [orderReceiptModal, setOrderReceiptModal] = useState<{
    bill: Bill;
    dataUrl: string;
    file: File;
    waUrl: string;
  } | null>(null);

  const dueChimeSessionRef = useRef<string>('');
  const prevPendingCountRef = useRef<number>(
    orders.filter((o) => o.status !== 'completed').length
  );

  // Direct clickable ?pay=1 UPI payment screen route
  const [paymentRoute, setPaymentRoute] = useState<PaymentRouteParams | null>(() =>
    parsePaymentParamsFromUrl()
  );

  // Scanned customer menu route OR live preview
  const [scannedMenu, setScannedMenu] = useState<{
    snapshot: CustomerMenuSnapshot;
    tableName?: string;
    isPreview?: boolean;
  } | null>(() => {
    const parsed = parseCustomerMenuFromUrl();
    if (parsed?.snapshot) {
      return { snapshot: parsed.snapshot, tableName: parsed.tableName, isPreview: false };
    }
    return null;
  });

  useEffect(() => {
    const onHashOrPop = () => {
      setPaymentRoute(parsePaymentParamsFromUrl());
      const parsed = parseCustomerMenuFromUrl();
      if (parsed?.snapshot) {
        setScannedMenu({ snapshot: parsed.snapshot, tableName: parsed.tableName, isPreview: false });
      }
    };

    const syncFromStorage = (notifyNewOrder = false) => {
      if (!sessionEmail) return;
      const latestOrders = getShopOrders(sessionEmail);
      const nextPending = latestOrders.filter((o) => o.status !== 'completed').length;
      if (notifyNewOrder || nextPending > prevPendingCountRef.current) {
        playOrderBell();
      }
      prevPendingCountRef.current = nextPending;
      setOrders(latestOrders);
      setUdhaarEntries(getShopUdhaar(sessionEmail));
      const latestProfile = getShopProfile(sessionEmail);
      if (latestProfile) {
        setProfile(latestProfile);
      }
    };

    const onStorage = (e: StorageEvent) => {
      const isOrderKey = Boolean(e.key && e.key.startsWith('bizqr_orders_'));
      syncFromStorage(isOrderKey);
    };

    const onOrderCreated = (e: Event) => {
      const detail = (e as CustomEvent<{ shopEmail?: string }>).detail;
      if (sessionEmail && (!detail?.shopEmail || detail.shopEmail === sessionEmail)) {
        syncFromStorage(true);
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('bizqr_pos_events');
      channel.onmessage = (msg) => {
        if (
          msg.data?.type === 'order_created' &&
          sessionEmail &&
          msg.data?.shopEmail === sessionEmail
        ) {
          syncFromStorage(true);
        }
      };
    }

    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    window.addEventListener('storage', onStorage);
    window.addEventListener('bizqr:order_created', onOrderCreated);

    return () => {
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('bizqr:order_created', onOrderCreated);
      channel?.close();
    };
  }, [sessionEmail]);

  useEffect(() => {
    let cancelled = false;
    if (!sessionEmail || !profile || isSuperAdminEmail(sessionEmail)) {
      return;
    }
    const status = getTrialStatus(profile);
    if (status.isSubscribed) {
      return;
    }

    verifyGooglePlayPurchasesForEmail(sessionEmail).then((hasActivePlaySub) => {
      if (cancelled || !hasActivePlaySub) return;
      const latest = getShopProfile(sessionEmail) || profile;
      const unlocked = activateGooglePlayPro(latest);
      setProfile(unlocked);
    });

    return () => {
      cancelled = true;
    };
  }, [sessionEmail, profile]);

  const todayKey = getTodayDateKey();
  const dueUdhaarToday = useMemo(
    () =>
      udhaarEntries.filter(
        (e) => e.status === 'unpaid' && e.dueAmount > 0 && e.dueDate <= todayKey
      ),
    [udhaarEntries, todayKey]
  );

  useEffect(() => {
    if (!sessionEmail || scannedMenu || (isSuperAdminEmail(sessionEmail) && !isPreviewingShop)) {
      return;
    }
    if (dueUdhaarToday.length > 0 && dueChimeSessionRef.current !== sessionEmail) {
      dueChimeSessionRef.current = sessionEmail;
      playDueReminderChime();
    }
  }, [sessionEmail, scannedMenu, isPreviewingShop, dueUdhaarToday.length]);

  const handleLogin = (email: string) => {
    const data = loginWithGoogleEmail(email);
    const syncedProfile: ShopProfile = {
      ...data.profile,
      language: data.profile.language || loginLang,
    };
    const loadedOrders = getShopOrders(data.user.email);
    prevPendingCountRef.current = loadedOrders.filter((o) => o.status !== 'completed').length;
    dueChimeSessionRef.current = '';
    setAdminPinUnlocked(false);
    setIsPreviewingShop(false);
    setSessionEmail(data.user.email);
    setProfile(syncedProfile);
    saveShopProfile(syncedProfile);
    setItems(data.items);
    setBills(data.bills);
    setOrders(loadedOrders);
    setUdhaarEntries(getShopUdhaar(data.user.email));
    setActiveTab(data.items.length === 0 ? 'items' : 'bill');

    void verifyGooglePlayPurchasesForEmail(data.user.email).then((hasActivePlaySub) => {
      if (hasActivePlaySub && !syncedProfile.subscriptionActive) {
        const unlocked = activateGooglePlayPro(syncedProfile);
        setProfile(unlocked);
      }
    });
  };

  const handleSignOut = () => {
    setCurrentSessionEmail(null);
    setSessionEmail(null);
    setProfile(null);
    setItems([]);
    setBills([]);
    setOrders([]);
    setUdhaarEntries([]);
    setAdminPinUnlocked(false);
    setIsPreviewingShop(false);
    dueChimeSessionRef.current = '';
    prevPendingCountRef.current = 0;
  };

  const handleUpdateProfile = (updated: ShopProfile) => {
    setProfile(updated);
    saveShopProfile(updated);
  };

  const handleSaveItems = (nextItems: MenuItem[]) => {
    if (!sessionEmail) return;
    setItems(nextItems);
    saveShopItems(sessionEmail, nextItems);
  };

  const handleSaveBill = (bill: Bill) => {
    if (!sessionEmail) return;
    const nextBills = [bill, ...bills];
    setBills(nextBills);
    saveShopBills(sessionEmail, nextBills);
    playOrderBell();
  };

  const handleSaveUdhaarEntries = (nextEntries: UdhaarEntry[]) => {
    if (!sessionEmail) return;
    setUdhaarEntries(nextEntries);
    saveShopUdhaar(sessionEmail, nextEntries);
  };

  const handleActivateAutoPay = (updatedProfile: ShopProfile) => {
    setProfile(updatedProfile);
    saveShopProfile(updatedProfile);
    setShowUpgradeModal(false);
  };

  const handleConfirmOrder = (orderId: string) => {
    if (!sessionEmail) return;
    updateCustomerOrderStatus(sessionEmail, orderId, 'confirmed');
    const nextOrders = getShopOrders(sessionEmail);
    prevPendingCountRef.current = nextOrders.filter((o) => o.status !== 'completed').length;
    setOrders(nextOrders);
  };

  const handleAddLiveOrder = (order: CustomerOrder) => {
    if (!sessionEmail) return;
    saveCustomerOrder(sessionEmail, order);
    const nextOrders = getShopOrders(sessionEmail);
    prevPendingCountRef.current = nextOrders.filter((o) => o.status !== 'completed').length;
    setOrders(nextOrders);
    playOrderBell();
  };

  const handleDeleteOrder = (orderId: string) => {
    if (!sessionEmail) return;
    deleteCustomerOrder(sessionEmail, orderId);
    const nextOrders = getShopOrders(sessionEmail);
    prevPendingCountRef.current = nextOrders.filter((o) => o.status !== 'completed').length;
    setOrders(nextOrders);
  };

  const handleToggleOrderStatus = (orderId: string) => {
    if (!sessionEmail) return;
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    const nextStatus = target.status !== 'completed' ? 'completed' : 'pending';
    updateCustomerOrderStatus(sessionEmail, orderId, nextStatus);
    const nextOrders = getShopOrders(sessionEmail);
    prevPendingCountRef.current = nextOrders.filter((o) => o.status !== 'completed').length;
    setOrders(nextOrders);
  };

  const handleCreateBillFromOrder = async (order: CustomerOrder) => {
    if (!sessionEmail || !profile) return;
    const countryInfo = getCountryByCode(profile.countryCode);
    const nextNum = 100 + bills.length + 1;
    const taxRate = profile.taxRate > 0 ? profile.taxRate : 0;
    const taxAmount = (order.total * taxRate) / 100;
    const newBill: Bill = {
      id: `bill-${Date.now()}`,
      billNumber: `INV-${nextNum}`,
      items: order.items.map((it, idx) => {
        const matchedItem = items.find(
          (m) => m.name.toLowerCase() === it.name.toLowerCase()
        );
        return {
          itemId: matchedItem?.id || `ord-${order.id}-${idx}`,
          name: it.name,
          variantLabel: it.variant || '1 Pc',
          unitPrice: it.price,
          qty: it.qty,
        };
      }),
      subtotal: order.total,
      taxLabel: countryInfo.taxLabel,
      taxRate,
      taxAmount,
      tipAmount: 0,
      total: order.total + taxAmount,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      createdAt: Date.now(),
      sentViaWhatsApp: false,
    };
    handleSaveBill(newBill);
    updateCustomerOrderStatus(sessionEmail, order.id, 'completed');
    const nextOrders = getShopOrders(sessionEmail);
    prevPendingCountRef.current = nextOrders.filter((o) => o.status !== 'completed').length;
    setOrders(nextOrders);

    try {
      const generated = await generateReceiptPng(profile, newBill, items);
      setOrderReceiptModal({
        bill: newBill,
        dataUrl: generated.dataUrl,
        file: generated.file,
        waUrl: formatWhatsAppBillUrl(newBill.customerPhone, profile, newBill),
      });
    } catch {
      // Bill is already saved cleanly
    }
  };

  const handleClearBillHistory = () => {
    if (!sessionEmail) return;
    clearShopBillHistory(sessionEmail);
    setBills([]);
    setOrders([]);
    prevPendingCountRef.current = 0;
  };

  const handlePreviewMenu = (tableName?: string) => {
    if (!profile) return;
    const country = getCountryByCode(profile.countryCode);
    const snapshot: CustomerMenuSnapshot = {
      e: profile.ownerEmail,
      n: sanitizeShopName(profile.shopName),
      p: isValidPhoneNumber(profile.phone, profile.countryCode) ? profile.phone.trim() : '',
      a: profile.address,
      u: profile.paymentInfo,
      c: country.currencySymbol,
      cat: profile.category === 'Custom' ? profile.customCategory || 'Shop' : profile.category,
      t: tableName,
      i: items
        .filter((i) => i.available)
        .map((item) => ({
          id: item.id,
          n: item.name,
          p: item.price,
          img: item.imageUrl,
          v: item.variants?.map((vr) => ({ l: vr.label, p: vr.price })),
        })),
    };
    // Keep URL shareable in sync optionally
    void buildCustomerMenuUrl;
    setScannedMenu({ snapshot, tableName, isPreview: true });
  };

  const trialStatus = useMemo(
    () =>
      profile
        ? getTrialStatus(profile)
        : { isLocked: false, daysLeft: 3, isSubscribed: false, isAdmin: false },
    [profile]
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status !== 'completed'),
    [orders]
  );

  // ?pay=1 UPI Payment Screen (opened from WhatsApp bill links)
  if (paymentRoute) {
    return (
      <>
        <PaymentScreen payment={paymentRoute} />
        <OfflineIndicator />
      </>
    );
  }

  // Customer Menu View (from QR scan or preview)
  if (scannedMenu) {
    return (
      <>
        <CustomerMenuView
          snapshot={scannedMenu.snapshot}
          tableName={scannedMenu.tableName}
          language={profile?.language || 'en'}
          onBackToPos={
            scannedMenu.isPreview
              ? () => {
                  if (sessionEmail) {
                    const latest = getShopOrders(sessionEmail);
                    const nextPending = latest.filter((o) => o.status !== 'completed').length;
                    if (nextPending > prevPendingCountRef.current) {
                      playOrderBell();
                    }
                    prevPendingCountRef.current = nextPending;
                    setOrders(latest);
                  }
                  setScannedMenu(null);
                }
              : undefined
          }
        />
        <OfflineIndicator />
      </>
    );
  }

  // Dedicated Full-Screen Master Admin App UI (Immediately overrides Shop UI for anirbanai769@gmail.com)
  if (sessionEmail?.trim().toLowerCase() === 'anirbanai769@gmail.com' && !isPreviewingShop) {
    return (
      <>
        <MasterAdminApp
          adminEmail={sessionEmail}
          isUnlocked={adminPinUnlocked}
          onUnlock={() => setAdminPinUnlocked(true)}
          onPreviewShopPos={() => setIsPreviewingShop(true)}
          onSignOut={handleSignOut}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Google Login Screen
  if (!sessionEmail || !profile) {
    return (
      <>
        <LoginScreen
          onLogin={handleLogin}
          language={loginLang}
          onChangeLanguage={setLoginLang}
        />
        <OfflineIndicator />
      </>
    );
  }

  const isSuperAdmin = isSuperAdminEmail(sessionEmail);

  const lang = profile.language;
  const country = getCountryByCode(profile.countryCode);
  const subPrice = getSubscriptionPrice(profile.countryCode);
  const creditTabLabel = getCreditBookLabel(country.code);

  const tabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'qr', label: t(lang, 'tabQR'), icon: <QrCode className="w-5 h-5" /> },
    { id: 'items', label: t(lang, 'tabItems'), icon: <Package className="w-5 h-5" /> },
    { id: 'bill', label: t(lang, 'tabBill'), icon: <Receipt className="w-5 h-5" /> },
    {
      id: 'orders',
      label: t(lang, 'tabOrders'),
      icon: <ClipboardList className="w-5 h-5" />,
      badge: activeOrders.length > 0 ? activeOrders.length : undefined,
    },
    {
      id: 'udhaar',
      label: creditTabLabel,
      icon: <BookOpen className="w-5 h-5" />,
      badge: dueUdhaarToday.length > 0 ? dueUdhaarToday.length : undefined,
    },
    {
      id: 'sales',
      label: t(lang, 'tabSales'),
      icon: <BarChart3 className="w-5 h-5" />,
    },
  ];

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col"
    >
      {/* Compact Sticky Top Header (h-14) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 no-print">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-3">
          {/* Brand + Active Shop Trigger */}
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="flex items-center gap-2.5 min-w-0 text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-[#006AFF] flex items-center justify-center text-white shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate group-hover:text-[#006AFF] transition-colors">
                {sanitizeShopName(profile.shopName)}
              </div>
            </div>
          </button>

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {isSuperAdmin && isPreviewingShop && (
              <button
                type="button"
                onClick={() => setIsPreviewingShop(false)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>👑 Back to Admin Panel</span>
              </button>
            )}

            <PWAInstallButton />

            <a
              href={buildSupportMailtoUrl(profile.shopName, country.name)}
              title="Contact Support (kiddolearn.test@gmail.com)"
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#006AFF] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Headphones className="w-3.5 h-3.5 text-[#006AFF]" />
              <span>Support</span>
            </a>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Store className="w-3.5 h-3.5 text-[#006AFF]" />
              <span className="hidden sm:inline">{t(lang, 'shopProfile')}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label={t(lang, 'signOut')}
              title={t(lang, 'signOut')}
              className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-4">
        {/* Contextual Status Strip (Scrollable, not sticky) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-200/80 pb-3 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-700">{country.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {country.currencySymbol} {country.currencyCode}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isSuperAdmin
                ? 'Permanent Admin · Lifetime Free Access'
                : trialStatus.isSubscribed
                ? t(lang, 'subscribed')
                : trialStatus.isLocked
                ? t(lang, 'trialExpired')
                : `${t(lang, 'trialRemaining')}: ${trialStatus.daysLeft} ${t(lang, 'daysLeft')}`}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {country.code === 'IN' && (
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 hover:underline"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{t(lang, 'referAndEarn')}</span>
              </button>
            )}
            {!trialStatus.isSubscribed && (
              <button
                type="button"
                onClick={() => setShowUpgradeModal(true)}
                className="font-semibold text-[#006AFF] hover:underline"
              >
                {t(lang, 'activateAutoPay')} ({subPrice.label})
              </button>
            )}
          </div>
        </div>

        {/* Payment Due Today Alert Banner (Udhaar Reminder) */}
        {dueUdhaarToday.length > 0 && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
            <div className="flex items-start gap-3">
              <BellRing className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-slate-900">
                  Payment Due Today ({dueUdhaarToday.length})
                </div>
                <div className="text-xs text-slate-700">
                  {dueUdhaarToday[0].customerName} owes{' '}
                  <span className="font-mono-num font-bold">
                    {country.currencySymbol}
                    {dueUdhaarToday[0].dueAmount.toFixed(2)}
                  </span>{' '}
                  (Due: {dueUdhaarToday[0].dueDate})
                  {dueUdhaarToday.length > 1 ? ` · +${dueUdhaarToday.length - 1} more` : ''}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={formatWhatsAppUdhaarReminderUrl(dueUdhaarToday[0], profile)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send WhatsApp Reminder</span>
              </a>
              {activeTab !== 'udhaar' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('udhaar')}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Open {creditTabLabel} Book
                </button>
              )}
            </div>
          </div>
        )}

        {/* New Table / QR Order Quick Alert Banner */}
        {activeOrders.length > 0 && (
          <div className="rounded-2xl border border-[#006AFF]/30 bg-blue-50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
            <div className="flex items-start gap-3">
              <BellRing className="w-5 h-5 text-[#006AFF] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-slate-900">
                  {activeOrders[0].status === 'confirmed' ? 'Confirmed Order' : 'New Live Order'} (
                  {activeOrders[0].orderNumber})
                  {activeOrders[0].tableName ? ` · ${activeOrders[0].tableName}` : ''}
                </div>
                <div className="text-xs text-slate-700">
                  {activeOrders[0].customerName} ({activeOrders[0].customerPhone}) ·{' '}
                  {activeOrders[0].items.map((it) => `${it.qty}x ${it.name}`).join(', ')} ·{' '}
                  <span className="font-mono-num font-bold text-[#006AFF]">
                    {country.currencySymbol}
                    {activeOrders[0].total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeOrders[0].status === 'pending' && (
                <button
                  type="button"
                  onClick={() => handleConfirmOrder(activeOrders[0].id)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-amber-700" />
                  <span>Confirm Order</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCreateBillFromOrder(activeOrders[0])}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-bold hover:bg-[#0055CC] inline-flex items-center gap-1.5"
              >
                <Receipt className="w-4 h-4" />
                <span>Convert to Bill</span>
              </button>
              {activeTab !== 'orders' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-blue-200 bg-white text-xs font-semibold text-[#006AFF] hover:bg-blue-100"
                >
                  Live Orders ({activeOrders.length})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Soft Lock Notice after 3-Day Trial (for Items & Bill tabs) */}
        {trialStatus.isLocked && (activeTab === 'items' || activeTab === 'bill') && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3 no-print">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-900">
                    {t(lang, 'upgradeRequired')}
                  </div>
                  <div className="text-xs text-slate-600">{t(lang, 'upgradeDesc')}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-bold hover:bg-[#0055CC] whitespace-nowrap shrink-0"
              >
                Subscribe via Google Play · {subPrice.label}
              </button>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-950 leading-relaxed flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#006AFF] shrink-0 mt-0.5" />
              <span>
                <strong>Using a Computer, Laptop, or iPhone?</strong> Activate your subscription on
                any Android phone via Google Play first, then sign in with the same Gmail on your
                computer browser to unlock Pro features.
              </span>
            </div>
          </div>
        )}

        {activeTab === 'qr' && (
          <QRTab
            profile={profile}
            items={items}
            onUpdateProfile={handleUpdateProfile}
            onPreviewMenu={handlePreviewMenu}
          />
        )}

        {activeTab === 'items' && (
          <ItemsTab
            profile={profile}
            items={items}
            isLocked={trialStatus.isLocked}
            onSaveItems={handleSaveItems}
            onRequireUpgrade={() => setShowUpgradeModal(true)}
          />
        )}

        {activeTab === 'bill' && (
          <BillTab
            profile={profile}
            items={items}
            billsCount={bills.length}
            isLocked={trialStatus.isLocked}
            onSaveBill={handleSaveBill}
            onRequireUpgrade={() => setShowUpgradeModal(true)}
          />
        )}

        {activeTab === 'orders' && (
          <LiveOrdersTab
            profile={profile}
            items={items}
            orders={orders}
            onConfirmOrder={handleConfirmOrder}
            onCreateBillFromOrder={handleCreateBillFromOrder}
            onAddOrder={handleAddLiveOrder}
            onDeleteOrder={handleDeleteOrder}
          />
        )}

        {activeTab === 'udhaar' && (
          <UdhaarTab
            profile={profile}
            entries={udhaarEntries}
            onSaveEntries={handleSaveUdhaarEntries}
          />
        )}

        {activeTab === 'sales' && (
          <SalesTab
            profile={profile}
            bills={bills}
            orders={orders}
            udhaarEntries={udhaarEntries}
            onToggleOrderStatus={handleToggleOrderStatus}
            onCreateBillFromOrder={handleCreateBillFromOrder}
            onClearBillHistory={handleClearBillHistory}
          />
        )}
      </main>

      {/* 6 Big, Simple Bottom Tabs */}
      <nav
        aria-label="Primary POS Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe no-print"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-6 h-16 items-center">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative h-full min-h-[48px] flex flex-col items-center justify-center gap-1 px-0.5 transition-colors ${
                  isActive
                    ? 'text-[#006AFF]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className={`relative ${isActive ? 'scale-105' : ''} transition-transform`}>
                  {tab.icon}
                  {tab.badge && (
                    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] sm:text-[11px] font-semibold tracking-tight text-center leading-tight truncate max-w-full">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Quick Bill Receipt Modal when confirming a QR order */}
      {orderReceiptModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Order Confirmed · {orderReceiptModal.bill.billNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Bill saved — send on WhatsApp or save PNG receipt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderReceiptModal(null)}
                className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 flex justify-center">
              <img
                src={orderReceiptModal.dataUrl}
                alt={`Receipt ${orderReceiptModal.bill.billNumber}`}
                className="w-full max-w-[340px] rounded-lg border border-slate-200 bg-white shadow-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={orderReceiptModal.waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send on WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={async () => {
                  triggerReceiptDownload(
                    orderReceiptModal.dataUrl,
                    orderReceiptModal.bill.billNumber
                  );
                  if (
                    typeof navigator !== 'undefined' &&
                    typeof navigator.share === 'function' &&
                    typeof navigator.canShare === 'function' &&
                    navigator.canShare({ files: [orderReceiptModal.file] })
                  ) {
                    try {
                      await navigator.share({
                        files: [orderReceiptModal.file],
                        title: `${profile.shopName} — ${orderReceiptModal.bill.billNumber}`,
                      });
                    } catch {
                      // Cancelled after download
                    }
                  }
                }}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-2"
              >
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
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

      {/* Modals */}
      {showProfileModal && (
        <ShopProfileModal
          profile={profile}
          onSave={handleUpdateProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {showUpgradeModal && !isSuperAdmin && (
        <UpgradeModal
          profile={profile}
          onActivateAutoPay={handleActivateAutoPay}
          onOpenProfile={() => setShowProfileModal(true)}
          onClose={() => setShowUpgradeModal(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
