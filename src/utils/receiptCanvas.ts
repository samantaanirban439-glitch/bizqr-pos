import QRCode from 'qrcode';
import { Bill, MenuItem, ShopProfile } from '../types';
import { getCountryByCode } from '../data/countries';
import {
  getPaymentFieldMeta,
  getShopItems,
  isValidPhoneNumber,
  sanitizeShopName,
} from './storage';

export const APP_DOWNLOAD_URL =
  'https://play.google.com/store/apps/details?id=com.bizqr.pos';
export const APP_DOWNLOAD_SHORT_TEXT = 'play.google.com/store/apps/details?id=com.bizqr.pos';

export function buildPaymentQrValue(
  paymentInfo: string,
  shopName: string,
  amount?: number
): string {
  const raw = paymentInfo.trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('upi://')) {
    return raw;
  }
  // Looks like a UPI ID (e.g. name@okaxis)
  if (raw.includes('@') && !raw.includes(' ')) {
    const params = new URLSearchParams({
      pa: raw,
      pn: shopName || 'Shop',
      cu: 'INR',
    });
    if (amount && amount > 0) {
      params.set('am', amount.toFixed(2));
    }
    return `upi://pay?${params.toString()}`;
  }
  return raw;
}

export async function buildPaymentQrDataUrl(
  paymentInfo: string,
  shopName: string,
  amount?: number
): Promise<string> {
  const value = buildPaymentQrValue(paymentInfo, shopName, amount);
  if (!value) return '';
  try {
    return await QRCode.toDataURL(value, {
      width: 280,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    });
  } catch {
    return '';
  }
}

async function buildUrlQrDataUrl(url: string, width = 220): Promise<string> {
  try {
    return await QRCode.toDataURL(url, {
      width,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    });
  } catch {
    return '';
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || !text.trim()) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawThumbnailSquare(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  fallbackLetter: string,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  traceRoundedRect(ctx, x, y, size, size, 6);
  ctx.clip();

  if (img && img.width > 0 && img.height > 0) {
    const side = Math.min(img.width, img.height);
    const sx = (img.width - side) / 2;
    const sy = (img.height - side) / 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, size, size);
    ctx.drawImage(img, sx, sy, side, side, x, y, size, size);
  } else {
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackLetter.toUpperCase() || '•', x + size / 2, y + size / 2 + 1);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  traceRoundedRect(ctx, x, y, size, size, 6);
  ctx.stroke();
  ctx.restore();
}

export interface GeneratedReceipt {
  dataUrl: string;
  blob: Blob;
  file: File;
}

