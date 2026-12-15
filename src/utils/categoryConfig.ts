import { ShopCategoryPreset, ShopProfile } from '../types';

export interface StarterItemSuggestion {
  name: string;
  price: number;
  variants?: Array<{ label: string; price: number }>;
}

export interface CategoryFormConfig {
  displayLabel: string;
  isCustom: boolean;
  addBtnLabel: string;
  modalAddTitle: string;
  modalEditTitle: string;
  itemLabel: string;
  itemPlaceholder: string;
  priceLabel: string;
  unitTag: string;
  variantsBtnLabel: string;
  variantsTitle: string;
  variantsHint: string;
  variantPlaceholder: string;
  defaultVariantLabels: [string, string];
  nextVariantLabel: string;
  starterItems: StarterItemSuggestion[];
}

export function normalizeShopCategory(category: ShopCategoryPreset | string): ShopCategoryPreset {
  switch (category) {
    case 'Restaurant':
      return 'Restaurant/Tea Stall';
    case 'Clinic':
      return 'Clinic/Doctor';
    case 'Salon':
      return 'Salon/Parlour';
    case 'Grocery':
      return 'Grocery/Kirana';
    case 'Boutique':
      return 'Clothing';
    default:
      return category as ShopCategoryPreset;
  }
}

function getCustomKeywordStarters(customName: string): StarterItemSuggestion[] {
  const q = customName.toLowerCase();

  if (/(tailor|stitch|alter|boutique|dress)/.test(q)) {
    return [
      { name: 'Shirt / Kurta Stitching', price: 450 },
      { name: 'Pant Alteration', price: 100 },
      { name: 'Blouse Stitching', price: 350 },
    ];
  }
  if (/(mobile|phone|laptop|computer|pc|tablet)/.test(q)) {
    return [
      { name: 'Screen Replacement', price: 1500 },
      { name: 'Battery Replacement', price: 800 },
      { name: 'Charging Port Repair', price: 400 },
    ];
  }
  if (/(cycle|bike|motor|scooter|puncture|garage|auto|car|wash)/.test(q)) {
    return [
      { name: 'Puncture Repair', price: 50 },
      { name: 'Brake Wire', price: 120 },
      { name: 'Chain Set', price: 350 },
    ];
  }
  if (/(clinic|doctor|dental|physio|vet|lab|diagnostic|path)/.test(q)) {
    return [
      { name: 'General Checkup', price: 300 },
      { name: 'Blood Test', price: 250 },
      { name: 'ECG', price: 400 },
    ];
  }
  if (/(salon|parlour|parlor|barber|hair|spa|beauty|nail)/.test(q)) {
    return [
      { name: 'Haircut', price: 150 },
      { name: 'Beard Trim', price: 80 },
      { name: 'Facial', price: 500 },
    ];
  }
  if (/(bakery|cake|sweet|tea|chai|coffee|cafe|food|snack|juice|ice)/.test(q)) {
    return [
      { name: 'Masala Tea', price: 20 },
      { name: 'Special Snack', price: 60 },
      { name: 'Combo Pack', price: 150 },
    ];
  }
  if (/(tutor|coach|class|tuition|gym|fitness|yoga)/.test(q)) {
    return [
      { name: 'Single Session', price: 200 },
      { name: 'Monthly Plan', price: 1500 },
      { name: 'Personal Training', price: 2500 },
    ];
  }
  if (/(photo|studio|print|xerox|cyber)/.test(q)) {
    return [
      { name: 'Passport Photos (8 Pcs)', price: 100 },
      { name: 'Color Print / Lamination', price: 40 },
      { name: 'Event Shoot Package', price: 3000 },
    ];
  }

  return [
    { name: `${customName} Basic Service`, price: 100 },
    { name: `${customName} Standard Item`, price: 250 },
    { name: `${customName} Full Package`, price: 500 },
  ];
}

