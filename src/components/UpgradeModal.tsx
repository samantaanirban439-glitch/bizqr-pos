import React, { useState } from 'react';
import { Lock, CreditCard, X, Store, Mail, Info, AlertCircle, Loader2 } from 'lucide-react';
import { ShopProfile } from '../types';
import { getCountryByCode, getSubscriptionPrice } from '../data/countries';
import { t } from '../data/translations';
import { buildSupportMailtoUrl, purchaseGooglePlaySubscription } from '../utils/storage';

interface UpgradeModalProps {
  profile: ShopProfile;
  onActivateAutoPay: (updatedProfile: ShopProfile) => void;
  onOpenProfile: () => void;
  onClose: () => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  profile,
  onActivateAutoPay,
  onOpenProfile,
  onClose,
}) => {
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [billingMessage, setBillingMessage] = useState<string>('');
  const lang = profile.language;
  const country = getCountryByCode(profile.countryCode);
  const subPrice = getSubscriptionPrice(profile.countryCode);

  const handleSubscribe = async () => {
    if (isPurchasing) return;
    setIsPurchasing(true);
    setBillingMessage('');
    try {
      const result = await purchaseGooglePlaySubscription(profile);
      if (result.ok && result.profile) {
        onActivateAutoPay(result.profile);
      } else {
        setBillingMessage(result.message);
      }
    } finally {
      setIsPurchasing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-900">{t(lang, 'upgradeRequired')}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{t(lang, 'upgradeDesc')}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                3-day free trial, then {subPrice.label} via Google Play
              </div>
              <div className="text-sm font-bold text-slate-900">
                BizQR POS Pro · {country.name}
              </div>
            </div>
            <div className="font-mono-num text-xl font-bold text-[#006AFF]">{subPrice.label}</div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isPurchasing}
            onClick={handleSubscribe}
            className="w-full min-h-[48px] rounded-xl bg-[#006AFF] text-white text-sm font-bold hover:bg-[#0055CC] disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            {isPurchasing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Connecting to Google Play...</span>
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4" />
                <span>Subscribe via Google Play · {subPrice.label}</span>
              </>
            )}
          </button>

          {billingMessage && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-950 leading-relaxed flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{billingMessage}</span>
            </div>
          )}

          <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-3 text-xs text-blue-950 leading-relaxed flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#006AFF] shrink-0 mt-0.5" />
            <span>
              <strong>Using a Computer, Laptop, or iPhone?</strong> Activate your subscription on
              any Android phone via Google Play first, then sign in with the same Gmail on your
              computer browser to unlock Pro features.
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center justify-center gap-2"
          >
            <Store className="w-4 h-4" />
            <span>
              {t(lang, 'shopProfile')}
              {profile.countryCode === 'IN' ? ' & Refer & Earn ₹50' : ''}
            </span>
          </button>

          <a
            href={buildSupportMailtoUrl(profile.shopName, country.name)}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 flex items-center justify-center gap-2"
          >
            <Mail className="w-4 h-4 text-[#006AFF]" />
            <span>Contact Support</span>
          </a>
        </div>
      </div>
    </div>
  );
};
