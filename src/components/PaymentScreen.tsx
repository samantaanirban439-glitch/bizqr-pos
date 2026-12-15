import React, { useState } from 'react';
import { Check, Copy, ExternalLink, QrCode, ShieldCheck } from 'lucide-react';
import { PaymentRouteParams, sanitizeShopName } from '../utils/storage';

interface PaymentScreenProps {
  payment: PaymentRouteParams;
}

export const PaymentScreen: React.FC<PaymentScreenProps> = ({ payment }) => {
  const [copied, setCopied] = useState(false);

  const cleanShop = sanitizeShopName(payment.shopName);
  const cleanUpi = payment.upiId.trim();
  const parsedAmount = Number(payment.amount);
  const exactAmount =
    Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount.toFixed(2) : '0.00';

  const upiIntentUrl = `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
    cleanShop
  )}&am=${encodeURIComponent(exactAmount)}&cu=${encodeURIComponent(payment.currency || 'INR')}`;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(cleanUpi);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked cleanly
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-sm p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#006AFF] text-white flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Direct UPI Payment
              </div>
              <h1 className="text-base font-bold text-slate-900 truncate">{cleanShop}</h1>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Exact Bill</span>
          </span>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 text-center space-y-1">
          <div className="text-xs font-semibold text-slate-500">Exact Amount to Pay</div>
          <div className="font-mono-num text-4xl font-extrabold text-[#006AFF] tracking-tight">
            ₹{exactAmount}
          </div>
          <div className="text-xs text-slate-500 pt-1">Paying to {cleanShop}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">Merchant UPI ID</div>
            <div className="font-mono-num text-sm font-bold text-slate-900 truncate">
              {cleanUpi}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyUpi}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy UPI ID</span>
              </>
            )}
          </button>
        </div>

        <a
          href={upiIntentUrl}
          className="w-full min-h-[54px] rounded-2xl bg-[#006AFF] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#0055CC] transition-colors flex items-center justify-center gap-2 shadow-xs"
        >
          <span>Pay Now (GPay / PhonePe / Paytm)</span>
          <ExternalLink className="w-4 h-4 shrink-0" />
        </a>

        <p className="text-center text-xs text-slate-500 leading-relaxed">
          Tapping Pay Now opens your UPI app with ₹{exactAmount} pre-filled. On desktop, copy the
          UPI ID above to pay from your phone.
        </p>
      </div>
    </div>
  );
};