export function getCategoryFormConfig(profile: Pick<ShopProfile, 'category' | 'customCategory'>): CategoryFormConfig {
  const normalized = normalizeShopCategory(profile.category);

  if (normalized === 'Custom') {
    const customLabel = profile.customCategory.trim() || 'Custom';
    const q = customLabel.toLowerCase();
    const looksClinic = /(clinic|doctor|dental|hospital|physio|health|path|diagnostic)/.test(q);
    const looksSalon = /(salon|parlour|parlor|barber|hair|beauty|spa|makeup)/.test(q);
    const looksRepair = /(cycle|bike|repair|garage|mechanic|mobile|puncture|auto)/.test(q);
    const looksFood = /(restaurant|tea|chai|cafe|food|biryani|bakery|hotel|snack|dhaba)/.test(q);

    return {
      displayLabel: customLabel,
      isCustom: true,
      addBtnLabel: `+ Add ${customLabel} Item`,
      modalAddTitle: `Add ${customLabel} Item / Service`,
      modalEditTitle: `Edit ${customLabel} Item / Service`,
      itemLabel: `${customLabel} Item / Service Name`,
      itemPlaceholder: looksClinic
        ? 'e.g. General Checkup, Blood Test, ECG'
        : looksSalon
        ? 'e.g. Haircut, Beard Trim, Facial'
        : looksRepair
        ? 'e.g. Puncture Repair, Brake Wire, Chain Set'
        : looksFood
        ? 'e.g. Masala Tea, Egg Roll, Chicken Biryani'
        : `e.g. ${customLabel} Service, Standard Item, Package`,
      priceLabel: looksClinic ? 'Fee' : looksSalon ? 'Service Charge' : 'Price / Charge',
      unitTag: looksClinic ? '/ visit' : looksSalon ? '/ service' : '',
      variantsBtnLabel: looksClinic
        ? '+ Add Follow-up / Package Options'
        : looksFood
        ? '+ Add Half/Full Plate'
        : '+ Add Variants / Options',
      variantsTitle: `${customLabel} Variants / Options`,
      variantsHint: 'Add flexible pricing options, packages, or sizes (leave unused prices blank).',
      variantPlaceholder: looksFood
        ? 'Size (e.g. Half, Full)'
        : 'Option (e.g. Standard, Express)',
      defaultVariantLabels: looksFood ? ['Half', 'Full'] : ['Standard', 'Premium'],
      nextVariantLabel: 'Custom',
      starterItems: getCustomKeywordStarters(customLabel),
    };
  }

  if (normalized === 'Clinic/Doctor') {
    return {
      displayLabel: 'Clinic / Doctor',
      isCustom: false,
      addBtnLabel: '+ Add Consultation / Test',
      modalAddTitle: 'Add Consultation / Test',
      modalEditTitle: 'Edit Consultation / Test',
      itemLabel: 'Consultation / Test Name',
      itemPlaceholder: 'e.g. General Checkup, Blood Test, ECG',
      priceLabel: 'Fee',
      unitTag: '/ visit',
      variantsBtnLabel: '+ Add Follow-up / Package Options',
      variantsTitle: 'Follow-up / Package Options',
      variantsHint: 'Fill in consultation tiers or test packages (leave unused prices blank).',
      variantPlaceholder: 'Option (e.g. First Visit, Follow-up)',
      defaultVariantLabels: ['First Visit', 'Follow-up'],
      nextVariantLabel: 'Home Visit',
      starterItems: [
        { name: 'General Checkup', price: 300 },
        { name: 'Blood Test (CBC)', price: 250 },
        { name: 'ECG', price: 400 },
      ],
    };
  }

  if (normalized === 'Salon/Parlour') {
    return {
      displayLabel: 'Salon / Parlour',
      isCustom: false,
      addBtnLabel: '+ Add Service',
      modalAddTitle: 'Add Service',
      modalEditTitle: 'Edit Service',
      itemLabel: 'Service Name',
      itemPlaceholder: 'e.g. Haircut, Beard Trim, Facial',
      priceLabel: 'Service Charge',
      unitTag: '/ service',
      variantsBtnLabel: '+ Add Service Tiers / Packages',
      variantsTitle: 'Service Tiers / Packages',
      variantsHint: 'Add service tiers or packages (leave unused prices blank).',
      variantPlaceholder: 'Tier (e.g. Basic, Deluxe)',
      defaultVariantLabels: ['Basic', 'Deluxe'],
      nextVariantLabel: 'Premium',
      starterItems: [
        { name: 'Haircut', price: 150 },
        { name: 'Beard Trim', price: 80 },
        { name: 'Facial', price: 500 },
      ],
    };
  }

  if (normalized === 'Cycle/Bike Repair') {
    return {
      displayLabel: 'Cycle / Bike Repair',
      isCustom: false,
      addBtnLabel: '+ Add Part / Repair',
      modalAddTitle: 'Add Part / Repair',
      modalEditTitle: 'Edit Part / Repair',
      itemLabel: 'Part or Repair Name',
      itemPlaceholder: 'e.g. Puncture Repair, Brake Wire, Chain Set',
      priceLabel: 'Price / Charge',
      unitTag: '',
      variantsBtnLabel: '+ Add Variants / Sizes',
      variantsTitle: 'Variants / Sizes',
      variantsHint: 'Add variant or size pricing (leave unused prices blank).',
      variantPlaceholder: 'Variant (e.g. Standard, Heavy Duty)',
      defaultVariantLabels: ['Standard', 'Heavy Duty'],
      nextVariantLabel: 'Premium',
      starterItems: [
        { name: 'Puncture Repair', price: 50 },
        { name: 'Brake Wire', price: 120 },
        { name: 'Chain Set', price: 350 },
      ],
    };
  }

  if (normalized === 'Grocery/Kirana') {
    return {
      displayLabel: 'Grocery / Kirana',
      isCustom: false,
      addBtnLabel: '+ Add Product',
      modalAddTitle: 'Add Product',
      modalEditTitle: 'Edit Product',
      itemLabel: 'Product / Grocery Name',
      itemPlaceholder: 'e.g. Basmati Rice, Cooking Oil, Sugar',
      priceLabel: 'Price (1 Pack / Unit)',
      unitTag: '/ unit',
      variantsBtnLabel: '+ Add Pack Sizes / Weights',
      variantsTitle: 'Pack Sizes / Weights',
      variantsHint: 'Add pack weight or quantity options (leave unused prices blank).',
      variantPlaceholder: 'Pack (e.g. 500g, 1 Kg)',
      defaultVariantLabels: ['500g', '1 Kg'],
      nextVariantLabel: '5 Kg',
      starterItems: [
        {
          name: 'Basmati Rice',
          price: 90,
          variants: [
            { label: '500g', price: 50 },
            { label: '1 Kg', price: 90 },
          ],
        },
        { name: 'Mustard Oil (1L)', price: 165 },
        { name: 'Sugar (1 Kg)', price: 48 },
      ],
    };
  }

  if (normalized === 'Medical/Pharmacy') {
    return {
      displayLabel: 'Medical / Pharmacy',
      isCustom: false,
      addBtnLabel: '+ Add Medicine / Item',
      modalAddTitle: 'Add Medicine / Item',
      modalEditTitle: 'Edit Medicine / Item',
      itemLabel: 'Medicine / Product Name',
      itemPlaceholder: 'e.g. Paracetamol Strip, Cough Syrup, Bandage',
      priceLabel: 'MRP / Price',
      unitTag: '/ unit',
      variantsBtnLabel: '+ Add Pack / Strip Options',
      variantsTitle: 'Pack / Strip Options',
      variantsHint: 'Add strip, bottle, or box options (leave unused prices blank).',
      variantPlaceholder: 'Pack (e.g. 1 Strip, Full Box)',
      defaultVariantLabels: ['1 Strip', 'Full Box'],
      nextVariantLabel: 'Bottle',
      starterItems: [
        { name: 'Paracetamol 500mg (Strip)', price: 30 },
        { name: 'Cough Syrup (100ml)', price: 95 },
        { name: 'Antiseptic Liquid', price: 75 },
      ],
    };
  }

  if (normalized === 'Clothing') {
    return {
      displayLabel: 'Clothing',
      isCustom: false,
      addBtnLabel: '+ Add Garment',
      modalAddTitle: 'Add Garment',
      modalEditTitle: 'Edit Garment',
      itemLabel: 'Garment / Item Name',
      itemPlaceholder: 'e.g. Cotton T-Shirt, Kurti, Denim Jeans',
      priceLabel: 'Price',
      unitTag: '/ pc',
      variantsBtnLabel: '+ Add Sizes (S / M / L / XL)',
      variantsTitle: 'Garment Sizes',
      variantsHint: 'Add clothing sizes and prices (leave unused sizes blank).',
      variantPlaceholder: 'Size (e.g. M, L, XL)',
      defaultVariantLabels: ['M', 'L'],
      nextVariantLabel: 'XL',
      starterItems: [
        { name: 'Cotton T-Shirt', price: 399 },
        { name: 'Kurti', price: 699 },
        { name: 'Denim Jeans', price: 999 },
      ],
    };
  }

  if (normalized === 'Electronics') {
    return {
      displayLabel: 'Electronics',
      isCustom: false,
      addBtnLabel: '+ Add Product',
      modalAddTitle: 'Add Product',
      modalEditTitle: 'Edit Product',
      itemLabel: 'Product / Accessory Name',
      itemPlaceholder: 'e.g. USB-C Cable, Earphones, Fast Charger',
      priceLabel: 'Price',
      unitTag: '/ unit',
      variantsBtnLabel: '+ Add Variants / Models',
      variantsTitle: 'Variants / Models',
      variantsHint: 'Add model, capacity, or wattage options (leave unused prices blank).',
      variantPlaceholder: 'Variant (e.g. Standard, Pro)',
      defaultVariantLabels: ['Standard', 'Pro'],
      nextVariantLabel: 'Max',
      starterItems: [
        { name: 'USB-C Fast Cable', price: 249 },
        { name: 'Wired Earphones', price: 399 },
        { name: '20W Fast Charger', price: 699 },
      ],
    };
  }

  // Default: Restaurant/Tea Stall
  return {
    displayLabel: 'Restaurant / Tea Stall',
    isCustom: false,
    addBtnLabel: '+ Add Dish / Item',
    modalAddTitle: 'Add Dish / Item',
    modalEditTitle: 'Edit Dish / Item',
    itemLabel: 'Dish / Item Name',
    itemPlaceholder: 'e.g. Masala Tea, Egg Roll, Chicken Biryani',
    priceLabel: 'Price (1 Pc / Single)',
    unitTag: '/ 1 Pc',
    variantsBtnLabel: '+ Add Half/Full Plate',
    variantsTitle: 'Half / Full Plate Sizes',
    variantsHint: 'Fill in Half, Full, or both — leave unused size prices blank.',
    variantPlaceholder: 'Size (e.g. Half, Full)',
    defaultVariantLabels: ['Half', 'Full'],
    nextVariantLabel: 'Large',
    starterItems: [
      { name: 'Masala Tea', price: 20 },
      { name: 'Egg Roll', price: 60 },
      {
        name: 'Chicken Biryani',
        price: 180,
        variants: [
          { label: 'Half', price: 110 },
          { label: 'Full', price: 180 },
        ],
      },
    ],
  };
}
