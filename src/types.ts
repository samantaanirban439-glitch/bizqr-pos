export type LanguageCode = 'en' | 'bn' | 'hi' | 'es' | 'fr' | 'ar';

export type ActiveTab = 'qr' | 'items' | 'bill' | 'orders' | 'udhaar' | 'sales';

export type ShopCategoryPreset =
  | 'Restaurant/Tea Stall'
  | 'Clinic/Doctor'
  | 'Salon/Parlour'
  | 'Grocery/Kirana'
  | 'Medical/Pharmacy'
  | 'Cycle/Bike Repair'
  | 'Clothing'
  | 'Electronics'
  | 'Custom'
  | 'Restaurant'
  | 'Salon'
  | 'Grocery'
  | 'Clinic'
  | 'Boutique';

export interface CountryInfo {
  code: string;
  name: string;
  dialCode: string;
  currencyCode: string;
  currencySymbol: string;
  taxLabel: string;
  defaultTaxRate: number;
}

export interface ItemVariant {
  id: string;
  label: string;
  price: number;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number; // Price for 1 Pc / Single
  imageUrl: string;
  available: boolean;
  variants?: ItemVariant[]; // Optional Half/Full or sizes
  createdAt: number;
}

export interface BillLineItem {
  itemId: string;
  name: string;
  variantLabel?: string; // e.g., "1 Pc" or "Half" or "Full"
  unitPrice: number;
  qty: number;
}

export interface Bill {
  id: string;
  billNumber: string;
  items: BillLineItem[];
  subtotal: number;
  discountAmount?: number;
  discountMode?: 'flat' | 'percent';
  discountValue?: number;
  taxLabel: string;
  taxRate: number;
  taxAmount: number;
  tipAmount: number;
  total: number;
  customerName?: string;
  customerPhone: string;
  createdAt: number;
  sentViaWhatsApp: boolean;
}

export interface ShopProfile {
  ownerEmail: string;
  shopName: string;
  ownerName: string;
  phone: string;
  address: string;
  paymentInfo: string; // UPI ID / Payment Link / Store Payment details
  paymentQrDataUrl?: string; // Optional uploaded payment QR image
  category: ShopCategoryPreset;
  customCategory: string;
  customCategoryImageUrl?: string;
  countryCode: string; // ISO2 e.g. 'IN', 'US', 'BD'
  language: LanguageCode;
  taxRate: number;
  tables: string[]; // e.g. ['Counter', 'Table 1', 'Table 2', 'Table 3']
  trialStartedAt: number;
  subscriptionActive: boolean;
  subscriptionActivatedAt?: number;
  subscriptionExpiresAt?: number;
  referralCode: string;
  referredBy?: string;
  referralBalance: number;
  referralCount: number;
}

export interface UserAccount {
  email: string;
  name: string;
  createdAt: number;
  lastLoginAt: number;
}

export interface WithdrawalRequest {
  id: string;
  userEmail: string;
  shopName: string;
  upiId: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  processedAt?: number;
}

export interface AdminSubscriptionRecord {
  id: string;
  userName: string;
  userEmail: string;
  date: string; // YYYY-MM-DD
  subscriptionAmount: number;
  referredByCode: string;
  referralBonus: number;
  upiId?: string;
  withdrawalStatus: 'Pending' | 'Paid';
  source: 'manual' | 'whatsapp' | 'local';
  createdAt: number;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  tableName?: string;
  note?: string;
  items: Array<{
    name: string;
    variant?: string;
    price: number;
    qty: number;
  }>;
  total: number;
  createdAt: number;
  status: 'pending' | 'confirmed' | 'completed';
}

export interface UdhaarEntry {
  id: string;
  customerName: string;
  customerPhone: string;
  totalBill: number;
  paidAmount: number;
  dueAmount: number;
  dueDate: string; // YYYY-MM-DD
  note?: string;
  status: 'unpaid' | 'settled';
  createdAt: number;
  settledAt?: number;
}

export interface CustomerMenuSnapshot {
  e?: string; // shop owner email for local orders & payment QR lookup
  n: string; // shopName
  p: string; // phone
  a: string; // address
  u: string; // paymentInfo
  c: string; // currencySymbol
  cat: string; // category label
  t?: string; // table name
  i: Array<{
    id: string;
    n: string;
    p: number;
    img: string;
    v?: Array<{ l: string; p: number }>;
  }>;
}
