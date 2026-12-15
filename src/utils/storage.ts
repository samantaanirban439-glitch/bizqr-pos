import {
  AdminSubscriptionRecord,
  Bill,
  CustomerMenuSnapshot,
  CustomerOrder,
  MenuItem,
  ShopProfile,
  UdhaarEntry,
  UserAccount,
  WithdrawalRequest,
} from '../types';
import { getCountryByCode, getSubscriptionPrice } from '../data/countries';

export const SUPER_ADMIN_EMAIL = 'anirbanai769@gmail.com';
export const PUBLIC_SUPPORT_EMAIL = 'kiddolearn.test@gmail.com';
export const ADMIN_WHATSAPP_NUMBER = '917699501723';
export const DEFAULT_ADMIN_PIN = '769950';
export const PLAY_BILLING_SKU = 'bizqr_pro_monthly';
export const PRO_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const TRIAL_DURATION_MS = 3 * 24 * 60 * 60 * 1000;

export function isSuperAdminEmail(rawEmail: string | null | undefined): boolean {
  return (rawEmail || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function getCreditBookLabel(countryCode: string): 'Udhaar' | 'Baki' | 'Credit' {
  const code = getCountryByCode(countryCode).code;
  if (code === 'IN') return 'Udhaar';
  if (code === 'BD') return 'Baki';
  return 'Credit';
}

const LEGACY_PLACEHOLDER_SHOP_REGEX = /\badmin[\s._-]*in(?:'s\s*shop)?\b/i;

export function sanitizeShopName(name: string | null | undefined): string {
  const trimmed = (name || '').trim();
  if (!trimmed || LEGACY_PLACEHOLDER_SHOP_REGEX.test(trimmed)) {
    return 'My Shop';
  }
  return trimmed;
}

export function sanitizeOwnerName(name: string | null | undefined): string {
  const trimmed = (name || '').trim();
  if (!trimmed || /\badmin[\s._-]*in\b/i.test(trimmed)) {
    return 'Shop Owner';
  }
  return trimmed;
}

export function isValidPhoneNumber(
  phone: string | null | undefined,
  countryCode?: string
): boolean {
  const trimmed = (phone || '').trim();
  if (!trimmed) return false;
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length < 6) return false;
  if (countryCode) {
    const dialDigits = getCountryByCode(countryCode).dialCode.replace(/[^\d]/g, '');
    if (dialDigits && digits === dialDigits) return false;
  }
  if (/^\+\d{1,4}\s*$/.test(trimmed)) return false;
  return true;
}

export interface PaymentRouteParams {
  upiId: string;
  shopName: string;
  amount: string;
  currency: string;
}

export function buildHttpsPayUrl(
  upiId: string,
  shopName: string,
  amountNumericStr: string
): string {
  const cleanUpi = upiId.replace(/^upi\s*id\s*:\s*/i, '').replace(/\s+/g, '');
  const cleanShop = sanitizeShopName(shopName);
  const parsedNum = Number(amountNumericStr);
  const cleanAmount = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum.toFixed(2) : '0.00';
  const base =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://bizqrpos.app';
  return `${base}/?pay=1&upi=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(
    cleanShop
  )}&am=${encodeURIComponent(cleanAmount)}`;
}

export function parsePaymentParamsFromUrl(): PaymentRouteParams | null {
  try {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('pay') !== '1') return null;
    const upiId = (params.get('upi') || '').trim();
    if (!upiId) return null;
    const shopName = sanitizeShopName(params.get('pn'));
    const rawAmt = (params.get('am') || '0').replace(/[^\d.]/g, '');
    const parsedNum = Number(rawAmt);
    const amount = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum.toFixed(2) : '0.00';
    return {
      upiId,
      shopName,
      amount,
      currency: (params.get('cu') || 'INR').trim() || 'INR',
    };
  } catch {
    return null;
  }
}

const KEYS = {
  session: 'bizqr_session_email',
  users: 'bizqr_users_v1',
  withdrawals: 'bizqr_withdrawals_v1',
  adminLedger: 'bizqr_admin_ledger_v1',
  proAccounts: 'bizqr_pro_accounts_v1',
  adminPin: 'bizqr_admin_pin_v1',
  shopPrefix: 'bizqr_shop_',
  itemsPrefix: 'bizqr_items_',
  billsPrefix: 'bizqr_bills_',
  ordersPrefix: 'bizqr_orders_',
  udhaarPrefix: 'bizqr_udhaar_',
};

export interface PaymentFieldMeta {
  label: string;
  shortLabel: string;
  placeholder: string;
  hint: string;
}

export function getPaymentFieldMeta(countryCode: string): PaymentFieldMeta {
  const country = getCountryByCode(countryCode);
  const code = country.code;

  if (code === 'IN') {
    return {
      label: 'UPI ID (e.g. name@oksbi)',
      shortLabel: 'UPI ID',
      placeholder: 'e.g. name@oksbi',
      hint: 'Enter your Google Pay, PhonePe, Paytm, or BHIM UPI ID.',
    };
  }
  if (code === 'BD') {
    return {
      label: 'bKash / Nagad / Rocket Number',
      shortLabel: 'bKash / Nagad / Rocket',
      placeholder: 'e.g. 017XXXXXXXX',
      hint: 'Enter your bKash, Nagad, or Rocket mobile wallet number.',
    };
  }
  if (code === 'US') {
    return {
      label: 'Zelle / Venmo / CashApp / PayPal Link',
      shortLabel: 'Zelle / Venmo / CashApp / PayPal',
      placeholder: 'e.g. $cashtag, @venmo, zelle@email.com, or https://paypal.me/yourshop',
      hint: 'Enter your Zelle, Venmo, CashApp, or PayPal payment ID or link.',
    };
  }
  if (code === 'GB') {
    return {
      label: 'PayPal / Monzo / Payment Link',
      shortLabel: 'PayPal / Monzo / Payment Link',
      placeholder: 'e.g. https://monzo.me/yourshop or https://paypal.me/yourshop',
      hint: 'Enter your PayPal, Monzo, or UK payment link.',
    };
  }
  if (code === 'AU') {
    return {
      label: 'PayID / PayPal / Payment Link',
      shortLabel: 'PayID / PayPal / Payment Link',
      placeholder: 'e.g. payid@yourshop.com.au or https://paypal.me/yourshop',
      hint: 'Enter your PayID, PayPal, or Australian payment link.',
    };
  }
  if (code === 'CA') {
    return {
      label: 'Interac e-Transfer / PayPal Link',
      shortLabel: 'Interac e-Transfer / PayPal',
      placeholder: 'e.g. payments@yourshop.ca or https://paypal.me/yourshop',
      hint: 'Enter your Interac e-Transfer email/ID or PayPal link.',
    };
  }
  return {
    label: `${country.name} Payment ID or Link (PayPal / Stripe / Local Wallet)`,
    shortLabel: `${country.name} Payment`,
    placeholder: `e.g. https://paypal.me/yourshop or local ${country.name} wallet ID`,
    hint: `Enter your PayPal, Stripe, or local ${country.name} wallet payment ID or link.`,
  };
}

export function getTodayDateKey(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getAdminPin(): string {
  try {
    const stored = localStorage.getItem(KEYS.adminPin);
    if (stored === '769000') {
      localStorage.setItem(KEYS.adminPin, DEFAULT_ADMIN_PIN);
      return DEFAULT_ADMIN_PIN;
    }
    if (stored && /^\d{6}$/.test(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage read error cleanly
  }
  return DEFAULT_ADMIN_PIN;
}

export function saveAdminPin(newPin: string): boolean {
  if (!/^\d{6}$/.test(newPin)) return false;
  try {
    localStorage.setItem(KEYS.adminPin, newPin);
    return true;
  } catch {
    return false;
  }
}

export function buildSupportMailtoUrl(shopName?: string, countryName?: string): string {
  const subject = encodeURIComponent('BizQR POS Support');
  if (!shopName && !countryName) {
    return `mailto:${PUBLIC_SUPPORT_EMAIL}?subject=${subject}`;
  }
  const bodyLines = [
    'Hello BizQR POS Support Team,',
    '',
    `Shop Name: ${shopName?.trim() || 'N/A'}`,
    `Country: ${countryName?.trim() || 'N/A'}`,
    '',
    'How can we help you?',
    '',
  ];
  const body = encodeURIComponent(bodyLines.join('\n'));
  return `mailto:${PUBLIC_SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
}

export function resizeUploadedImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Empty image'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const maxSide = 300;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getCurrentSessionEmail(): string | null {
  return localStorage.getItem(KEYS.session);
}

export function setCurrentSessionEmail(email: string | null): void {
  if (email) {
    localStorage.setItem(KEYS.session, email.toLowerCase().trim());
  } else {
    localStorage.removeItem(KEYS.session);
  }
}

export function exportShopBackupData(profile: ShopProfile): void {
  const email = profile.ownerEmail.toLowerCase();
  const payload = {
    app: 'BizQR POS',
    exportedAt: new Date().toISOString(),
    profile,
    items: getShopItems(email),
    bills: getShopBills(email),
    orders: getShopOrders(email),
    udhaar: getShopUdhaar(email),
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const safeName =
    (profile.shopName || 'shop')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'shop';
  const dateStamp = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.download = `bizqr-backup-${safeName}-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getAllUsers(): UserAccount[] {
  return readJson<UserAccount[]>(KEYS.users, []);
}

export function getShopProfile(email: string): ShopProfile | null {
  const profile = readJson<ShopProfile | null>(`${KEYS.shopPrefix}${email.toLowerCase()}`, null);
  if (!profile) return null;
  const cleanShopName = sanitizeShopName(profile.shopName);
  const cleanOwnerName = sanitizeOwnerName(profile.ownerName);
  const cleanPhone = isValidPhoneNumber(profile.phone, profile.countryCode)
    ? profile.phone.trim()
    : '';
  const cleanCatImg =
    profile.customCategoryImageUrl && !profile.customCategoryImageUrl.startsWith('data:image/')
      ? ''
      : profile.customCategoryImageUrl;
  const cleanReferralCode =
    profile.referralCode && profile.referralCode.startsWith('BIZQ')
      ? profile.referralCode
      : generateReferralCode(profile.ownerEmail || email);

  if (
    cleanShopName !== profile.shopName ||
    cleanOwnerName !== profile.ownerName ||
    cleanPhone !== profile.phone ||
    cleanCatImg !== profile.customCategoryImageUrl ||
    cleanReferralCode !== profile.referralCode
  ) {
    return {
      ...profile,
      shopName: cleanShopName,
      ownerName: cleanOwnerName,
      phone: cleanPhone,
      customCategoryImageUrl: cleanCatImg,
      referralCode: cleanReferralCode,
    };
  }
  return profile;
}

export function saveShopProfile(profile: ShopProfile): void {
  writeJson(`${KEYS.shopPrefix}${profile.ownerEmail.toLowerCase()}`, profile);
}

export function getShopItems(email: string): MenuItem[] {
  const items = readJson<MenuItem[]>(`${KEYS.itemsPrefix}${email.toLowerCase()}`, []);
  return items.map((item) =>
    item.imageUrl && !item.imageUrl.startsWith('data:image/')
      ? { ...item, imageUrl: '' }
      : item
  );
}

export function saveShopItems(email: string, items: MenuItem[]): void {
  writeJson(`${KEYS.itemsPrefix}${email.toLowerCase()}`, items);
}

export function getShopBills(email: string): Bill[] {
  return readJson<Bill[]>(`${KEYS.billsPrefix}${email.toLowerCase()}`, []);
}

export function saveShopBills(email: string, bills: Bill[]): void {
  writeJson(`${KEYS.billsPrefix}${email.toLowerCase()}`, bills);
}

export function getShopOrders(email: string): CustomerOrder[] {
  return readJson<CustomerOrder[]>(`${KEYS.ordersPrefix}${email.toLowerCase()}`, []);
}

export function saveCustomerOrder(shopEmail: string, order: CustomerOrder): void {
  const cleanEmail = shopEmail.toLowerCase();
  const existing = getShopOrders(cleanEmail);
  writeJson(`${KEYS.ordersPrefix}${cleanEmail}`, [order, ...existing]);
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('bizqr_pos_events');
      ch.postMessage({ type: 'order_created', shopEmail: cleanEmail, orderId: order.id });
      ch.close();
    }
    window.dispatchEvent(
      new CustomEvent('bizqr:order_created', { detail: { shopEmail: cleanEmail, order } })
    );
  } catch {
    // Ignore broadcast fallback errors cleanly
  }
}

export function updateCustomerOrderStatus(
  shopEmail: string,
  orderId: string,
  status: CustomerOrder['status']
): void {
  const existing = getShopOrders(shopEmail);
  const updated = existing.map((o) => (o.id === orderId ? { ...o, status } : o));
  writeJson(`${KEYS.ordersPrefix}${shopEmail.toLowerCase()}`, updated);
}

export function deleteCustomerOrder(shopEmail: string, orderId: string): void {
  const existing = getShopOrders(shopEmail);
  const updated = existing.filter((o) => o.id !== orderId);
  writeJson(`${KEYS.ordersPrefix}${shopEmail.toLowerCase()}`, updated);
}

export function parseWhatsAppOrderMessage(
  rawText: string,
  menuItems: MenuItem[]
): (Omit<CustomerOrder, 'id' | 'createdAt' | 'status' | 'orderNumber'> & {
  orderNumber?: string;
}) | null {
  const text = rawText.trim();
  if (!text) return null;

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let orderNumber = '';
  let customerName = '';
  let customerPhone = '';
  let tableName = '';
  let note = '';
  let parsedTotal = 0;
  const parsedItems: CustomerOrder['items'] = [];

  for (const line of lines) {
    const clean = line.replace(/\*/g, '').replace(/^[•\-–]\s*/, '').trim();

    const orderIdMatch = clean.match(/^(?:order\s*(?:id|no\.?|number))\s*:\s*#?([A-Za-z0-9-]+)$/i);
    if (orderIdMatch) {
      orderNumber = orderIdMatch[1].trim().toUpperCase();
      continue;
    }

    const nameMatch = clean.match(/^(?:customer\s*name|customer|name)\s*:\s*(.+)$/i);
    if (nameMatch) {
      customerName = nameMatch[1].trim();
      continue;
    }
    const phoneMatch = clean.match(/^(?:customer\s*phone|phone(?:\s*number)?|mobile)\s*:\s*(.+)$/i);
    if (phoneMatch) {
      customerPhone = phoneMatch[1].trim();
      continue;
    }
    const tableMatch = clean.match(/^(?:table(?:\s*no\.?|\s*number)?)\s*:\s*(.+)$/i);
    if (tableMatch) {
      tableName = tableMatch[1].trim();
      continue;
    }
    const noteMatch = clean.match(/^note\s*:\s*(.+)$/i);
    if (noteMatch) {
      note = noteMatch[1].trim();
      continue;
    }
    const totalMatch = clean.match(/^(?:grand\s*)?total\s*:\s*[^\d]*([\d]+(?:[.,]\d+)?)/i);
    if (totalMatch) {
      parsedTotal = parseFloat(totalMatch[1].replace(',', '.')) || 0;
      continue;
    }

    // Parse item lines like "2x Masala Chai (Half) — ₹60.00" or "2x Cold Coffee"
    const itemMatch = clean.match(
      /^(\d+)\s*[x×]\s*(.+?)(?:\s*\(([^)]+)\))?(?:\s*[—\-–:]\s*[^\d]*([\d]+(?:[.,]\d+)?))?$/i
    );
    if (itemMatch) {
      const qty = Math.max(1, parseInt(itemMatch[1], 10) || 1);
      const itemName = itemMatch[2].trim();
      const variant = itemMatch[3]?.trim() || undefined;
      const lineTotalRaw = itemMatch[4] ? parseFloat(itemMatch[4].replace(',', '.')) : NaN;

      let unitPrice = 0;
      if (!Number.isNaN(lineTotalRaw) && lineTotalRaw > 0) {
        unitPrice = Number((lineTotalRaw / qty).toFixed(2));
      } else {
        const matched = menuItems.find((m) => m.name.toLowerCase() === itemName.toLowerCase());
        if (matched) {
          if (variant && matched.variants) {
            const vMatch = matched.variants.find(
              (v) => v.label.toLowerCase() === variant.toLowerCase()
            );
            unitPrice = vMatch ? vMatch.price : matched.price;
          } else {
            unitPrice = matched.price;
          }
        }
      }

      parsedItems.push({
        name: itemName,
        variant,
        price: unitPrice,
        qty,
      });
    }
  }

  if (parsedItems.length === 0 && !customerName && !customerPhone && !tableName) {
    return null;
  }

  const computedTotal = parsedItems.reduce((sum, it) => sum + it.price * it.qty, 0);
  return {
    orderNumber: orderNumber || undefined,
    customerName: customerName || 'WhatsApp Customer',
    customerPhone: customerPhone || 'N/A',
    tableName: tableName || undefined,
    note: note || undefined,
    items: parsedItems,
    total: computedTotal > 0 ? computedTotal : parsedTotal,
  };
}

export function clearShopBillHistory(shopEmail: string): void {
  const cleanEmail = shopEmail.toLowerCase();
  writeJson(`${KEYS.billsPrefix}${cleanEmail}`, []);
  writeJson(`${KEYS.ordersPrefix}${cleanEmail}`, []);
}

export function getShopUdhaar(email: string): UdhaarEntry[] {
  return readJson<UdhaarEntry[]>(`${KEYS.udhaarPrefix}${email.toLowerCase()}`, []);
}

export function saveShopUdhaar(email: string, entries: UdhaarEntry[]): void {
  writeJson(`${KEYS.udhaarPrefix}${email.toLowerCase()}`, entries);
}

export function getWithdrawals(): WithdrawalRequest[] {
  return readJson<WithdrawalRequest[]>(KEYS.withdrawals, []);
}

export function saveWithdrawals(list: WithdrawalRequest[]): void {
  writeJson(KEYS.withdrawals, list);
}

const IDB_NAME = 'bizqr_pos_db';
const IDB_STORE = 'admin_ledger';

function openAdminLedgerDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function seedDefaultAdminLedgerIfEmpty(): AdminSubscriptionRecord[] {
  const existing = readJson<AdminSubscriptionRecord[] | null>(KEYS.adminLedger, null);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  const today = getTodayDateKey();
  const initial: AdminSubscriptionRecord[] = [
    {
      id: 'adm-seed-1',
      userName: 'Rajesh Sharma',
      userEmail: 'raj.tea@gmail.com',
      date: today,
      subscriptionAmount: 299,
      referredByCode: 'BIZQ0360',
      referralBonus: 50,
      upiId: 'rajesh.sharma@okicici',
      withdrawalStatus: 'Pending',
      source: 'local',
      createdAt: Date.now() - 3600 * 1000,
    },
  ];
  writeJson(KEYS.adminLedger, initial);
  return initial;
}

export function getAdminLedgerSync(): AdminSubscriptionRecord[] {
  return seedDefaultAdminLedgerIfEmpty();
}

export async function loadAdminLedger(): Promise<AdminSubscriptionRecord[]> {
  const localRecords = seedDefaultAdminLedgerIfEmpty();
  try {
    const db = await openAdminLedgerDb();
    if (!db) return localRecords;
    const idbRecords = await new Promise<AdminSubscriptionRecord[]>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? (req.result as AdminSubscriptionRecord[]) : [];
          resolve(rows.sort((a, b) => b.createdAt - a.createdAt));
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    db.close();
    if (idbRecords.length > 0) {
      writeJson(KEYS.adminLedger, idbRecords);
      return idbRecords;
    }
    await persistAdminLedgerToIdb(localRecords);
    return localRecords;
  } catch {
    return localRecords;
  }
}

async function persistAdminLedgerToIdb(records: AdminSubscriptionRecord[]): Promise<void> {
  try {
    const db = await openAdminLedgerDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.clear();
        for (const rec of records) {
          store.put(rec);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  } catch {
    // Ignore IndexedDB quota/unavailable fallback cleanly
  }
}

export function saveAdminLedger(records: AdminSubscriptionRecord[]): void {
  writeJson(KEYS.adminLedger, records);
  void persistAdminLedgerToIdb(records);
}

export function exportAdminLedgerJson(
  records: AdminSubscriptionRecord[],
  withdrawals: WithdrawalRequest[] = getWithdrawals()
): void {
  const payload = {
    app: 'BizQR POS: Billing & QR Menu',
    type: 'admin_master_backup',
    exportedAt: new Date().toISOString(),
    records,
    withdrawals,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bizqr-admin-backup-${getTodayDateKey()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAdminBackupJson(rawJson: string): {
  records: AdminSubscriptionRecord[];
  withdrawals: WithdrawalRequest[];
} | null {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const rawRecords = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { records?: unknown }).records)
      ? (parsed as { records: unknown[] }).records
      : null;

    if (!rawRecords) return null;

    const validRecords: AdminSubscriptionRecord[] = rawRecords
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r, idx) => ({
        id: typeof r.id === 'string' && r.id ? r.id : `adm-imp-${Date.now()}-${idx}`,
        userName: typeof r.userName === 'string' && r.userName ? r.userName : 'Subscriber',
        userEmail:
          typeof r.userEmail === 'string' && r.userEmail ? r.userEmail.toLowerCase() : 'unknown@gmail.com',
        date: typeof r.date === 'string' && r.date ? r.date : getTodayDateKey(),
        subscriptionAmount: Number(r.subscriptionAmount) || 0,
        referredByCode:
          typeof r.referredByCode === 'string' && r.referredByCode ? r.referredByCode.toUpperCase() : '—',
        referralBonus: Number(r.referralBonus) || 0,
        upiId: typeof r.upiId === 'string' && r.upiId ? r.upiId : undefined,
        withdrawalStatus: r.withdrawalStatus === 'Paid' ? 'Paid' : 'Pending',
        source:
          r.source === 'whatsapp' || r.source === 'manual' || r.source === 'local'
            ? r.source
            : 'manual',
        createdAt: Number(r.createdAt) || Date.now(),
      }));

    const rawWithdrawals =
      parsed && typeof parsed === 'object' && Array.isArray((parsed as { withdrawals?: unknown }).withdrawals)
        ? (parsed as { withdrawals: unknown[] }).withdrawals
        : getWithdrawals();

    const validWithdrawals: WithdrawalRequest[] = rawWithdrawals
      .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
      .map((w, idx) => ({
        id: typeof w.id === 'string' && w.id ? w.id : `wd-imp-${Date.now()}-${idx}`,
        userEmail:
          typeof w.userEmail === 'string' && w.userEmail ? w.userEmail.toLowerCase() : 'unknown@gmail.com',
        shopName: typeof w.shopName === 'string' && w.shopName ? w.shopName : 'Subscriber',
        upiId: typeof w.upiId === 'string' ? w.upiId : '',
        amount: Number(w.amount) || 50,
        status:
          w.status === 'approved' || w.status === 'rejected' || w.status === 'pending'
            ? w.status
            : 'pending',
        createdAt: Number(w.createdAt) || Date.now(),
        processedAt: typeof w.processedAt === 'number' ? w.processedAt : undefined,
      }));

    return { records: validRecords, withdrawals: validWithdrawals };
  } catch {
    return null;
  }
}

export function parseAdminWhatsAppImport(rawText: string): AdminSubscriptionRecord | null {
  const text = rawText.trim();
  if (!text) return null;

  const explicitEmailMatch = text.match(
    /(?:new\s*user\s*gmail|user\s*gmail|gmail|email)\s*:\s*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i
  );
  const genericEmailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
  const userEmail = (explicitEmailMatch?.[1] || genericEmailMatch?.[1] || '').toLowerCase();

  const nameMatch = text.match(/(?:shop\/name|user\s*name|name)\s*:\s*([^\n]+)/i);
  const userName = nameMatch
    ? nameMatch[1].replace(/\*/g, '').trim()
    : userEmail
    ? userEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
    : 'Subscriber';

  const dateMatch = text.match(/date\s*:\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i);
  const date = dateMatch ? dateMatch[1] : getTodayDateKey();

  const upiMatch = text.match(/upi(?:\s*id)?\s*:\s*([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+)/i);
  const upiId = upiMatch ? upiMatch[1].trim() : undefined;

  const codeMatch = text.match(
    /(?:referrer(?:\s*code)?|referred\s*by|user\s*referral\s*code|referral\s*code)\s*:\s*(BIZQ\d{3,6}|[A-Z0-9]{4,12})/i
  );
  const fallbackBizqMatch = text.match(/\b(BIZQ\d{3,6})\b/i);
  const referredByCode = (codeMatch?.[1] || fallbackBizqMatch?.[1] || '').toUpperCase();

  const subAmtMatch = text.match(
    /(?:subscription(?:\s*amount|\s*plan)?|plan|paid|amount)\s*:[^\n]*?(?:₹|\$|৳|rs\.?)?\s*([\d]+(?:\.\d+)?)/i
  );
  const withdrawAmtMatch = text.match(
    /withdrawal\s*amount\s*:[^\n]*?(?:₹|\$|৳|rs\.?)?\s*([\d]+(?:\.\d+)?)/i
  );
  const isWithdrawal = /withdrawal|payout/i.test(text);
  const subscriptionAmount =
    !isWithdrawal && subAmtMatch ? Number(subAmtMatch[1]) || 299 : isWithdrawal ? 0 : 299;

  const bonusMatch = text.match(/referral\s*bonus[^:\n]*:\s*[^\d]*([\d]+(?:\.\d+)?)/i);
  const referralBonus = bonusMatch
    ? Number(bonusMatch[1]) || 0
    : withdrawAmtMatch
    ? Number(withdrawAmtMatch[1]) || 50
    : referredByCode
    ? 50
    : 0;

  if (!userEmail && !referredByCode && !upiId && !subAmtMatch && !withdrawAmtMatch) {
    return null;
  }

  return {
    id: `adm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userName,
    userEmail: userEmail || 'unknown@gmail.com',
    date,
    subscriptionAmount,
    referredByCode: referredByCode || '—',
    referralBonus,
    upiId,
    withdrawalStatus: 'Pending',
    source: 'whatsapp',
    createdAt: Date.now(),
  };
}

export function buildAdminReferralVerifyWhatsAppUrl(params: {
  userEmail: string;
  userName: string;
  referrerCode: string;
  planLabel: string;
}): string {
  const lines = [
    '👑 *BizQR POS Referral Verification*',
    `New User Gmail: ${params.userEmail}`,
    `Shop/Name: ${params.userName}`,
    `Date: ${getTodayDateKey()}`,
    `Subscription Plan: ${params.planLabel}`,
    `Referrer Code: ${params.referrerCode.trim().toUpperCase()}`,
    'Referral Bonus Earned: ₹50',
  ];
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildAdminWithdrawalWhatsAppUrl(params: {
  userEmail: string;
  referralCode: string;
  amount: number;
  upiId: string;
}): string {
  const lines = [
    '💸 *BizQR POS UPI Withdrawal Request*',
    `User Gmail: ${params.userEmail}`,
    `User Referral Code: ${params.referralCode}`,
    `Date: ${getTodayDateKey()}`,
    `Withdrawal Amount: ₹${params.amount}`,
    `UPI ID: ${params.upiId.trim()}`,
  ];
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildAdminMilestoneClaimWhatsAppUrl(params: {
  userEmail: string;
  userName: string;
  referralCode: string;
  paidShopsCount: number;
  milestoneLabel: string;
}): string {
  const lines = [
    '🏆 *BizQR POS Partner Milestone Claim*',
    `Partner Shop/Name: ${params.userName}`,
    `Partner Gmail: ${params.userEmail}`,
    `Referral Code: ${params.referralCode}`,
    `Paid Shops Referred: ${params.paidShopsCount}`,
    `Reward Claimed: ${params.milestoneLabel}`,
    `Date: ${getTodayDateKey()}`,
  ];
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

interface ProEntitlementRecord {
  active: boolean;
  activatedAt: number;
  expiresAt?: number;
}

function getProEntitlements(): Record<string, ProEntitlementRecord> {
  return readJson<Record<string, ProEntitlementRecord>>(KEYS.proAccounts, {});
}

export function isProEmail(rawEmail: string): boolean {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return false;
  if (isSuperAdminEmail(email)) return true;
  const map = getProEntitlements();
  const rec = map[email];
  if (!rec?.active) return false;
  if (typeof rec.expiresAt === 'number' && Date.now() > rec.expiresAt) {
    return false;
  }
  return true;
}

export function markEmailAsPro(
  rawEmail: string,
  activatedAt = Date.now(),
  expiresAt = activatedAt + PRO_DURATION_MS
): void {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return;
  const map = getProEntitlements();
  map[email] = { active: true, activatedAt, expiresAt };
  writeJson(KEYS.proAccounts, map);
}

export function activateGooglePlayPro(profile: ShopProfile, durationMs = PRO_DURATION_MS): ShopProfile {
  const now = Date.now();
  const expiresAt = now + durationMs;
  markEmailAsPro(profile.ownerEmail, now, expiresAt);
  const updated: ShopProfile = {
    ...profile,
    subscriptionActive: true,
    subscriptionActivatedAt: now,
    subscriptionExpiresAt: expiresAt,
  };
  saveShopProfile(updated);
  return updated;
}

interface DigitalGoodsItemDetail {
  itemId?: string;
  title?: string;
  price?: {
    currency?: string;
    value?: string;
  };
}

interface DigitalGoodsPurchase {
  itemId?: string;
  purchaseToken?: string;
}

interface DigitalGoodsServiceLike {
  getDetails?: (itemIds: string[]) => Promise<DigitalGoodsItemDetail[]>;
  listPurchases?: () => Promise<DigitalGoodsPurchase[]>;
  acknowledge?: (purchaseToken: string, purchaseType: 'repeatable' | 'onetime') => Promise<void>;
}

export interface PlayBillingPurchaseResult {
  ok: boolean;
  status: 'purchased' | 'already_owned' | 'cancelled' | 'unavailable' | 'error';
  message: string;
  profile?: ShopProfile;
}

export async function purchaseGooglePlaySubscription(
  profile: ShopProfile
): Promise<PlayBillingPurchaseResult> {
  if (isSuperAdminEmail(profile.ownerEmail)) {
    return {
      ok: true,
      status: 'already_owned',
      message: 'Admin account has permanent lifetime access.',
      profile,
    };
  }

  const win =
    typeof window !== 'undefined'
      ? (window as Window & {
          getDigitalGoodsService?: (serviceProvider: string) => Promise<DigitalGoodsServiceLike | null>;
        })
      : undefined;

  if (
    !win ||
    typeof win.getDigitalGoodsService !== 'function' ||
    typeof PaymentRequest === 'undefined'
  ) {
    return {
      ok: false,
      status: 'unavailable',
      message:
        'Google Play Billing is only available inside the BizQR POS Android app from Google Play. If you are on a regular web browser, please open the Play Store Android app to subscribe.',
    };
  }

  try {
    const service = await win.getDigitalGoodsService('https://play.google.com/billing');
    if (!service) {
      return {
        ok: false,
        status: 'unavailable',
        message:
          'Google Play Billing service is not available in this browser. Please open BizQR POS installed from Google Play on Android to complete your subscription.',
      };
    }

    // Restore if Play already reports an active entitlement for bizqr_pro_monthly
    const existingPurchases = (await service.listPurchases?.()) || [];
    const matchingExisting = existingPurchases.find(
      (p) => !p.itemId || p.itemId === PLAY_BILLING_SKU
    );
    if (matchingExisting) {
      if (matchingExisting.purchaseToken && typeof service.acknowledge === 'function') {
        try {
          await service.acknowledge(matchingExisting.purchaseToken, 'repeatable');
        } catch {
          // Ignore if already acknowledged
        }
      }
      const unlocked = activateGooglePlayPro(profile);
      return {
        ok: true,
        status: 'already_owned',
        message: 'Active Google Play subscription verified! Pro features unlocked for 30 days.',
        profile: unlocked,
      };
    }

    const country = getCountryByCode(profile.countryCode);
    const subPrice = getSubscriptionPrice(country.code);
    let itemTitle = `BizQR POS Pro (${subPrice.label})`;
    let amountCurrency = country.currencyCode || 'USD';
    let amountValue = String(subPrice.amount);

    if (typeof service.getDetails === 'function') {
      try {
        const skuDetails = await service.getDetails([PLAY_BILLING_SKU]);
        const match = skuDetails?.find((d) => d.itemId === PLAY_BILLING_SKU) || skuDetails?.[0];
        if (match?.title) itemTitle = match.title;
        if (match?.price?.currency) amountCurrency = match.price.currency;
        if (match?.price?.value) amountValue = match.price.value;
      } catch {
        // Fallback to localized country subscription pricing
      }
    }

    const methodData: PaymentMethodData[] = [
      {
        supportedMethods: 'https://play.google.com/billing',
        data: {
          sku: PLAY_BILLING_SKU,
        },
      },
    ];

    const paymentDetails: PaymentDetailsInit = {
      total: {
        label: itemTitle,
        amount: {
          currency: amountCurrency,
          value: amountValue,
        },
      },
    };

    const request = new PaymentRequest(methodData, paymentDetails);
    const paymentResponse = await request.show();
    const responseDetails = (paymentResponse.details || {}) as { purchaseToken?: string };
    await paymentResponse.complete('success');

    if (responseDetails.purchaseToken && typeof service.acknowledge === 'function') {
      try {
        await service.acknowledge(responseDetails.purchaseToken, 'repeatable');
      } catch {
        // Subscription acknowledgement may already be handled by Play Billing v5+
      }
    }

    const unlocked = activateGooglePlayPro(profile);
    return {
      ok: true,
      status: 'purchased',
      message: 'Google Play subscription active! Pro features unlocked on this device for 30 days.',
      profile: unlocked,
    };
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'AbortError') {
      return {
        ok: false,
        status: 'cancelled',
        message: 'Google Play checkout was cancelled before payment completed.',
      };
    }
    if (errName === 'NotSupportedError') {
      return {
        ok: false,
        status: 'unavailable',
        message:
          'Google Play Billing is only available in the Google Play Store Android app (TWA). On a standard web browser, please subscribe using the Android Play Store app.',
      };
    }
    return {
      ok: false,
      status: 'error',
      message:
        'Could not start Google Play checkout here. Please ensure you are signed in to Google Play on Android and try again.',
    };
  }
}

export async function verifyGooglePlayPurchasesForEmail(email: string): Promise<boolean> {
  try {
    const win = window as Window & {
      getDigitalGoodsService?: (serviceProvider: string) => Promise<DigitalGoodsServiceLike | null>;
    };
    if (typeof win.getDigitalGoodsService !== 'function') {
      return isProEmail(email);
    }
    const service = await win.getDigitalGoodsService('https://play.google.com/billing');
    const purchases = (await service?.listPurchases?.()) || [];
    const activePurchase = purchases.find((p) => !p.itemId || p.itemId === PLAY_BILLING_SKU);
    if (activePurchase) {
      const now = Date.now();
      markEmailAsPro(email, now, now + PRO_DURATION_MS);
      return true;
    }
  } catch {
    // Ignore when outside Google Play Trusted Web Activity
  }
  return isProEmail(email);
}

export function generateReferralCode(email: string): string {
  const clean = email.trim().toLowerCase();
  const hash = Math.abs(
    clean.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 100000, 7)
  );
  const digits = String(hash % 10000).padStart(4, '0');
  return `BIZQ${digits}`;
}

export function seedInitialDemoDataIfNeeded(): void {
  const users = getAllUsers();
  if (users.length > 0) return;

  const now = Date.now();
  const demoEmail = 'raj.tea@gmail.com';
  const demoUsers: UserAccount[] = [
    {
      email: demoEmail,
      name: 'Rajesh Sharma',
      createdAt: now - 2 * 24 * 60 * 60 * 1000,
      lastLoginAt: now - 3600 * 1000,
    },
    {
      email: 'brooklyn.roast@gmail.com',
      name: 'Maya Lin',
      createdAt: now - 5 * 24 * 60 * 60 * 1000,
      lastLoginAt: now - 86400 * 1000,
    },
  ];
  writeJson(KEYS.users, demoUsers);

  const indiaShop: ShopProfile = {
    ownerEmail: demoEmail,
    shopName: 'Sharma Chai & Snacks',
    ownerName: 'Rajesh Sharma',
    phone: '+91 9830011223',
    address: '14 Park Street, Kolkata 700016',
    paymentInfo: 'sharmachai@okaxis',
    category: 'Restaurant',
    customCategory: '',
    countryCode: 'IN',
    language: 'en',
    taxRate: 5,
    tables: ['Counter', 'Table 1', 'Table 2', 'Table 3'],
    trialStartedAt: now - 24 * 60 * 60 * 1000, // 2 days left
    subscriptionActive: false,
    referralCode: generateReferralCode(demoEmail),
    referralBalance: 150,
    referralCount: 3,
  };
  saveShopProfile(indiaShop);

  const indiaItems: MenuItem[] = [
    {
      id: 'item-1',
      name: 'Masala Chai',
      price: 20,
      imageUrl: '',
      available: true,
      variants: [
        { id: 'v1', label: 'Half', price: 15 },
        { id: 'v2', label: 'Full', price: 25 },
      ],
      createdAt: now - 86400000,
    },
    {
      id: 'item-2',
      name: 'Crispy Samosa',
      price: 15,
      imageUrl: '',
      available: true,
      createdAt: now - 86400000,
    },
    {
      id: 'item-3',
      name: 'Paneer Sandwich',
      price: 65,
      imageUrl: '',
      available: true,
      createdAt: now - 86400000,
    },
    {
      id: 'item-4',
      name: 'Cold Coffee',
      price: 80,
      imageUrl: '',
      available: true,
      createdAt: now - 86400000,
    },
  ];
  saveShopItems(demoEmail, indiaItems);

  const indiaBills: Bill[] = [
    {
      id: 'bill-101',
      billNumber: 'INV-101',
      items: [
        { itemId: 'item-1', name: 'Masala Chai', variantLabel: '1 Pc', unitPrice: 20, qty: 2 },
        { itemId: 'item-2', name: 'Crispy Samosa', variantLabel: '1 Pc', unitPrice: 15, qty: 2 },
      ],
      subtotal: 70,
      taxLabel: 'GST',
      taxRate: 5,
      taxAmount: 3.5,
      tipAmount: 0,
      total: 73.5,
      customerPhone: '+91 9811122233',
      createdAt: now - 2 * 3600 * 1000,
      sentViaWhatsApp: true,
    },
    {
      id: 'bill-100',
      billNumber: 'INV-100',
      items: [
        { itemId: 'item-3', name: 'Paneer Sandwich', variantLabel: '1 Pc', unitPrice: 65, qty: 2 },
        { itemId: 'item-4', name: 'Cold Coffee', variantLabel: '1 Pc', unitPrice: 80, qty: 1 },
      ],
      subtotal: 210,
      taxLabel: 'GST',
      taxRate: 5,
      taxAmount: 10.5,
      tipAmount: 10,
      total: 230.5,
      customerPhone: '',
      createdAt: now - 2 * 86400 * 1000,
      sentViaWhatsApp: false,
    },
  ];
  saveShopBills(demoEmail, indiaBills);

  const usShop: ShopProfile = {
    ownerEmail: 'brooklyn.roast@gmail.com',
    shopName: 'Brooklyn Roast Coffee',
    ownerName: 'Maya Lin',
    phone: '+1 7185550192',
    address: '218 Bedford Ave, Brooklyn, NY',
    paymentInfo: 'https://pay.bizqr.app/brooklyn-roast',
    category: 'Restaurant',
    customCategory: '',
    countryCode: 'US',
    language: 'en',
    taxRate: 8,
    tables: ['Counter', 'Table 1', 'Patio 2'],
    trialStartedAt: now - 5 * 24 * 60 * 60 * 1000,
    subscriptionActive: true,
    subscriptionActivatedAt: now - 2 * 24 * 60 * 60 * 1000,
    referralCode: generateReferralCode('brooklyn.roast@gmail.com'),
    referralBalance: 0,
    referralCount: 0,
  };
  saveShopProfile(usShop);
  markEmailAsPro('brooklyn.roast@gmail.com', now - 2 * 24 * 60 * 60 * 1000);

  const initialWithdrawals: WithdrawalRequest[] = [
    {
      id: 'wd-1',
      userEmail: demoEmail,
      shopName: 'Sharma Chai & Snacks',
      upiId: 'rajesh.sharma@okicici',
      amount: 100,
      status: 'pending',
      createdAt: now - 5 * 3600 * 1000,
    },
  ];
  saveWithdrawals(initialWithdrawals);
}

export function loginWithGoogleEmail(rawEmail: string): {
  user: UserAccount;
  profile: ShopProfile;
  items: MenuItem[];
  bills: Bill[];
} {
  seedInitialDemoDataIfNeeded();
  const email = rawEmail.trim().toLowerCase();
  const users = getAllUsers();
  const now = Date.now();

  let user = users.find((u) => u.email === email);
  const rawLocal = email.split('@')[0] || '';
  const guessedName = /\badmin[\s._-]*in\b/i.test(rawLocal)
    ? 'Shop Owner'
    : rawLocal
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (l) => l.toUpperCase());

  if (!user) {
    user = {
      email,
      name: sanitizeOwnerName(guessedName),
      createdAt: now,
      lastLoginAt: now,
    };
    users.push(user);
  } else {
    user.name = sanitizeOwnerName(user.name);
    user.lastLoginAt = now;
  }
  writeJson(KEYS.users, users);

  let profile = getShopProfile(email);
  const proActive = isProEmail(email) || Boolean(profile?.subscriptionActive);
  if (proActive) {
    markEmailAsPro(email, profile?.subscriptionActivatedAt || now);
  }

  if (!profile) {
    const defaultCountry = getCountryByCode('IN');
    profile = {
      ownerEmail: email,
      shopName: email === SUPER_ADMIN_EMAIL ? 'BizQR Flagship Store' : 'My Shop',
      ownerName: sanitizeOwnerName(user.name),
      phone: '',
      address: '',
      paymentInfo: '',
      category: 'Restaurant',
      customCategory: '',
      countryCode: defaultCountry.code,
      language: 'en',
      taxRate: defaultCountry.defaultTaxRate,
      tables: ['Counter', 'Table 1', 'Table 2', 'Table 3'],
      trialStartedAt: now,
      subscriptionActive: proActive,
      subscriptionActivatedAt: proActive ? now : undefined,
      referralCode: generateReferralCode(email),
      referralBalance: email === SUPER_ADMIN_EMAIL ? 250 : 0,
      referralCount: email === SUPER_ADMIN_EMAIL ? 5 : 0,
    };
    saveShopProfile(profile);
  } else {
    const healedShopName = sanitizeShopName(profile.shopName);
    const healedOwnerName = sanitizeOwnerName(profile.ownerName);
    const healedPhone = isValidPhoneNumber(profile.phone, profile.countryCode)
      ? profile.phone.trim()
      : '';
    const healedRefCode =
      profile.referralCode && profile.referralCode.startsWith('BIZQ')
        ? profile.referralCode
        : generateReferralCode(email);
    if (
      (proActive && !profile.subscriptionActive) ||
      healedShopName !== profile.shopName ||
      healedOwnerName !== profile.ownerName ||
      healedPhone !== profile.phone ||
      healedRefCode !== profile.referralCode
    ) {
      profile = {
        ...profile,
        shopName: healedShopName,
        ownerName: healedOwnerName,
        phone: healedPhone,
        referralCode: healedRefCode,
        subscriptionActive: proActive || profile.subscriptionActive,
        subscriptionActivatedAt: proActive
          ? profile.subscriptionActivatedAt || now
          : profile.subscriptionActivatedAt,
      };
      saveShopProfile(profile);
    }
  }

  setCurrentSessionEmail(email);
  return {
    user,
    profile,
    items: getShopItems(email),
    bills: getShopBills(email),
  };
}

export function getTrialStatus(profile: ShopProfile): {
  isLocked: boolean;
  daysLeft: number;
  isSubscribed: boolean;
  isAdmin: boolean;
  expiresAt?: number;
} {
  if (isSuperAdminEmail(profile.ownerEmail)) {
    return { isLocked: false, daysLeft: 0, isSubscribed: true, isAdmin: true };
  }
  const now = Date.now();
  const profileSubValid =
    Boolean(profile.subscriptionActive) &&
    (typeof profile.subscriptionExpiresAt !== 'number' || now <= profile.subscriptionExpiresAt);
  if (profileSubValid || isProEmail(profile.ownerEmail)) {
    return {
      isLocked: false,
      daysLeft: 0,
      isSubscribed: true,
      isAdmin: false,
      expiresAt: profile.subscriptionExpiresAt,
    };
  }
  const elapsed = now - profile.trialStartedAt;
  const remainingMs = Math.max(0, TRIAL_DURATION_MS - elapsed);
  const daysLeft = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  return {
    isLocked: elapsed > TRIAL_DURATION_MS,
    daysLeft,
    isSubscribed: false,
    isAdmin: false,
  };
}

export function buildCustomerMenuUrl(
  profile: ShopProfile,
  items: MenuItem[],
  tableName?: string
): string {
  const country = getCountryByCode(profile.countryCode);
  const availableItems = items.filter((i) => i.available);
  const cleanShopName = sanitizeShopName(profile.shopName);
  const cleanPhone = isValidPhoneNumber(profile.phone, profile.countryCode)
    ? profile.phone.trim()
    : '';
  const snapshot: CustomerMenuSnapshot = {
    e: profile.ownerEmail,
    n: cleanShopName,
    p: cleanPhone,
    a: profile.address,
    u: profile.paymentInfo,
    c: country.currencySymbol,
    cat: profile.category === 'Custom' ? profile.customCategory || 'Shop' : profile.category,
    t: tableName,
    i: availableItems.slice(0, 30).map((item) => ({
      id: item.id,
      n: item.name,
      p: item.price,
      img: '',
      ...(item.variants && item.variants.length > 0
        ? { v: item.variants.map((vr) => ({ l: vr.label, p: vr.price })) }
        : {}),
    })),
  };

  try {
    const json = JSON.stringify(snapshot);
    const encoded = btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?shop=${encodeURIComponent(profile.ownerEmail)}${
      tableName ? `&table=${encodeURIComponent(tableName)}` : ''
    }#m=${encoded}`;
  } catch {
    return `${window.location.origin}${window.location.pathname}?shop=${encodeURIComponent(
      profile.ownerEmail
    )}${tableName ? `&table=${encodeURIComponent(tableName)}` : ''}`;
  }
}

export function parseCustomerMenuFromUrl(): {
  snapshot: CustomerMenuSnapshot | null;
  tableName?: string;
} | null {
  try {
    const hash = window.location.hash;
    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table') || undefined;
    const shopEmail = params.get('shop');

    if (hash && hash.startsWith('#m=')) {
      let b64 = hash.slice(3).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const json = decodeURIComponent(escape(atob(b64)));
      const snapshot = JSON.parse(json) as CustomerMenuSnapshot;
      snapshot.n = sanitizeShopName(snapshot.n);
      snapshot.p = isValidPhoneNumber(snapshot.p) ? snapshot.p.trim() : '';
      const targetEmail = snapshot.e || shopEmail;
      if (targetEmail) {
        const localItems = getShopItems(targetEmail);
        if (localItems.length > 0) {
          snapshot.i = snapshot.i.map((it) => {
            const match = localItems.find((li) => li.id === it.id);
            return match?.imageUrl ? { ...it, img: match.imageUrl } : it;
          });
        }
        snapshot.e = targetEmail;
      }
      return { snapshot, tableName: snapshot.t || tableParam };
    }

    if (shopEmail) {
      const profile = getShopProfile(shopEmail);
      if (profile) {
        const items = getShopItems(shopEmail).filter((i) => i.available);
        const country = getCountryByCode(profile.countryCode);
        return {
          tableName: tableParam,
          snapshot: {
            e: profile.ownerEmail,
            n: sanitizeShopName(profile.shopName),
            p: isValidPhoneNumber(profile.phone, profile.countryCode) ? profile.phone.trim() : '',
            a: profile.address,
            u: profile.paymentInfo,
            c: country.currencySymbol,
            cat: profile.category === 'Custom' ? profile.customCategory || 'Shop' : profile.category,
            t: tableParam,
            i: items.map((item) => ({
              id: item.id,
              n: item.name,
              p: item.price,
              img: item.imageUrl,
              v: item.variants?.map((vr) => ({ l: vr.label, p: vr.price })),
            })),
          },
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function appendPaymentLinesForWhatsApp(
  lines: string[],
  profile: ShopProfile,
  shopName: string,
  sym: string,
  exactTotal: string
): void {
  const country = getCountryByCode(profile.countryCode);
  const rawPayment = (profile.paymentInfo || '').trim();
  if (!rawPayment) return;

  const payMeta = getPaymentFieldMeta(country.code);
  lines.push('');

  if (country.code === 'IN') {
    const isHttpLink = /^https?:\/\//i.test(rawPayment);
    const isUpiLink = /^upi:\/\//i.test(rawPayment);
    if (!isHttpLink && !isUpiLink) {
      const cleanUpi = rawPayment.replace(/^upi\s*id\s*:\s*/i, '').replace(/\s+/g, '');
      lines.push(`UPI ID: ${cleanUpi}`);
      lines.push(`👉 *Tap to Pay Exact Amount (${sym}${exactTotal}):*`);
      lines.push(buildHttpsPayUrl(cleanUpi, shopName, exactTotal));
    } else if (isHttpLink) {
      lines.push(`👉 *Tap to Pay Exact Amount (${sym}${exactTotal}):*`);
      lines.push(rawPayment);
    } else {
      lines.push(`UPI Payment (${sym}${exactTotal}): ${rawPayment}`);
    }
    return;
  }

  if (country.code === 'BD') {
    lines.push(`bKash / Nagad / Rocket: ${rawPayment}`);
    lines.push(`Amount Due: ${sym}${exactTotal}`);
    return;
  }

  if (/^https?:\/\//i.test(rawPayment)) {
    lines.push(`👉 *Tap to Pay (${sym}${exactTotal}):*`);
    lines.push(rawPayment);
  } else {
    lines.push(`${payMeta.shortLabel}: ${rawPayment}`);
    lines.push(`Amount Due: ${sym}${exactTotal}`);
  }
}

export function formatWhatsAppBillUrl(
  customerPhone: string,
  profile: ShopProfile,
  bill: Bill
): string {
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;
  const shopName = sanitizeShopName(profile.shopName);

  let cleanPhone = customerPhone.replace(/[^\d]/g, '');
  const dialDigits = country.dialCode.replace(/[^\d]/g, '');
  if (cleanPhone && cleanPhone.length <= 10 && dialDigits && !cleanPhone.startsWith(dialDigits)) {
    cleanPhone = `${dialDigits}${cleanPhone}`;
  }

  const exactTotal = bill.total.toFixed(2);
  const billNoDisplay = bill.billNumber.startsWith('#') ? bill.billNumber : `#${bill.billNumber}`;

  const lines: string[] = [
    `🧾 *${shopName}*`,
    ...(profile.address?.trim() ? [profile.address.trim()] : []),
    `Bill No: ${billNoDisplay} | Date: ${new Date(bill.createdAt).toLocaleString()}`,
    ...(bill.customerName?.trim() ? [`Customer: ${bill.customerName.trim()}`] : []),
    `--------------------------------`,
    ...bill.items.map(
      (it) =>
        `• ${it.qty}x ${it.name}${
          it.variantLabel && it.variantLabel !== '1 Pc' ? ` (${it.variantLabel})` : ''
        } — ${sym}${(it.unitPrice * it.qty).toFixed(2)}`
    ),
    `--------------------------------`,
  ];

  const hasDiscount = Boolean(bill.discountAmount && bill.discountAmount > 0);
  if (hasDiscount || bill.taxAmount > 0 || bill.tipAmount > 0) {
    lines.push(`Subtotal: ${sym}${bill.subtotal.toFixed(2)}`);
  }
  if (hasDiscount && bill.discountAmount) {
    const discLabel =
      bill.discountMode === 'percent' && bill.discountValue
        ? `Discount (${bill.discountValue}%)`
        : 'Discount';
    lines.push(`${discLabel}: -${sym}${bill.discountAmount.toFixed(2)}`);
  }
  if (bill.taxAmount > 0) {
    lines.push(`${bill.taxLabel} (${bill.taxRate}%): ${sym}${bill.taxAmount.toFixed(2)}`);
  }
  if (bill.tipAmount > 0) {
    lines.push(`Tip: ${sym}${bill.tipAmount.toFixed(2)}`);
  }
  lines.push(`*Grand Total: ${sym}${exactTotal}*`);

  appendPaymentLinesForWhatsApp(lines, profile, shopName, sym, exactTotal);

  if (isValidPhoneNumber(profile.phone, country.code)) {
    lines.push('');
    lines.push(`Shop Contact: ${profile.phone.trim()}`);
  }
  lines.push('');
  lines.push('Thank you for shopping with us!');

  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function buildCustomerToCounterOrderText(
  order: CustomerOrder,
  shopName: string,
  currencySymbol: string
): string {
  const cleanShop = sanitizeShopName(shopName);
  const sym = currencySymbol || '$';
  const orderId = order.orderNumber.startsWith('#')
    ? order.orderNumber
    : `#${order.orderNumber}`;
  const tableLabel = order.tableName?.trim() || 'Counter';

  const lines: string[] = [
    `🛒 *New Order — ${cleanShop}*`,
    `Order ID: ${orderId}`,
    `Table No: ${tableLabel}`,
    `Customer Name: ${order.customerName}`,
    ...(order.customerPhone && order.customerPhone !== 'N/A'
      ? [`Customer Phone: ${order.customerPhone}`]
      : []),
    ...(order.note ? [`Note: ${order.note}`] : []),
    `--------------------------------`,
    ...order.items.map(
      (it) =>
        `• ${it.qty}x ${it.name}${it.variant ? ` (${it.variant})` : ''} — ${sym}${(
          it.price * it.qty
        ).toFixed(2)}`
    ),
    `--------------------------------`,
    `*Total: ${sym}${order.total.toFixed(2)}*`,
  ];
  return lines.join('\n');
}

export function buildCustomerToCounterWhatsAppUrl(
  order: CustomerOrder,
  shopName: string,
  shopPhone: string,
  currencySymbol: string
): string {
  const text = encodeURIComponent(
    buildCustomerToCounterOrderText(order, shopName, currencySymbol)
  );
  const cleanShopDigits = (shopPhone || '').replace(/[^\d]/g, '');
  return cleanShopDigits.length >= 6
    ? `https://wa.me/${cleanShopDigits}?text=${text}`
    : `https://wa.me/?text=${text}`;
}

export function formatWhatsAppOrderConfirmationUrl(
  order: CustomerOrder,
  profile: ShopProfile
): string {
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;
  const shopName = sanitizeShopName(profile.shopName);

  let cleanPhone = (order.customerPhone || '').replace(/[^\d]/g, '');
  const dialDigits = country.dialCode.replace(/[^\d]/g, '');
  if (cleanPhone && cleanPhone.length <= 10 && dialDigits && !cleanPhone.startsWith(dialDigits)) {
    cleanPhone = `${dialDigits}${cleanPhone}`;
  }

  const exactTotal = order.total.toFixed(2);
  const orderNoDisplay = order.orderNumber.startsWith('#')
    ? order.orderNumber
    : `#${order.orderNumber}`;

  const lines: string[] = [
    `🧾 *${shopName}*`,
    ...(profile.address?.trim() ? [profile.address.trim()] : []),
    `Order No: ${orderNoDisplay} | Date: ${new Date(order.createdAt).toLocaleString()}`,
    `Customer: ${order.customerName}`,
    ...(order.tableName ? [`Table: ${order.tableName}`] : []),
    `--------------------------------`,
    ...order.items.map(
      (it) =>
        `• ${it.qty}x ${it.name}${it.variant ? ` (${it.variant})` : ''} — ${sym}${(
          it.price * it.qty
        ).toFixed(2)}`
    ),
    `--------------------------------`,
    `*Grand Total: ${sym}${exactTotal}*`,
  ];

  appendPaymentLinesForWhatsApp(lines, profile, shopName, sym, exactTotal);

  if (isValidPhoneNumber(profile.phone, country.code)) {
    lines.push('');
    lines.push(`Shop Contact: ${profile.phone.trim()}`);
  }
  lines.push('');
  lines.push('✅ Your order is confirmed! Thank you.');

  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function formatWhatsAppUdhaarReminderUrl(
  entry: UdhaarEntry,
  profile: ShopProfile
): string {
  const country = getCountryByCode(profile.countryCode);
  const sym = country.currencySymbol;
  const shopName = sanitizeShopName(profile.shopName);

  let cleanPhone = entry.customerPhone.replace(/[^\d]/g, '');
  const dialDigits = country.dialCode.replace(/[^\d]/g, '');
  if (cleanPhone && cleanPhone.length <= 10 && dialDigits && !cleanPhone.startsWith(dialDigits)) {
    cleanPhone = `${dialDigits}${cleanPhone}`;
  }

  const exactDue = entry.dueAmount.toFixed(2);
  const payMeta = getPaymentFieldMeta(profile.countryCode);
  const rawPayment = (profile.paymentInfo || '').trim();

  const lines: string[] = [
    `Hello ${entry.customerName},`,
    `Gentle payment reminder from *${shopName}*.`,
    `--------------------------------`,
    `Total Bill: ${sym}${entry.totalBill.toFixed(2)}`,
    `Paid: ${sym}${entry.paidAmount.toFixed(2)}`,
    `*Remaining Due: ${sym}${exactDue}*`,
    `Due Date: ${entry.dueDate}`,
  ];

  if (rawPayment) {
    lines.push('');
    if (country.code === 'IN' && !/^https?:\/\//i.test(rawPayment) && !/^upi:\/\//i.test(rawPayment)) {
      const cleanUpi = rawPayment.replace(/^upi\s*id\s*:\s*/i, '').replace(/\s+/g, '');
      lines.push(`UPI ID: ${cleanUpi}`);
      lines.push(`👉 *Tap to Pay Exact Due (${sym}${exactDue}):*`);
      lines.push(buildHttpsPayUrl(cleanUpi, shopName, exactDue));
    } else if (/^https?:\/\//i.test(rawPayment)) {
      lines.push(`👉 *Tap to Pay (${sym}${exactDue}):*`);
      lines.push(rawPayment);
    } else {
      lines.push(`${payMeta.shortLabel}: ${rawPayment}`);
    }
  }

  if (isValidPhoneNumber(profile.phone, country.code)) {
    lines.push('');
    lines.push(`Shop Contact: ${profile.phone.trim()}`);
  }
  lines.push('');
  lines.push('Thank you!');

  const text = encodeURIComponent(lines.join('\n'));
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
}
