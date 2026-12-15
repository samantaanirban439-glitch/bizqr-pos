import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  X,
  Lock,
  Upload,
  Sparkles,
} from 'lucide-react';
import { ItemVariant, MenuItem, ShopProfile } from '../types';
import { getCountryByCode } from '../data/countries';
import { t } from '../data/translations';
import { resizeUploadedImageFile } from '../utils/storage';
import { StarterItemSuggestion, getCategoryFormConfig } from '../utils/categoryConfig';
import { ProductImage } from './ProductImage';

interface ItemsTabProps {
  profile: ShopProfile;
  items: MenuItem[];
  isLocked: boolean;
  onSaveItems: (items: MenuItem[]) => void;
  onRequireUpgrade: () => void;
}

export const ItemsTab: React.FC<ItemsTabProps> = ({
  profile,
  items,
  isLocked,
  onSaveItems,
  onRequireUpgrade,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // Add/Edit form state
  const [name, setName] = useState('');
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState('');
  const [price, setPrice] = useState('');
  const [showVariants, setShowVariants] = useState(false);
  const [variantDrafts, setVariantDrafts] = useState<
    Array<{ id: string; label: string; priceStr: string }>
  >([]);
  const [formError, setFormError] = useState('');

  // 1-tap inline price edit
  const [inlinePriceId, setInlinePriceId] = useState<string | null>(null);
  const [inlinePriceValue, setInlinePriceValue] = useState('');

  const lang = profile.language;
  const country = getCountryByCode(profile.countryCode);
  const catConfig = useMemo(
    () => getCategoryFormConfig(profile),
    [profile.category, profile.customCategory]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.name.toLowerCase().includes(q));
  }, [items, search]);

  const openAddModal = () => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    setEditingItem(null);
    setName('');
    setUploadedPhotoUrl('');
    setPrice('');
    setShowVariants(false);
    setVariantDrafts([]);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    setEditingItem(item);
    setName(item.name);
    setUploadedPhotoUrl(item.imageUrl.startsWith('data:image/') ? item.imageUrl : '');
    setPrice(String(item.price));
    const hasVariants = Boolean(item.variants && item.variants.length > 0);
    setShowVariants(hasVariants);
    setVariantDrafts(
      hasVariants && item.variants
        ? item.variants.map((v) => ({
            id: v.id,
            label: v.label,
            priceStr: String(v.price),
          }))
        : []
    );
    setFormError('');
    setModalOpen(true);
  };

  const handleEnableVariants = () => {
    setFormError('');
    setShowVariants(true);
    if (variantDrafts.length === 0) {
      const existingSingle = price.trim();
      const [firstLabel, secondLabel] = catConfig.defaultVariantLabels;
      setVariantDrafts([
        { id: `v-${Date.now()}-1`, label: firstLabel, priceStr: '' },
        { id: `v-${Date.now()}-2`, label: secondLabel, priceStr: existingSingle },
      ]);
    }
  };

  const handleSaveItemForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setFormError(`Please enter ${catConfig.itemLabel.toLowerCase()}.`);
      return;
    }

    let cleanVariants: ItemVariant[] | undefined;
    let numPrice = 0;

    if (showVariants) {
      cleanVariants = variantDrafts
        .filter(
          (v) =>
            v.label.trim() !== '' &&
            v.priceStr.trim() !== '' &&
            !Number.isNaN(Number(v.priceStr)) &&
            Number(v.priceStr) >= 0
        )
        .map((v) => ({
          id: v.id,
          label: v.label.trim(),
          price: Number(v.priceStr) || 0,
        }));

      if (cleanVariants.length === 0) {
        setFormError('Please enter a price for at least one option.');
        return;
      }
      numPrice = cleanVariants[0].price;
    } else {
      if (price.trim() === '' || Number.isNaN(Number(price)) || Number(price) < 0) {
        setFormError(`Please enter a valid ${catConfig.priceLabel.toLowerCase()}.`);
        return;
      }
      numPrice = Math.max(0, Number(price) || 0);
    }

    const imageUrl = uploadedPhotoUrl || '';

    if (editingItem) {
      const updated = items.map((it) =>
        it.id === editingItem.id
          ? {
              ...it,
              name: cleanName,
              price: numPrice,
              imageUrl,
              variants: cleanVariants && cleanVariants.length > 0 ? cleanVariants : undefined,
            }
          : it
      );
      onSaveItems(updated);
    } else {
      const newItem: MenuItem = {
        id: `item-${Date.now()}`,
        name: cleanName,
        price: numPrice,
        imageUrl,
        available: true,
        variants: cleanVariants && cleanVariants.length > 0 ? cleanVariants : undefined,
        createdAt: Date.now(),
      };
      onSaveItems([newItem, ...items]);
    }
    setFormError('');
    setModalOpen(false);
  };

  const applySuggestionToForm = (suggestion: StarterItemSuggestion) => {
    setFormError('');
    setName(suggestion.name);
    setPrice(String(suggestion.price));
    if (suggestion.variants && suggestion.variants.length > 0) {
      setShowVariants(true);
      setVariantDrafts(
        suggestion.variants.map((v, idx) => ({
          id: `sv-${Date.now()}-${idx}`,
          label: v.label,
          priceStr: String(v.price),
        }))
      );
    } else {
      setShowVariants(false);
      setVariantDrafts([]);
    }
  };

  const quickAddSuggestion = (suggestion: StarterItemSuggestion) => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    const now = Date.now();
    const newItem: MenuItem = {
      id: `item-${now}-${Math.floor(Math.random() * 1000)}`,
      name: suggestion.name,
      price: suggestion.price,
      imageUrl: '',
      available: true,
      variants: suggestion.variants?.map((v, idx) => ({
        id: `sv-${now}-${idx}`,
        label: v.label,
        price: v.price,
      })),
      createdAt: now,
    };
    onSaveItems([newItem, ...items]);
  };

  const toggleAvailability = (id: string) => {
    onSaveItems(
      items.map((it) => (it.id === id ? { ...it, available: !it.available } : it))
    );
  };

  const deleteItem = (id: string) => {
    onSaveItems(items.filter((it) => it.id !== id));
  };

  const startInlinePriceEdit = (item: MenuItem) => {
    setInlinePriceId(item.id);
    setInlinePriceValue(String(item.price));
  };

  const commitInlinePrice = (id: string) => {
    const val = Math.max(0, Number(inlinePriceValue) || 0);
    onSaveItems(items.map((it) => (it.id === id ? { ...it, price: val } : it)));
    setInlinePriceId(null);
  };

  const loadSampleItems = () => {
    if (isLocked) {
      onRequireUpgrade();
      return;
    }
    const seedBase = Date.now();
    const samples: MenuItem[] = catConfig.starterItems.map((s, idx) => ({
      id: `sample-${seedBase}-${idx + 1}`,
      name: s.name,
      price: s.price,
      imageUrl: '',
      available: true,
      variants: s.variants?.map((v, vIdx) => ({
        id: `sv-${seedBase}-${idx}-${vIdx}`,
        label: v.label,
        price: v.price,
      })),
      createdAt: seedBase - idx,
    }));
    onSaveItems([...samples, ...items]);
  };

  const handleUploadFromPhone = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeUploadedImageFile(file);
      setUploadedPhotoUrl(dataUrl);
    } catch {
      // Ignore upload error cleanly
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'searchItems')}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#006AFF]"
            />
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Category: <span className="text-slate-800">{catConfig.displayLabel}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#006AFF] text-white text-sm font-semibold hover:bg-[#0055CC] active:scale-[0.99] transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          {isLocked ? <Lock className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{catConfig.addBtnLabel}</span>
        </button>
      </div>

      {/* Quick Starter Suggestions Bar for Custom Categories */}
      {catConfig.isCustom && (
        <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Sparkles className="w-3.5 h-3.5 text-[#006AFF]" />
              <span>Quick {catConfig.displayLabel} Starter Items (1-Tap Add)</span>
            </div>
            <span className="text-[11px] text-slate-400">Tap to add &amp; edit anytime</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {catConfig.starterItems.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => quickAddSuggestion(s)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-[#006AFF] hover:bg-blue-50/50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#006AFF]" />
                <span>{s.name}</span>
                <span className="font-mono-num text-slate-500">
                  ({country.currencySymbol}
                  {s.price})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
          <h3 className="text-base font-bold text-slate-900">{t(lang, 'noItemsYet')}</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Add your {catConfig.displayLabel} items or services with pricing and optional photos.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openAddModal}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#006AFF] text-white text-sm font-semibold hover:bg-[#0055CC]"
            >
              {catConfig.addBtnLabel}
            </button>
            {items.length === 0 && (
              <button
                type="button"
                onClick={loadSampleItems}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Load {catConfig.displayLabel} starters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl bg-white border border-slate-200 p-4 flex items-center gap-3.5 transition-opacity ${
                item.available ? 'opacity-100' : 'opacity-65'
              }`}
            >
              <ProductImage src={item.imageUrl} alt={item.name} className="w-16 h-16" />

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 truncate">{item.name}</h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 1-Tap Inline Price Edit or Variant Prices */}
                {item.variants && item.variants.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="text-left font-mono-num text-xs font-bold text-[#006AFF] hover:underline"
                  >
                    {item.variants
                      .map((v) => `${v.label} ${country.currencySymbol}${v.price}`)
                      .join(' · ')}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    {inlinePriceId === item.id ? (
                      <div className="flex items-center gap-1">
                        <span className="font-mono-num text-xs text-slate-500">
                          {country.currencySymbol}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          autoFocus
                          value={inlinePriceValue}
                          onChange={(e) => setInlinePriceValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitInlinePrice(item.id);
                            if (e.key === 'Escape') setInlinePriceId(null);
                          }}
                          className="w-20 rounded-lg border border-[#006AFF] px-2 py-1 text-xs font-mono-num text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitInlinePrice(item.id)}
                          className="p-1 rounded-lg bg-[#006AFF] text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startInlinePriceEdit(item)}
                        title="Tap to edit price"
                        className="font-mono-num text-sm font-bold text-slate-900 hover:text-[#006AFF] underline decoration-dotted underline-offset-4"
                      >
                        {country.currencySymbol}
                        {item.price}
                        {catConfig.unitTag && (
                          <span className="text-[11px] font-normal text-slate-400 ml-1">
                            {catConfig.unitTag}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                )}

                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => toggleAvailability(item.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 ${
                      item.available
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <span>{item.available ? t(lang, 'available') : t(lang, 'outOfStock')}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category-Aware Add / Edit Item Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingItem ? catConfig.modalEditTitle : catConfig.modalAddTitle}
                </h3>
                <p className="text-[11px] text-slate-500">{catConfig.displayLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItemForm} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {/* Smart Starter Suggestions for Custom Category inside Add Modal */}
              {!editingItem && catConfig.isCustom && (
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-700">
                    Tap a suggestion to fill &amp; edit:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {catConfig.starterItems.map((s) => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => applySuggestionToForm(s)}
                        className="px-2.5 py-1 rounded-lg border border-blue-200 bg-white text-[11px] font-semibold text-[#006AFF] hover:bg-blue-50 transition-colors"
                      >
                        {s.name} · {country.currencySymbol}
                        {s.price}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Item/Service Name + Phone Gallery Upload */}
              <div className="space-y-2.5">
                <div className="flex items-start gap-3.5">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {catConfig.itemLabel}
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={catConfig.itemPlaceholder}
                      className="w-full min-h-[46px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#006AFF]"
                    />
                  </div>

                  <div className="pt-6">
                    <ProductImage
                      src={uploadedPhotoUrl}
                      alt={name.trim() || 'Item'}
                      className="w-16 h-16"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {uploadedPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setUploadedPhotoUrl('')}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remove Photo</span>
                    </button>
                  )}
                  <label className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-[#006AFF] transition-colors cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo from Gallery</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadFromPhone}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              {/* Smart Single Price OR Category-Aware Variant/Package Options */}
              {!showVariants ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {catConfig.priceLabel} ({country.currencySymbol})
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={price}
                      onChange={(e) => {
                        setPrice(e.target.value);
                        if (formError) setFormError('');
                      }}
                      placeholder="0.00"
                      className="w-full min-h-[46px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-mono-num font-bold text-slate-900 focus:outline-none focus:border-[#006AFF]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleEnableVariants}
                    className="min-h-[40px] text-xs font-semibold text-[#006AFF] hover:underline"
                  >
                    {catConfig.variantsBtnLabel}
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      {catConfig.variantsTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowVariants(false);
                        setFormError('');
                      }}
                      className="text-xs font-medium text-slate-500 hover:text-red-600"
                    >
                      Use single price
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500">{catConfig.variantsHint}</p>

                  {variantDrafts.map((vr, idx) => (
                    <div key={vr.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={vr.label}
                        onChange={(e) => {
                          const next = [...variantDrafts];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setVariantDrafts(next);
                          if (formError) setFormError('');
                        }}
                        placeholder={catConfig.variantPlaceholder}
                        className="flex-1 min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                      <div className="relative w-28">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono-num text-slate-400">
                          {country.currencySymbol}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={vr.priceStr}
                          onChange={(e) => {
                            const next = [...variantDrafts];
                            next[idx] = { ...next[idx], priceStr: e.target.value };
                            setVariantDrafts(next);
                            if (formError) setFormError('');
                          }}
                          placeholder="Price"
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 bg-white pl-7 pr-2.5 py-1.5 text-xs font-mono-num text-slate-900"
                        />
                      </div>
                      {variantDrafts.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setVariantDrafts(variantDrafts.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove option"
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      setVariantDrafts([
                        ...variantDrafts,
                        { id: `v-${Date.now()}`, label: catConfig.nextVariantLabel, priceStr: '' },
                      ])
                    }
                    className="text-xs font-semibold text-[#006AFF] hover:underline"
                  >
                    + Add another option
                  </button>
                </div>
              )}

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t(lang, 'cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#006AFF] text-sm font-semibold text-white hover:bg-[#0055CC]"
                >
                  {t(lang, 'saveItem')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
