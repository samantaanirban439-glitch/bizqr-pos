import React, { useMemo, useState } from 'react';
import { QrCode, X, ChevronRight, UserPlus } from 'lucide-react';
import { LanguageCode } from '../types';
import { LANGUAGES, t } from '../data/translations';
import {
  SUPER_ADMIN_EMAIL,
  getAllUsers,
  seedInitialDemoDataIfNeeded,
} from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  onLogin: (email: string) => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
}

const GoogleLogo: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.2 7.21 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5 14.01c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.15H1.01C.37 7.43 0 8.87 0 11.65c0 2.78.37 4.22 1.01 5.5l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.85l3.99 3.14c.98-2.96 3.74-5.24 7-5.24Z"
    />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLogin,
  language,
  onChangeLanguage,
}) => {
  const [showAccountPopup, setShowAccountPopup] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [error, setError] = useState('');

  const quickAccounts = useMemo(() => {
    seedInitialDemoDataIfNeeded();
    const stored = getAllUsers();
    const defaults = [
      { email: 'raj.tea@gmail.com', name: 'Rajesh Sharma · Sharma Chai & Snacks' },
      { email: 'brooklyn.roast@gmail.com', name: 'Maya Lin · Brooklyn Roast Coffee' },
    ];
    const map = new Map<string, { email: string; name: string }>();
    for (const d of defaults) map.set(d.email, d);
    for (const u of stored) {
      if (u.email !== SUPER_ADMIN_EMAIL && !map.has(u.email)) {
        map.set(u.email, { email: u.email, name: u.name });
      }
    }
    return Array.from(map.values()).slice(0, 4);
  }, []);

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!cleaned) {
      setError('Please enter your Gmail address');
      return;
    }
    const normalized = cleaned.includes('@') ? cleaned : `${cleaned}@gmail.com`;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setError('Please enter a valid Gmail address');
      return;
    }
    setError('');
    setShowAccountPopup(false);
    onLogin(normalized);
  };

  const handlePickAccount = (email: string) => {
    setShowAccountPopup(false);
    onLogin(email);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#006AFF] flex items-center justify-center text-white">
            <QrCode className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            {t(language, 'appTitle')}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <PWAInstallButton />
          <select
            aria-label={t(language, 'language')}
            value={language}
            onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:border-[#006AFF]"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Main Clean Login Section */}
      <main className="w-full max-w-5xl mx-auto my-auto py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-5">
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
            Run your shop from a single QR code and WhatsApp bill.
          </h1>
          <p className="text-base text-slate-600 max-w-lg leading-relaxed">
            {t(language, 'tagline')}. Works offline in your browser with zero database cost.
          </p>

          <div className="pt-3 grid grid-cols-3 gap-4 max-w-md border-t border-slate-200">
            <div>
              <div className="font-mono-num text-lg font-bold text-slate-900">195+</div>
              <div className="text-xs text-slate-500">World currencies</div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-bold text-slate-900">3 Days</div>
              <div className="text-xs text-slate-500">Free full trial</div>
            </div>
            <div>
              <div className="font-mono-num text-lg font-bold text-slate-900">1 Tap</div>
              <div className="text-xs text-slate-500">WhatsApp receipt</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="w-full max-w-md mx-auto rounded-2xl bg-white border border-slate-200 p-7 sm:p-9 shadow-sm text-center space-y-6">
            <div className="w-12 h-12 rounded-2xl bg-[#006AFF]/10 text-[#006AFF] flex items-center justify-center mx-auto">
              <QrCode className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-slate-900">{t(language, 'appTitle')}</h2>
              <p className="text-sm text-slate-500">
                Sign in with your Gmail to open your shop counter
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setError('');
                setShowAccountPopup(true);
              }}
              className="w-full min-h-[52px] rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 hover:border-slate-400 active:scale-[0.99] transition-all flex items-center justify-center gap-3 shadow-xs"
            >
              <GoogleLogo className="w-5 h-5 shrink-0" />
              <span>{t(language, 'continueWithGoogle')}</span>
            </button>

            <p className="text-xs text-slate-400">
              Instant local setup · Start your 3-day free trial
            </p>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center text-xs text-slate-400">
        BizQR POS · Local-first browser storage · Installable PWA
      </footer>

      {/* Google Account Selection Popup */}
      {showAccountPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-chooser-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            {/* Popup Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <GoogleLogo className="w-5 h-5 shrink-0" />
                <span className="text-sm font-semibold text-slate-700">Sign in with Google</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAccountPopup(false)}
                aria-label="Close"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <h3 id="google-chooser-title" className="text-lg font-bold text-slate-900">
                  Choose an account
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">to continue to BizQR POS</p>
              </div>

              {/* Quick Accounts List */}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {quickAccounts.map((acc) => {
                  const initial = (acc.name.trim().charAt(0) || acc.email.charAt(0)).toUpperCase();
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => handlePickAccount(acc.email)}
                      className="w-full min-h-[58px] px-4 py-3 bg-white hover:bg-slate-50 transition-colors flex items-center gap-3.5 text-left"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#006AFF] text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {acc.name}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{acc.email}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>

              {/* Use Another / Type Any Gmail */}
              <form onSubmit={handleCustomSubmit} className="space-y-3 pt-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <UserPlus className="w-4 h-4 text-slate-500" />
                  <span>Use another Gmail account</span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="email"
                    autoComplete="email"
                    autoFocus
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter Gmail (e.g. yourshop@gmail.com)"
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#006AFF]/20 focus:border-[#006AFF]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#006AFF] text-white text-sm font-semibold hover:bg-[#0055CC] transition-colors whitespace-nowrap shrink-0"
                  >
                    Continue
                  </button>
                </div>

                {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
