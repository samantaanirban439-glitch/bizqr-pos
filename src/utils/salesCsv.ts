import { Bill, CustomerOrder, ShopProfile, UdhaarEntry } from '../types';
import { getCountryByCode } from '../data/countries';
import { getCreditBookLabel, sanitizeShopName } from './storage';

function csvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadSalesCsv(
  profile: ShopProfile,
  bills: Bill[],
  orders: CustomerOrder[],
  udhaarEntries: UdhaarEntry[],
  fileSuffix: string
): void {
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;
  const shopName = sanitizeShopName(profile.shopName);
  const creditLabel = getCreditBookLabel(country.code);

  const headers = [
    'Type',
    'Reference No',
    'Date & Time',
    'Customer Name',
    'Customer Phone',
    'Items / Details',
    `Subtotal (${sym})`,
    `Discount (${sym})`,
    `${country.taxLabel} (${sym})`,
    `Tip (${sym})`,
    `Total (${sym})`,
    `Paid (${sym})`,
    `Due (${sym})`,
    'Status',
  ];

  const rows: string[][] = [];

  for (const bill of bills) {
    const itemSummary = bill.items
      .map(
        (it) =>
          `${it.qty}x ${it.name}${
            it.variantLabel && it.variantLabel !== '1 Pc' ? ` (${it.variantLabel})` : ''
          }`
      )
      .join('; ');
    rows.push([
      'Bill',
      bill.billNumber,
      new Date(bill.createdAt).toLocaleString(),
      bill.customerName || 'Walk-in',
      bill.customerPhone || '',
      itemSummary,
      bill.subtotal.toFixed(2),
      (bill.discountAmount || 0).toFixed(2),
      bill.taxAmount.toFixed(2),
      bill.tipAmount.toFixed(2),
      bill.total.toFixed(2),
      bill.total.toFixed(2),
      '0.00',
      bill.sentViaWhatsApp ? 'Sent via WhatsApp' : 'Paid / Saved',
    ]);
  }

  for (const order of orders) {
    const itemSummary = order.items
      .map((it) => `${it.qty}x ${it.name}${it.variant ? ` (${it.variant})` : ''}`)
      .join('; ');
    rows.push([
      'QR Order',
      order.orderNumber,
      new Date(order.createdAt).toLocaleString(),
      order.customerName,
      order.customerPhone,
      order.tableName ? `[${order.tableName}] ${itemSummary}` : itemSummary,
      order.total.toFixed(2),
      '0.00',
      '0.00',
      '0.00',
      order.total.toFixed(2),
      order.status === 'completed' ? order.total.toFixed(2) : '0.00',
      order.status === 'completed' ? '0.00' : order.total.toFixed(2),
      order.status.toUpperCase(),
    ]);
  }

  for (const entry of udhaarEntries) {
    rows.push([
      creditLabel,
      entry.id.slice(-6).toUpperCase(),
      new Date(entry.createdAt).toLocaleString(),
      entry.customerName,
      entry.customerPhone,
      entry.note || `${creditLabel} Ledger (Due ${entry.dueDate})`,
      entry.totalBill.toFixed(2),
      '0.00',
      '0.00',
      '0.00',
      entry.totalBill.toFixed(2),
      entry.paidAmount.toFixed(2),
      entry.dueAmount.toFixed(2),
      entry.status === 'settled' ? 'SETTLED' : 'UNPAID DUE',
    ]);
  }

  const csvContent =
    '\uFEFF' +
    [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\r\n');

  const safeShop =
    shopName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'shop';

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `BizQR-Sales-${safeShop}-${fileSuffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
