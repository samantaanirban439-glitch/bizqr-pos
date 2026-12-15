import { jsPDF } from 'jspdf';
import { Bill, CustomerOrder, ShopProfile } from '../types';
import { getCountryByCode } from '../data/countries';
import { isValidPhoneNumber, sanitizeShopName } from './storage';

function pdfCurrencyPrefix(symbol: string, code: string): string {
  // Standard jsPDF Helvetica only guarantees Latin-1 glyphs ($, GBP/£, EUR)
  if (symbol === '$' || symbol === '£') return symbol;
  if (symbol === '₹') return 'Rs. ';
  return `${code} `;
}

export function downloadSalesReportPdf(
  profile: ShopProfile,
  bills: Bill[],
  orders: CustomerOrder[],
  dateRangeLabel: string,
  fileSuffix: string
): void {
  const country = getCountryByCode(profile.countryCode);
  const cur = pdfCurrencyPrefix(country.currencySymbol, country.currencyCode);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizeShopName(profile.shopName), margin, y);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const cleanPhone = isValidPhoneNumber(profile.phone, country.code) ? profile.phone.trim() : '';
  const shopSub = [cleanPhone, profile.address].filter(Boolean).join('  |  ');
  if (shopSub) {
    const subLines = doc.splitTextToSize(shopSub, contentW) as string[];
    doc.text(subLines, margin, y);
    y += subLines.length * 4.5 + 1;
  }

  // Title & Date Range
  y += 2;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 106, 255);
  doc.text('Sales & Bill History Report', margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Period: ${dateRangeLabel}`, margin, y);
  doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - margin, y, {
    align: 'right',
  });
  y += 7;

  // Summary Metrics
  const totalRevenue = bills.reduce((sum, b) => sum + b.total, 0);
  const pendingQrRevenue = orders
    .filter((o) => o.status !== 'completed')
    .reduce((sum, o) => sum + o.total, 0);

  doc.setFillColor(247, 248, 250);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, 20, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL REVENUE (BILLS)', margin + 5, y + 6.5);
  doc.text('TOTAL BILLS', margin + contentW * 0.45, y + 6.5);
  doc.text('QR ORDERS', margin + contentW * 0.72, y + 6.5);

  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(`${cur}${totalRevenue.toFixed(2)}`, margin + 5, y + 14.5);
  doc.text(`${bills.length}`, margin + contentW * 0.45, y + 14.5);
  doc.text(
    `${orders.length}${pendingQrRevenue > 0 ? ` (+${cur}${pendingQrRevenue.toFixed(0)} pending)` : ''}`,
    margin + contentW * 0.72,
    y + 14.5
  );
  y += 28;

  // Itemized Bills Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Itemized Bill History', margin, y);
  y += 5;

  if (bills.length === 0 && orders.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('No bills or QR orders recorded for this period.', margin, y + 4);
  } else {
    for (const bill of bills) {
      const itemsText = bill.items
        .map(
          (it) =>
            `${it.qty}x ${it.name}${
              it.variantLabel && it.variantLabel !== '1 Pc' ? ` (${it.variantLabel})` : ''
            }`
        )
        .join(', ');
      const itemLines = doc.splitTextToSize(itemsText || 'No items', contentW - 42) as string[];
      const customerText = [bill.customerName, bill.customerPhone].filter(Boolean).join(' · ');
      const blockHeight = 11 + itemLines.length * 4.5 + (customerText ? 4.5 : 0);

      ensureSpace(blockHeight + 4);

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y, pageWidth - margin, y);
      y += 5;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(
        `${bill.billNumber}  ·  ${new Date(bill.createdAt).toLocaleString()}`,
        margin,
        y
      );
      doc.text(`${cur}${bill.total.toFixed(2)}`, pageWidth - margin, y, { align: 'right' });
      y += 4.5;

      if (customerText) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`Customer: ${customerText}`, margin, y);
        y += 4.5;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text(itemLines, margin, y);
      y += itemLines.length * 4.5 + 3;
    }

    if (orders.length > 0) {
      ensureSpace(16);
      y += 3;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('QR Customer Orders', margin, y);
      y += 5;

      for (const ord of orders) {
        const itemsText = ord.items
          .map((it) => `${it.qty}x ${it.name}${it.variant ? ` (${it.variant})` : ''}`)
          .join(', ');
        const itemLines = doc.splitTextToSize(itemsText, contentW - 42) as string[];
        const customerText = [
          ord.customerName,
          ord.customerPhone,
          ord.tableName,
          `[${ord.status}]`,
        ]
          .filter(Boolean)
          .join(' · ');
        const blockHeight = 15 + itemLines.length * 4.5;

        ensureSpace(blockHeight + 4);

        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y, pageWidth - margin, y);
        y += 5;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 23, 42);
        doc.text(
          `${ord.orderNumber}  ·  ${new Date(ord.createdAt).toLocaleString()}`,
          margin,
          y
        );
        doc.text(`${cur}${ord.total.toFixed(2)}`, pageWidth - margin, y, { align: 'right' });
        y += 4.5;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`Customer: ${customerText}`, margin, y);
        y += 4.5;

        doc.setFontSize(9);
        doc.setTextColor(51, 65, 85);
        doc.text(itemLines, margin, y);
        y += itemLines.length * 4.5 + 3;
      }
    }
  }

  // Footer on final page
  ensureSpace(12);
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Generated by BizQR POS (Local Storage Backup Report)', margin, y);

  doc.save(`BizQR-Sales-Report-${fileSuffix}.pdf`);
}