export async function generateReceiptPng(
  profile: ShopProfile,
  bill: Bill,
  menuItems?: MenuItem[]
): Promise<GeneratedReceipt> {
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;

  const logicalWidth = 600;
  const outerPad = 14;
  const paperX = outerPad;
  const paperW = logicalWidth - outerPad * 2;
  const contentPadX = 28;
  const padLeft = paperX + contentPadX;
  const padRight = paperX + paperW - contentPadX;
  const innerW = paperW - contentPadX * 2;

  const resolvedMenu =
    menuItems && menuItems.length > 0 ? menuItems : getShopItems(profile.ownerEmail);

  // Load uploaded product thumbnails for each line item
  const itemImages = await Promise.all(
    bill.items.map(async (it) => {
      const match =
        resolvedMenu.find((m) => m.id === it.itemId) ||
        resolvedMenu.find((m) => m.name.toLowerCase() === it.name.toLowerCase());
      const src = match?.imageUrl || '';
      return src ? loadImage(src) : null;
    })
  );

  // Load uploaded shopkeeper payment QR only (never auto-generate from UPI ID)
  const payQrImg = profile.paymentQrDataUrl
    ? await loadImage(profile.paymentQrDataUrl)
    : null;

  // Prepare BizQR POS Play Store promotional QR
  const appQrDataUrl = await buildUrlQrDataUrl(APP_DOWNLOAD_URL, 220);
  const appQrImg = await loadImage(appQrDataUrl);

  const scratch = document.createElement('canvas');
  const sCtx = scratch.getContext('2d');
  if (!sCtx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const fontStack =
    '"Noto Sans Bengali", "Hind Siliguri", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const monoStack = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  const cleanShopName = sanitizeShopName(profile.shopName);
  const validPhone = isValidPhoneNumber(profile.phone, country.code) ? profile.phone.trim() : '';

  sCtx.font = `bold 26px ${fontStack}`;
  const shopNameLines = wrapText(sCtx, cleanShopName, innerW);

  sCtx.font = `14px ${fontStack}`;
  const addressLines = profile.address ? wrapText(sCtx, profile.address, innerW) : [];

  const thumbSize = 36;
  const itemTextXOffset = thumbSize + 12;
  const qtyColRight = padRight - 102;
  const itemMaxTextW = qtyColRight - (padLeft + itemTextXOffset) - 18;

  const preparedItems = bill.items.map((it, idx) => {
    sCtx.font = `600 14px ${fontStack}`;
    const nameLines = wrapText(sCtx, it.name, itemMaxTextW);
    const variantLabel = it.variantLabel?.trim() || '1 Pc';
    return {
      ...it,
      img: itemImages[idx],
      nameLines: nameLines.length > 0 ? nameLines : [it.name],
      variantLabel,
      unitInfo: `${variantLabel} · ${sym}${it.unitPrice.toFixed(2)}`,
      lineTotal: `${sym}${(it.unitPrice * it.qty).toFixed(2)}`,
    };
  });

  const payMeta = getPaymentFieldMeta(country.code);
  const rawPaymentText = profile.paymentInfo.trim();
  const formattedPaymentText = rawPaymentText
    ? country.code === 'IN'
      ? /^https?:\/\//i.test(rawPaymentText)
        ? `Pay Link: ${rawPaymentText}`
        : /^upi\s*id\s*:/i.test(rawPaymentText)
        ? rawPaymentText
        : `UPI ID: ${rawPaymentText}`
      : `${payMeta.shortLabel}: ${rawPaymentText}`
    : '';

  sCtx.font = `600 13px ${monoStack}`;
  const payInfoLines = formattedPaymentText
    ? wrapText(sCtx, formattedPaymentText, innerW - 32)
    : [];

  const greetingText =
    profile.language === 'bn'
      ? 'নমস্কার ও ধন্যবাদ! আবার আসবেন।'
      : 'Thank You! Please Visit Again.';

  const promoHeaderText = 'Generated via BizQR POS — Create Free Digital Menu & Bills';
  sCtx.font = `bold 12px ${fontStack}`;
  const promoHeaderLines = wrapText(sCtx, promoHeaderText, innerW - 28);

  sCtx.font = `11px ${monoStack}`;
  const promoUrlLines = wrapText(sCtx, APP_DOWNLOAD_SHORT_TEXT, innerW - 28);

  // Compute exact dynamic height
  const discountAmt = bill.discountAmount && bill.discountAmount > 0 ? bill.discountAmount : 0;
  const hasDiscount = discountAmt > 0;
  const hasTax = bill.taxRate > 0 && bill.taxAmount > 0;
  const hasTip = bill.tipAmount > 0;
  const hasPaymentSection = Boolean(payQrImg || payInfoLines.length > 0);
  const customerLabel = [bill.customerName, bill.customerPhone].filter(Boolean).join(' · ');

  let calcY = outerPad + 36;
  calcY += shopNameLines.length * 32;
  if (addressLines.length > 0) calcY += addressLines.length * 19 + 4;
  if (validPhone) calcY += 20;
  calcY += 26; // divider
  calcY += 44; // invoice number & date/time
  if (customerLabel) calcY += 20;
  calcY += 22; // divider
  calcY += 24; // table headers
  for (const it of preparedItems) {
    const textBlockH = it.nameLines.length * 18 + 18;
    calcY += Math.max(thumbSize + 8, textBlockH + 8);
  }
  calcY += 20; // divider
  calcY += 24; // subtotal
  if (hasDiscount) calcY += 24;
  if (hasTax) calcY += 24;
  if (hasTip) calcY += 24;
  calcY += 48; // GRAND TOTAL

  let payBoxHeight = 0;
  if (hasPaymentSection) {
    if (payQrImg) {
      payBoxHeight = 28 + 12 + 142; // "Scan to Pay" + gap + QR image
      if (payInfoLines.length > 0) {
        payBoxHeight += 20 + payInfoLines.length * 18 + 12;
      } else {
        payBoxHeight += 16;
      }
    } else {
      // Only UPI ID text (no QR uploaded)
      payBoxHeight = 22 + payInfoLines.length * 18;
    }
    calcY += 22 + payBoxHeight + 12;
  }

  calcY += 24; // divider
  calcY += 34; // greeting

  const promoQrSize = 104;
  const promoBoxHeight =
    20 +
    promoHeaderLines.length * 17 +
    10 +
    (appQrImg ? promoQrSize + 14 : 0) +
    promoUrlLines.length * 15 +
    14;
  calcY += promoBoxHeight + 28 + outerPad;

  const logicalHeight = Math.max(460, calcY);
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = logicalWidth * dpr;
  canvas.height = logicalHeight * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to render receipt canvas');
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Outer neutral table backdrop for crisp paper contrast
  ctx.fillStyle = '#E8EEF5';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  const paperTop = outerPad;
  const paperBottom = logicalHeight - outerPad;
  const toothW = 12;
  const toothH = 6;

  // Draw thermal paper sheet with subtle serrated top & bottom edges
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.10)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#FCFBF7';
  ctx.beginPath();
  ctx.moveTo(paperX, paperTop + toothH);
  for (let x = paperX; x < paperX + paperW; x += toothW) {
    const mid = Math.min(x + toothW / 2, paperX + paperW);
    const end = Math.min(x + toothW, paperX + paperW);
    ctx.lineTo(mid, paperTop);
    ctx.lineTo(end, paperTop + toothH);
  }
  ctx.lineTo(paperX + paperW, paperBottom - toothH);
  for (let x = paperX + paperW; x > paperX; x -= toothW) {
    const mid = Math.max(x - toothW / 2, paperX);
    const end = Math.max(x - toothW, paperX);
    ctx.lineTo(mid, paperBottom);
    ctx.lineTo(end, paperBottom - toothH);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle paper border
  ctx.save();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const drawDashedDivider = (lineY: number) => {
    ctx.save();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(padLeft, lineY);
    ctx.lineTo(padRight, lineY);
    ctx.stroke();
    ctx.restore();
  };

  let y = paperTop + 38;

  // 1. Header Section (Shop Info)
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.font = `bold 26px ${fontStack}`;
  for (const line of shopNameLines) {
    ctx.fillText(line, logicalWidth / 2, y);
    y += 32;
  }

  ctx.fillStyle = '#475569';
  ctx.font = `14px ${fontStack}`;
  if (addressLines.length > 0) {
    y += 2;
    for (const line of addressLines) {
      ctx.fillText(line, logicalWidth / 2, y);
      y += 19;
    }
  }
  if (validPhone) {
    y += 2;
    ctx.fillText(`Tel: ${validPhone}`, logicalWidth / 2, y);
    y += 19;
  }

  y += 8;
  drawDashedDivider(y);
  y += 24;

  // Invoice Number + Date & Time
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = `bold 14px ${monoStack}`;
  ctx.fillText(`BILL #${bill.billNumber}`, padLeft, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = `13px ${fontStack}`;
  ctx.fillText(new Date(bill.createdAt).toLocaleString(), padRight, y);
  y += 22;

  if (customerLabel) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = `13px ${fontStack}`;
    ctx.fillText(`Customer: ${customerLabel}`, padLeft, y);
    y += 20;
  }

  y += 4;
  drawDashedDivider(y);
  y += 22;

  // 2. Itemized List Header
  ctx.fillStyle = '#64748B';
  ctx.font = `bold 11px ${monoStack}`;
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', padLeft, y);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', qtyColRight, y);
  ctx.fillText('PRICE', padRight, y);
  y += 16;

  // Line items with Product Thumbnails, Variant, Qty & Price
  for (const it of preparedItems) {
    const rowStartY = y;
    drawThumbnailSquare(ctx, it.img, it.name.charAt(0), padLeft, rowStartY, thumbSize);

    const textX = padLeft + itemTextXOffset;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 14px ${fontStack}`;
    it.nameLines.forEach((line, idx) => {
      ctx.fillText(line, textX, rowStartY + 13 + idx * 18);
    });

    const variantY = rowStartY + 13 + it.nameLines.length * 18;
    ctx.fillStyle = '#64748B';
    ctx.font = `12px ${fontStack}`;
    ctx.fillText(it.unitInfo, textX, variantY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#334155';
    ctx.font = `600 14px ${monoStack}`;
    ctx.fillText(`x${it.qty}`, qtyColRight, rowStartY + 15);

    ctx.fillStyle = '#0F172A';
    ctx.font = `bold 14px ${monoStack}`;
    ctx.fillText(it.lineTotal, padRight, rowStartY + 15);

    const textBlockH = it.nameLines.length * 18 + 18;
    y += Math.max(thumbSize + 8, textBlockH + 8);
  }

  y += 4;
  drawDashedDivider(y);
  y += 24;

  // 3. Subtotal, GST / Tax Breakdown & GRAND TOTAL
  const drawSummaryRow = (label: string, val: string, isGrandTotal = false) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = isGrandTotal ? '#0F172A' : '#475569';
    ctx.font = isGrandTotal ? `bold 18px ${fontStack}` : `14px ${fontStack}`;
    ctx.fillText(label, padLeft, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = isGrandTotal ? `bold 21px ${monoStack}` : `600 14px ${monoStack}`;
    ctx.fillText(val, padRight, y);
    y += isGrandTotal ? 34 : 23;
  };

  drawSummaryRow('Subtotal', `${sym}${bill.subtotal.toFixed(2)}`);
  if (hasDiscount) {
    const discLabel =
      bill.discountMode === 'percent' && bill.discountValue
        ? `Discount (${bill.discountValue}%)`
        : 'Discount';
    drawSummaryRow(discLabel, `-${sym}${discountAmt.toFixed(2)}`);
  }
  if (hasTax) {
    drawSummaryRow(`${bill.taxLabel} (${bill.taxRate}%)`, `${sym}${bill.taxAmount.toFixed(2)}`);
  }
  if (hasTip) {
    drawSummaryRow('Tip', `${sym}${bill.tipAmount.toFixed(2)}`);
  }

  y += 4;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padLeft, y - 8);
  ctx.lineTo(padRight, y - 8);
  ctx.stroke();

  y += 16;
  drawSummaryRow('GRAND TOTAL', `${sym}${bill.total.toFixed(2)}`, true);

  // 4. Shopkeeper Payment Section (Uploaded QR Image and/or UPI ID Text)
  if (hasPaymentSection) {
    y += 2;
    drawDashedDivider(y);
    y += 18;

    const boxTop = y;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    traceRoundedRect(ctx, padLeft, boxTop, innerW, payBoxHeight, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';

    if (payQrImg) {
      let innerY = boxTop + 26;
      ctx.fillStyle = '#0F172A';
      ctx.font = `bold 13px ${fontStack}`;
      ctx.fillText('Scan to Pay', logicalWidth / 2, innerY);
      innerY += 12;

      const maxQrDim = 142;
      const aspect = payQrImg.width / Math.max(1, payQrImg.height);
      const drawW = aspect >= 1 ? maxQrDim : Math.round(maxQrDim * aspect);
      const drawH = aspect >= 1 ? Math.round(maxQrDim / aspect) : maxQrDim;
      const qrX = (logicalWidth - drawW) / 2;
      const qrY = innerY + Math.round((maxQrDim - drawH) / 2);
      ctx.drawImage(payQrImg, qrX, qrY, drawW, drawH);
      innerY += maxQrDim + 20;

      if (payInfoLines.length > 0) {
        ctx.fillStyle = '#334155';
        ctx.font = `600 13px ${monoStack}`;
        for (const line of payInfoLines) {
          ctx.fillText(line, logicalWidth / 2, innerY);
          innerY += 18;
        }
      }
    } else if (payInfoLines.length > 0) {
      let innerY = boxTop + 26;
      ctx.fillStyle = '#0F172A';
      ctx.font = `600 13px ${monoStack}`;
      for (const line of payInfoLines) {
        ctx.fillText(line, logicalWidth / 2, innerY);
        innerY += 18;
      }
    }

    y = boxTop + payBoxHeight + 12;
  }

  // 5. Dynamic Language Greeting
  y += 8;
  drawDashedDivider(y);
  y += 26;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = `bold 15px ${fontStack}`;
  ctx.fillText(greetingText, logicalWidth / 2, y);
  y += 20;

  // 6. App Promotion & Download QR Footer Box
  const promoBoxTop = y;
  ctx.save();
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 3]);
  traceRoundedRect(ctx, padLeft, promoBoxTop, innerW, promoBoxHeight, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  let promoY = promoBoxTop + 20;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = `bold 12px ${fontStack}`;
  for (const line of promoHeaderLines) {
    ctx.fillText(line, logicalWidth / 2, promoY);
    promoY += 17;
  }

  if (appQrImg) {
    promoY += 2;
    const qrX = (logicalWidth - promoQrSize) / 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qrX - 4, promoY - 4, promoQrSize + 8, promoQrSize + 8);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.strokeRect(qrX - 4, promoY - 4, promoQrSize + 8, promoQrSize + 8);
    ctx.drawImage(appQrImg, qrX, promoY, promoQrSize, promoQrSize);
    promoY += promoQrSize + 16;
  }

  ctx.fillStyle = '#475569';
  ctx.font = `11px ${monoStack}`;
  for (const line of promoUrlLines) {
    ctx.fillText(line, logicalWidth / 2, promoY);
    promoY += 15;
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to create PNG blob'));
    }, 'image/png');
  });

  const file = new File([blob], `BizQR-Receipt-${bill.billNumber}.png`, {
    type: 'image/png',
  });

  return { dataUrl, blob, file };
}

export function triggerReceiptDownload(dataUrl: string, billNumber: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `BizQR-Receipt-${billNumber}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
