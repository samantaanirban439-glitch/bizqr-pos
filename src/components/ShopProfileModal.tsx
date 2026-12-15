import React, { useState } from 'react';
import {
  X,
  Check,
  Gift,
  Share2,
  Upload,
  CreditCard,
  ShieldCheck,
  Store,
  FileText,
  Headphones,
  Download,
  Trophy,
  AlertCircle,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import { ShopCategoryPreset, ShopProfile, WithdrawalRequest } from '../types';
import { getCountryByCode, getSubscriptionPrice } from '../data/countries';
import { LANGUAGES, t } from '../data/translations';
import {
  PUBLIC_SUPPORT_EMAIL,
  buildAdminMilestoneClaimWhatsAppUrl,
  buildAdminReferralVerifyWhatsAppUrl,
  buildAdminWithdrawalWhatsAppUrl,
  buildSupportMailtoUrl,
  exportShopBackupData,
  getAdminLedgerSync,
  getPaymentFieldMeta,
  getTrialStatus,
  getWithdrawals,
  isValidPhoneNumber,
  purchaseGooglePlaySubscription,
  resizeUploadedImageFile,
  sanitizeOwnerName,
  sanitizeShopName,
  saveWithdrawals,
} from '../utils/storage';
import { CountrySelector } from './CountrySelector';
import { ProductImage } from './ProductImage';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { normalizeShopCategory } from '../utils/categoryConfig';

interface ShopProfileModalProps {
  profile: ShopProfile;
  onSave: (updated: ShopProfile) => void;
  onClose: () => void;
}

const CATEGORIES: ShopCategoryPreset[] = [
  'Restaurant/Tea Stall',
  'Clinic/Doctor',
  'Salon/Parlour',
  'Grocery/Kirana',
  'Medical/Pharmacy',
  'Cycle/Bike Repair',
  'Clothing',
  'Electronics',
  'Custom',
];

export const ShopProfileModal: React.FC<ShopProfileModalProps> = ({
  profile,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<ShopProfile>(() => {
    const code = getCountryByCode(profile.countryCode).code;
    return {
      ...profile,
      shopName: sanitizeShopName(profile.shopName),
      ownerName: sanitizeOwnerName(profile.ownerName),
      phone: isValidPhoneNumber(profile.phone, code) ? profile.phone.trim() : '',
      countryCode: code,
      category: normalizeShopCategory(profile.category),
    };
  });
  const [uploadedCatPhoto, setUploadedCatPhoto] = useState(
    profile.customCategoryImageUrl?.startsWith('data:image/')
      ? profile.customCategoryImageUrl
      : ''
  );
  const [upiInput, setUpiInput] = useState('');
  const [withdrawMsg, setWithdrawMsg] = useState('');
  const [referrerCodeInput, setReferrerCodeInput] = useState(profile.referredBy || '');
  const [referralVerifyMsg, setReferralVerifyMsg] = useState('');
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>(() =>
    getWithdrawals().filter((w) => w.userEmail === profile.ownerEmail)
  );
  const [savedToast, setSavedToast] = useState(false);
  const [backupToast, setBackupToast] = useState(false);
  const [isPurchasingPlay, setIsPurchasingPlay] = useState(false);
  const [playBillingMsg, setPlayBillingMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [milestoneClaimMsg, setMilestoneClaimMsg] = useState('');
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const country = getCountryByCode(draft.countryCode);
  const subPrice = getSubscriptionPrice(country.code);
  const paymentMeta = getPaymentFieldMeta(country.code);
  const trialStatus = getTrialStatus(draft);
  const lang = draft.language;

  const ledgerReferralCount = getAdminLedgerSync().filter(
    (rec) =>
      rec.referredByCode &&
      rec.referredByCode.toUpperCase() === draft.referralCode.toUpperCase()
  ).length;
  const paidShopsCount = Math.max(
    draft.referralCount || 0,
    Math.floor((draft.referralBalance || 0) / 50),
    ledgerReferralCount
  );

  const handleUploadCategoryPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeUploadedImageFile(file);
      setUploadedCatPhoto(dataUrl);
      setDraft((prev) => ({ ...prev, customCategoryImageUrl: dataUrl }));
    } catch {
      // Ignore upload error cleanly
    } finally {
      e.target.value = '';
    }
  };

  const handleResetCategoryPhoto = () => {
    setUploadedCatPhoto('');
    setDraft((prev) => ({
      ...prev,
      customCategoryImageUrl: '',
    }));
  };

  const handleCountryChange = (newCode: string) => {
    const nextCountry = getCountryByCode(newCode);
    const oldCountry = getCountryByCode(draft.countryCode);
    let nextPhone = isValidPhoneNumber(draft.phone, oldCountry.code) ? draft.phone.trim() : '';
    if (nextPhone && nextPhone.startsWith(oldCountry.dialCode)) {
      nextPhone = `${nextCountry.dialCode}${nextPhone.slice(oldCountry.dialCode.length)}`;
    }
    setDraft((prev) => {
      let nextPaymentInfo = prev.paymentInfo;
      const trimmedPay = nextPaymentInfo.trim();
      if (nextCountry.code === 'IN' && oldCountry.code !== 'IN' && trimmedPay) {
        const looksNonIndian =
          /^https?:\/\//i.test(trimmedPay) ||
          trimmedPay.startsWith('$') ||
          /paypal|stripe|venmo|cashapp|zelle|monzo|payid|interac|bkash|nagad|rocket/i.test(trimmedPay);
        if (looksNonIndian) {
          nextPaymentInfo = '';
        }
      }
      return {
        ...prev,
        countryCode: nextCountry.code,
        taxRate: nextCountry.defaultTaxRate,
        phone: nextPhone,
        paymentInfo: nextPaymentInfo,
      };
    });
  };

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await resizeUploadedImageFile(file);
      setDraft((prev) => ({ ...prev, paymentQrDataUrl: compressed }));
    } catch {
      // Ignore upload error cleanly
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      shopName: sanitizeShopName(draft.shopName),
      ownerName: sanitizeOwnerName(draft.ownerName),
      phone: isValidPhoneNumber(draft.phone, country.code) ? draft.phone.trim() : '',
      countryCode: country.code,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleActivateSubscription = async () => {
    if (isPurchasingPlay) return;
    setIsPurchasingPlay(true);
    setPlayBillingMsg(null);
    try {
      const result = await purchaseGooglePlaySubscription(draft);
      if (result.ok && result.profile) {
        setDraft(result.profile);
        onSave(result.profile);
        setPlayBillingMsg({ ok: true, text: result.message });
      } else {
        setPlayBillingMsg({ ok: false, text: result.message });
      }
    } finally {
      setIsPurchasingPlay(false);
    }
  };

  const handleVerifyReferralCode = () => {
    const cleanCode = referrerCodeInput.trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 4) {
      setReferralVerifyMsg('Enter your friend’s Referral Code (e.g. BIZQ0360).');
      return;
    }
    if (cleanCode === draft.referralCode.toUpperCase()) {
      setReferralVerifyMsg('You cannot use your own referral code.');
      return;
    }

    const updatedProfile: ShopProfile = {
      ...draft,
      referredBy: cleanCode,
    };
    setDraft(updatedProfile);
    onSave(updatedProfile);

    const planLabel = trialStatus.isSubscribed
      ? `India Pro (${subPrice.label})`
      : `3-Day Trial (then ${subPrice.label})`;
    const waUrl = buildAdminReferralVerifyWhatsAppUrl({
      userEmail: draft.ownerEmail,
      userName: sanitizeShopName(draft.shopName),
      referrerCode: cleanCode,
      planLabel,
    });
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setReferralVerifyMsg(
      `Verification opened for Admin (+91 7699501723) with code ${cleanCode}.`
    );
  };

  const handleWithdrawRequest = () => {
    const cleanUpi = upiInput.trim();
    if (!cleanUpi || !cleanUpi.includes('@')) {
      setWithdrawMsg('Enter a valid UPI ID (e.g. name@okaxis)');
      return;
    }
    if (draft.referralBalance < 50) {
      setWithdrawMsg('Minimum ₹50 balance required to withdraw.');
      return;
    }

    const payoutAmount = draft.referralBalance;
    const req: WithdrawalRequest = {
      id: `wd-${Date.now()}`,
      userEmail: draft.ownerEmail,
      shopName: sanitizeShopName(draft.shopName),
      upiId: cleanUpi,
      amount: payoutAmount,
      status: 'pending',
      createdAt: Date.now(),
    };

    const all = getWithdrawals();
    const updatedAll = [req, ...all];
    saveWithdrawals(updatedAll);
    setWithdrawals(updatedAll.filter((w) => w.userEmail === draft.ownerEmail));

    const updatedProfile: ShopProfile = {
      ...draft,
      referralBalance: 0,
    };
    setDraft(updatedProfile);
    onSave(updatedProfile);
    setUpiInput('');

    const waUrl = buildAdminWithdrawalWhatsAppUrl({
      userEmail: draft.ownerEmail,
      referralCode: draft.referralCode,
      amount: payoutAmount,
      upiId: cleanUpi,
    });
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setWithdrawMsg(
      `Withdrawal request submitted for ₹${payoutAmount} to ${cleanUpi}! Payment will be sent within 24 hours.`
    );
  };

  const handleShareReferral = () => {
    const msg = encodeURIComponent(
      `Start your digital QR menu & WhatsApp POS with BizQR POS! Use my referral code ${draft.referralCode} and grow your shop effortlessly: ${window.location.origin}`
    );
    window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const handleClaimMilestoneReward = (milestoneType: 'smartwatch' | 'smartphone' | 'verify') => {
    const milestoneLabel =
      milestoneType === 'smartphone'
        ? '📱 Free Smartphone Gift (1,000 Paid Shops)'
        : milestoneType === 'smartwatch'
        ? '⌚ Free Smartwatch Gift (100 Paid Shops)'
        : `Verify Referral / Partner Milestone (${paidShopsCount} Paid Shops)`;

    const waUrl = buildAdminMilestoneClaimWhatsAppUrl({
      userEmail: draft.ownerEmail,
      userName: sanitizeShopName(draft.shopName),
      referralCode: draft.referralCode,
      paidShopsCount,
      milestoneLabel,
    });
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setMilestoneClaimMsg(
      milestoneType === 'verify'
        ? `Verification request opened for Admin (+91 7699501723) with your current ${paidShopsCount} paid shop count.`
        : `Claim opened for Admin (+91 7699501723) — ${milestoneLabel}!`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <Store className="w-5 h-5 text-[#006AFF]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">{t(lang, 'shopProfile')}</h2>
              <p className="text-xs text-slate-500">Logged in as: {draft.ownerEmail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Subscription / Trial Status */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-[#006AFF]" />
                  <span>
                    {trialStatus.isAdmin
                      ? 'Permanent Admin · Lifetime Free Access'
                      : trialStatus.isSubscribed
                      ? `${t(lang, 'subscribed')} (${subPrice.label})`
                      : trialStatus.isLocked
                      ? t(lang, 'trialExpired')
                      : `${t(lang, 'trialRemaining')}: ${trialStatus.daysLeft} ${t(lang, 'daysLeft')}`}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {trialStatus.isAdmin
                    ? 'Lifetime free, unlimited access to all features (bypasses 3-day trial and subscription lock).'
                    : trialStatus.isSubscribed
                    ? trialStatus.expiresAt
                      ? `All Pro features unlocked until ${new Date(trialStatus.expiresAt).toLocaleDateString()}.`
                      : 'All billing, menu items, and WhatsApp features are unlocked.'
                    : `3-day free trial, then ${subPrice.label} via Google Play`}
                </p>
              </div>

              {!trialStatus.isSubscribed && (
                <button
                  type="button"
                  disabled={isPurchasingPlay}
                  onClick={handleActivateSubscription}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-semibold hover:bg-[#0055CC] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-2"
                >
                  {isPurchasingPlay ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Connecting...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>Subscribe via Google Play · {subPrice.label}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {playBillingMsg && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed flex items-start gap-2 ${
                  playBillingMsg.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-950'
                }`}
              >
                <AlertCircle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    playBillingMsg.ok ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <span>{playBillingMsg.text}</span>
              </div>
            )}

            {!trialStatus.isSubscribed && (
              <p className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-200/80 pt-2.5">
                Using a Computer or iPhone? Simply activate your subscription on any Android phone
                via Google Play, then log in with the same Gmail on your computer browser to unlock
                Pro features.
              </p>
            )}
          </div>

          {/* Country & Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'country')}
              </label>
              <CountrySelector value={draft.countryCode} onChange={handleCountryChange} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'language')}
              </label>
              <select
                value={draft.language}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, language: e.target.value as ShopProfile['language'] }))
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Shop Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'shopName')}
              </label>
              <input
                type="text"
                required
                value={draft.shopName}
                onChange={(e) => setDraft((prev) => ({ ...prev, shopName: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'ownerName')}
              </label>
              <input
                type="text"
                required
                value={draft.ownerName}
                onChange={(e) => setDraft((prev) => ({ ...prev, ownerName: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t(lang, 'phoneWhatsApp')} ({country.dialCode})
              </label>
              <input
                type="tel"
                value={draft.phone}
                onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder={`${country.dialCode} 9876543210`}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {country.taxLabel} (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={draft.taxRate}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, taxRate: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono-num text-slate-900 focus:outline-none focus:border-[#006AFF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t(lang, 'address')}
            </label>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => setDraft((prev) => ({ ...prev, address: e.target.value }))}
              placeholder="Street, Area, City"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
            />
          </div>

          {/* Shop Category + Custom Shop Photo */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              {t(lang, 'shopCategory')}
            </label>
            <select
              value={draft.category}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  category: e.target.value as ShopCategoryPreset,
                }))
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'Custom' ? 'Custom Category (Write Your Own)' : cat}
                </option>
              ))}
            </select>

            {draft.category === 'Custom' && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={draft.customCategory}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, customCategory: e.target.value }))
                  }
                  placeholder={t(lang, 'customCategoryPlaceholder')}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                />

                {(draft.customCategory.trim() || uploadedCatPhoto) && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductImage
                        src={uploadedCatPhoto}
                        alt={draft.customCategory.trim() || 'Shop'}
                        variant="shop"
                        className="w-16 h-16"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {draft.customCategory.trim() || 'Custom Shop'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {uploadedCatPhoto ? 'Uploaded shop photo' : 'Minimalist shop badge'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {uploadedCatPhoto && (
                        <button
                          type="button"
                          onClick={handleResetCategoryPhoto}
                          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                      <label className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-[#006AFF] transition-colors cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Photo from Gallery</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadCategoryPhoto}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Country-Specific Store Payment Method + Payment QR Image */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {paymentMeta.label}
              </label>
              <p className="text-[11px] text-slate-500 mt-0.5">{paymentMeta.hint}</p>
            </div>
            <input
              key={`payment-info-${country.code}`}
              type="text"
              value={draft.paymentInfo}
              onChange={(e) => setDraft((prev) => ({ ...prev, paymentInfo: e.target.value }))}
              placeholder={paymentMeta.placeholder}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
            />

            <div className="flex flex-wrap items-center gap-3">
              <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Upload Payment QR Image</span>
                <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
              </label>
              {draft.paymentQrDataUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={draft.paymentQrDataUrl}
                    alt="Payment QR"
                    className="w-11 h-11 rounded-lg border border-slate-200 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, paymentQrDataUrl: undefined }))}
                    className="text-xs text-red-600 font-medium hover:underline"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* STRICT INDIA-ONLY ₹50 REFERRAL + UPI WITHDRAWAL */}
          {country.code === 'IN' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Gift className="w-4 h-4 text-emerald-600" />
                    <span>{t(lang, 'referAndEarn')}</span>
                  </div>
                  <p className="text-xs text-slate-600">{t(lang, 'referDesc')}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-slate-500">{t(lang, 'availableBalance')}</div>
                  <div className="font-mono-num text-xl font-bold text-emerald-700">
                    ₹{draft.referralBalance}
                  </div>
                </div>
              </div>

              {/* Your Referred Paid Shops Counter & 🏆 Partner Milestone Gifts */}
              <div className="rounded-xl border border-amber-200 bg-white p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200/80 px-3 py-2">
                  <span className="text-xs font-bold text-slate-900">
                    Your Referred Paid Shops:{' '}
                    <span className="font-mono-num text-sm text-[#006AFF]">{paidShopsCount}</span>
                  </span>
                  <span className="text-[11px] font-semibold text-amber-800">
                    ₹50 / Paid Shop Commission
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>🏆 Partner Milestone Gifts</span>
                </div>

                {/* Milestone 1 (100 Paid Shops): ⌚ Free Smartwatch Gift */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      Milestone 1 (100 Paid Shops): ⌚ Free Smartwatch Gift
                    </span>
                    <span className="font-mono-num font-bold text-[#006AFF]">
                      {paidShopsCount} / 100
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#006AFF] transition-all"
                      style={{ width: `${Math.min(100, (paidShopsCount / 100) * 100)}%` }}
                    />
                  </div>
                  {paidShopsCount >= 100 ? (
                    <button
                      type="button"
                      onClick={() => handleClaimMilestoneReward('smartwatch')}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition-colors"
                    >
                      Claim Smartwatch
                    </button>
                  ) : (
                    <div className="text-[11px] text-slate-500">
                      Refer {100 - paidShopsCount} more paid shop{100 - paidShopsCount === 1 ? '' : 's'} to unlock Claim Smartwatch.
                    </div>
                  )}
                </div>

                {/* Milestone 2 (1,000 Paid Shops): 📱 Free Smartphone Gift */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">
                      Milestone 2 (1,000 Paid Shops): 📱 Free Smartphone Gift
                    </span>
                    <span className="font-mono-num font-bold text-emerald-700">
                      {paidShopsCount} / 1000
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${Math.min(100, (paidShopsCount / 1000) * 100)}%` }}
                    />
                  </div>
                  {paidShopsCount >= 1000 ? (
                    <button
                      type="button"
                      onClick={() => handleClaimMilestoneReward('smartphone')}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
                    >
                      Claim Smartphone
                    </button>
                  ) : (
                    <div className="text-[11px] text-slate-500">
                      Refer {1000 - paidShopsCount} more paid shop{1000 - paidShopsCount === 1 ? '' : 's'} to unlock Claim Smartphone.
                    </div>
                  )}
                </div>

                <a
                  href={buildAdminMilestoneClaimWhatsAppUrl({
                    userEmail: draft.ownerEmail,
                    userName: sanitizeShopName(draft.shopName),
                    referralCode: draft.referralCode,
                    paidShopsCount,
                    milestoneLabel:
                      paidShopsCount >= 1000
                        ? '📱 Free Smartphone Gift (1,000 Paid Shops)'
                        : paidShopsCount >= 100
                        ? '⌚ Free Smartwatch Gift (100 Paid Shops)'
                        : `Verify Referral / Partner Milestone (${paidShopsCount} Paid Shops)`,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Verify Referral / Claim Reward on WhatsApp</span>
                </a>

                {milestoneClaimMsg && (
                  <p className="text-xs font-medium text-emerald-700">{milestoneClaimMsg}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 px-3.5 py-2.5">
                <div>
                  <div className="text-[11px] text-slate-500">{t(lang, 'yourReferralCode')}</div>
                  <div className="font-mono-num text-sm font-bold text-slate-900">
                    {draft.referralCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleShareReferral}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t(lang, 'shareOnWhatsApp')}</span>
                </button>
              </div>

              <div className="space-y-2 rounded-xl bg-white border border-slate-200 p-3.5">
                <div className="text-xs font-semibold text-slate-700">
                  Joined via a Friend&apos;s Referral Code?
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={referrerCodeInput}
                    onChange={(e) => {
                      setReferrerCodeInput(e.target.value.toUpperCase());
                      setReferralVerifyMsg('');
                    }}
                    placeholder="Enter Referral Code (e.g. BIZQ0360)"
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono-num uppercase text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyReferralCode}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-xs font-bold hover:bg-[#0055CC] transition-colors whitespace-nowrap"
                  >
                    Verify &amp; Credit ₹50
                  </button>
                </div>
                {referralVerifyMsg && (
                  <p className="text-xs font-medium text-emerald-700">{referralVerifyMsg}</p>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  {t(lang, 'upiWithdrawal')}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={upiInput}
                    onChange={(e) => {
                      setUpiInput(e.target.value);
                      setWithdrawMsg('');
                    }}
                    placeholder={t(lang, 'enterUpiId')}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={handleWithdrawRequest}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    {t(lang, 'withdrawBtn')}
                  </button>
                </div>
                {withdrawMsg && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    {withdrawMsg}
                  </div>
                )}

                {withdrawals.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    {withdrawals.map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between text-xs bg-white border border-slate-200 rounded-lg px-3 py-2"
                      >
                        <span className="font-mono-num text-slate-700">
                          ₹{w.amount} · {w.upiId}
                        </span>
                        <span
                          className={`font-semibold capitalize ${
                            w.status === 'approved'
                              ? 'text-emerald-700'
                              : w.status === 'rejected'
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {w.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Support, Backup & Privacy Policy */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-3">
            <div>
              <div className="text-sm font-bold text-slate-900">
                Backup, Support &amp; Privacy
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Download a copy of your shop data anytime, contact support, or read our Privacy Policy.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 space-y-1 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-slate-500 font-medium">Logged in as:</span>
                <span className="font-semibold text-slate-900">{draft.ownerEmail}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-slate-500 font-medium">App Support Email:</span>
                <span className="font-semibold text-[#006AFF]">{PUBLIC_SUPPORT_EMAIL}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  exportShopBackupData(draft);
                  setBackupToast(true);
                  setTimeout(() => setBackupToast(false), 2500);
                }}
                className="w-full min-h-[48px] rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>
                  {backupToast ? 'Backup File Downloaded!' : 'Backup Data (Download File)'}
                </span>
              </button>

              <a
                href={buildSupportMailtoUrl(draft.shopName, country.name)}
                className="w-full min-h-[48px] rounded-xl border border-[#006AFF]/30 bg-white px-4 py-3 text-sm font-bold text-[#006AFF] hover:bg-[#006AFF]/5 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Headphones className="w-4 h-4 shrink-0" />
                <span>Contact Support ({PUBLIC_SUPPORT_EMAIL})</span>
              </a>

              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <FileText className="w-4 h-4 text-[#006AFF] shrink-0" />
                <span>Privacy Policy</span>
              </button>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-200">
            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
              {savedToast && (
                <>
                  <Check className="w-4 h-4" /> Profile saved
                </>
              )}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#006AFF] text-sm font-semibold text-white hover:bg-[#0055CC]"
              >
                {t(lang, 'saveProfile')}
              </button>
            </div>
          </div>
        </form>
      </div>

      {showPrivacyModal && (
        <PrivacyPolicyModal onClose={() => setShowPrivacyModal(false)} />
      )}
    </div>
  );
};
