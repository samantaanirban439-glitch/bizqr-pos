import React from 'react';
import { X, ShieldCheck, HardDrive, Lock, Mail, Ban } from 'lucide-react';

interface PrivacyPolicyModalProps {
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#006AFF]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Privacy Policy</h2>
              <p className="text-xs text-slate-500">BizQR POS · Last updated December 2026</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Privacy Policy"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm text-slate-700 leading-relaxed">
          <p className="text-xs text-slate-500">
            This Privacy Policy explains how <strong>BizQR POS</strong> handles information when you
            use our mobile and web point-of-sale application.
          </p>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <HardDrive className="w-4 h-4 text-[#006AFF]" />
              <span>1. 100% Local Device Storage</span>
            </div>
            <p className="text-xs text-slate-600">
              BizQR POS stores all of your shop profile details, product catalog, uploaded photos,
              customer bills, QR orders, and sales analytics locally on your own device using
              browser storage (LocalStorage and IndexedDB). Your business records remain under your
              control on your device and are not uploaded to external remote databases.
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Lock className="w-4 h-4 text-[#006AFF]" />
              <span>2. Google Sign-In Authentication</span>
            </div>
            <p className="text-xs text-slate-600">
              Google Sign-In is used solely to authenticate your session and identify your local shop
              profile on your device. We do not access your private Google Drive, Gmail messages, or
              device contacts.
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Ban className="w-4 h-4 text-[#006AFF]" />
              <span>3. Zero Sale or Sharing of User Data</span>
            </div>
            <p className="text-xs text-slate-600">
              BizQR POS never sells, rents, or trades your personal information, customer phone
              numbers, or sales history to third-party advertisers, data brokers, or marketing
              networks. WhatsApp billing links open directly on your device only when you choose to
              share a receipt or order.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-bold text-slate-900">4. Data Deletion &amp; Your Control</h3>
            <p className="text-xs text-slate-600">
              To request account or data deletion, please email support at{' '}
              <a
                href="mailto:kiddolearn.test@gmail.com"
                className="font-semibold text-[#006AFF] hover:underline"
              >
                kiddolearn.test@gmail.com
              </a>
              .
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#006AFF] shrink-0" />
              <div>
                <div className="text-xs font-bold text-slate-900">Contact &amp; Privacy Support</div>
                <a
                  href="mailto:kiddolearn.test@gmail.com"
                  className="text-xs font-semibold text-[#006AFF] hover:underline"
                >
                  kiddolearn.test@gmail.com
                </a>
              </div>
            </div>
          </section>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#006AFF] text-sm font-semibold text-white hover:bg-[#0055CC]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
