import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, ExternalLink, Plus, Trash2, QrCode as QrIcon } from 'lucide-react';
import { MenuItem, ShopProfile } from '../types';
import { getCountryByCode } from '../data/countries';
import { t } from '../data/translations';
import { buildCustomerMenuUrl } from '../utils/storage';

interface QRTabProps {
  profile: ShopProfile;
  items: MenuItem[];
  onUpdateProfile: (updated: ShopProfile) => void;
  onPreviewMenu: (tableName?: string) => void;
}

export const QRTab: React.FC<QRTabProps> = ({
  profile,
  items,
  onUpdateProfile,
  onPreviewMenu,
}) => {
  const [mainQrDataUrl, setMainQrDataUrl] = useState<string>('');
  const [tableQrs, setTableQrs] = useState<Record<string, string>>({});
  const [newTableName, setNewTableName] = useState('');

  const lang = profile.language;
  const country = getCountryByCode(profile.countryCode);

  useEffect(() => {
    let active = true;
    const generateAll = async () => {
      try {
        const mainUrl = buildCustomerMenuUrl(profile, items);
        const mainPng = await QRCode.toDataURL(mainUrl, {
          width: 480,
          margin: 2,
          color: { dark: '#0F172A', light: '#FFFFFF' },
        });
        if (active) setMainQrDataUrl(mainPng);

        const nextTableQrs: Record<string, string> = {};
        for (const table of profile.tables) {
          const tableUrl = buildCustomerMenuUrl(profile, items, table);
          nextTableQrs[table] = await QRCode.toDataURL(tableUrl, {
            width: 320,
            margin: 2,
            color: { dark: '#0F172A', light: '#FFFFFF' },
          });
        }
        if (active) setTableQrs(nextTableQrs);
      } catch {
        // Ignore QR generation errors
      }
    };
    generateAll();
    return () => {
      active = false;
    };
  }, [profile, items]);

  const downloadBrandedQr = async (qrSrc: string, label?: string) => {
    if (!qrSrc) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top accent bar
    ctx.fillStyle = '#006AFF';
    ctx.fillRect(0, 0, canvas.width, 18);

    // Shop name
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(profile.shopName, canvas.width / 2, 95, 640);

    // Subtitle / Table label
    ctx.fillStyle = '#475569';
    ctx.font = '600 24px sans-serif';
    ctx.fillText(
      label ? `${label} · ${t(lang, 'scanPrompt')}` : t(lang, 'scanPrompt'),
      canvas.width / 2,
      142,
      640
    );

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 120, 190, 480, 480);

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 22px sans-serif';
      ctx.fillText(profile.phone || profile.address || 'Digital Menu & Instant Order', canvas.width / 2, 740, 640);

      ctx.fillStyle = '#64748B';
      ctx.font = '500 18px sans-serif';
      ctx.fillText('Powered by BizQR POS', canvas.width / 2, 845);

      const link = document.createElement('a');
      link.download = `${profile.shopName.replace(/\s+/g, '-').toLowerCase()}-${
        label ? label.replace(/\s+/g, '-').toLowerCase() : 'shop'
      }-qr.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrSrc;
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTableName.trim();
    if (!cleaned) return;
    if (profile.tables.includes(cleaned)) {
      setNewTableName('');
      return;
    }
    onUpdateProfile({
      ...profile,
      tables: [...profile.tables, cleaned],
    });
    setNewTableName('');
  };

  const handleRemoveTable = (table: string) => {
    onUpdateProfile({
      ...profile,
      tables: profile.tables.filter((tb) => tb !== table),
    });
  };

  const categoryDisplay =
    profile.category === 'Custom' ? profile.customCategory || 'Shop' : profile.category;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Shop QR Card */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 flex flex-col items-center text-center">
          <div className="w-full flex items-center justify-between mb-4 no-print">
            <h2 className="text-base font-bold text-slate-900">{t(lang, 'shopQR')}</h2>
            <span className="text-xs text-slate-500">
              {categoryDisplay} · {country.currencySymbol}
            </span>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 bg-white">
            {mainQrDataUrl ? (
              <img
                src={mainQrDataUrl}
                alt={`${profile.shopName} QR Code`}
                className="w-56 h-56 sm:w-64 sm:h-64 object-contain"
              />
            ) : (
              <div className="w-56 h-56 flex items-center justify-center bg-slate-50 rounded-xl">
                <QrIcon className="w-10 h-10 text-slate-300" />
              </div>
            )}
          </div>

          <div className="mt-4 space-y-1">
            <div className="text-lg font-bold text-slate-900">{profile.shopName}</div>
            <p className="text-xs text-slate-500">{t(lang, 'scanPrompt')}</p>
            {profile.address && <p className="text-xs text-slate-400">{profile.address}</p>}
          </div>

          <div className="mt-6 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 no-print">
            <button
              type="button"
              onClick={() => downloadBrandedQr(mainQrDataUrl)}
              className="min-h-[44px] rounded-xl bg-[#006AFF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0055CC] transition-colors flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>{t(lang, 'downloadQR')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>{t(lang, 'printQR')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onPreviewMenu()}
            className="mt-2.5 w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 no-print"
          >
            <ExternalLink className="w-4 h-4 text-[#006AFF]" />
            <span>{t(lang, 'previewMenu')}</span>
          </button>
        </section>

        {/* Table QR Codes Section */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6 space-y-5 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">{t(lang, 'tableQRs')}</h2>
              <p className="text-xs text-slate-500">
                Separate QR codes per table or counter so orders show table number.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddTable} className="flex gap-2">
            <input
              type="text"
              value={newTableName}
              onChange={(e) => setNewTableName(e.target.value)}
              placeholder="e.g. Table 4 or Window Seat"
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#006AFF]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'addTable')}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {profile.tables.map((table) => (
              <div
                key={table}
                className="rounded-xl border border-slate-200 p-4 flex items-center gap-3.5 bg-slate-50/40"
              >
                {tableQrs[table] ? (
                  <img
                    src={tableQrs[table]}
                    alt={`${table} QR`}
                    className="w-20 h-20 rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg bg-slate-100 shrink-0" />
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 truncate">{table}</span>
                    {profile.tables.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTable(table)}
                        aria-label={`Remove ${table}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadBrandedQr(tableQrs[table], table)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewMenu(table)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#006AFF] hover:bg-slate-100 flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
