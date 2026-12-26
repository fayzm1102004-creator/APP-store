import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import StoreLoader from '../../components/StoreLoader';
import {
  Package,
  Plus,
  Edit2,
  Trash2,
  Upload,
  X,
  AlertCircle,
  CheckCircle,
  Tag,
  Scale,
  RotateCcw,
  Search,
  Download,
  Eye,
} from 'lucide-react';
import {
  getMyProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
} from '../../api/productsApi';
import { getCategories } from '../../api/categoriesApi';
import { formatCurrency } from '../../utils/currency';
import { getImageUrl, handleImageError } from '../../utils/imageUrl';

export default function SellerProductsPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'low' | 'out'
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Form Fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [oldPrice, setOldPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [weightGrams, setWeightGrams] = useState('500');
  const [categoryId, setCategoryId] = useState('');
  const [imageUrls, setImageUrls] = useState([]);
  const [allowInspection, setAllowInspection] = useState(true);
  const [variants, setVariants] = useState([]);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const fetchSellerProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyProducts();
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load seller products', err);
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSellerProducts();
    getCategories()
      .then((res) => {
        if (Array.isArray(res.data)) {
          setCategories(res.data);
          if (res.data.length > 0) setCategoryId(res.data[0].id);
        }
      })
      .catch((e) => console.warn('Failed to load categories', e));
  }, []);

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setDescription('');
    setPrice('');
    setOldPrice('');
    setStock('10');
    setWeightGrams('500');
    if (categories.length > 0) setCategoryId(categories[0].id);
    setImageUrls([]);
    setAllowInspection(true);
    setVariants([]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingProduct(p);
    setName(p.name || '');
    setDescription(p.description || '');
    setPrice(String(p.price || ''));
    setOldPrice(p.oldPrice != null ? String(p.oldPrice) : '');
    setStock(String(p.stock != null ? p.stock : '10'));
    setWeightGrams(String(p.weightGrams != null ? p.weightGrams : '500'));
    setCategoryId(p.categoryId || (categories[0]?.id ?? ''));
    setImageUrls(Array.isArray(p.imageUrls) ? [...p.imageUrls] : []);
    setAllowInspection(p.allowInspection !== false);
    setVariants(Array.isArray(p.variants) ? p.variants.map((v) => ({
      id: v.id,
      sku: v.sku || '',
      size: v.size || '',
      color: v.color || '',
      stock: v.stock != null ? String(v.stock) : '10',
      priceOverride: v.priceOverride != null ? String(v.priceOverride) : '',
    })) : []);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleImageFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingImage(true);
    setFormError(null);

    try {
      for (const file of files) {
        // Validate file type
        const validExtensions = ['image/jpeg', 'image/png', 'image/webp'];
        if (!validExtensions.includes(file.type)) {
          throw new Error(isRTL ? 'يرجى رفع صور بصيغة JPG أو PNG أو WEBP فقط' : 'Only JPG, PNG, WEBP images allowed');
        }

        const formData = new FormData();
        formData.append('file', file);
        const res = await uploadProductImage(formData);
        if (res.data?.url) {
          setImageUrls((prev) => [...prev, res.data.url]);
        }
      }
    } catch (err) {
      console.error('Image upload failed', err);
      setFormError(err?.message || (isRTL ? 'فشل رفع الصورة' : 'Image upload failed'));
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = (indexToRemove) => {
    setImageUrls((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      { sku: '', size: '', color: '', stock: '10', priceOverride: '' },
    ]);
  };

  const handleUpdateVariant = (index, field, value) => {
    setVariants((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleRemoveVariant = (index) => {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (formSaving) return;
    setFormError(null);

    if (!name.trim() || !price || !stock || !weightGrams) {
      setFormError(t('common.fillAllFields'));
      return;
    }

    const parsedPrice = parseFloat(price);
    const parsedOldPrice = oldPrice.trim() ? parseFloat(oldPrice) : null;
    const parsedStock = parseInt(stock, 10);
    const parsedWeight = parseInt(weightGrams, 10);

    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setFormError(isRTL ? 'يرجى إدخال سعر صحيح أكبر من الصفر' : 'Price must be positive');
      return;
    }

    if (isNaN(parsedStock) || parsedStock < 0) {
      setFormError(isRTL ? 'يرجى إدخال كمية مخزون صحيحة' : 'Invalid stock quantity');
      return;
    }

    if (isNaN(parsedWeight) || parsedWeight <= 0) {
      setFormError(isRTL ? 'يرجى إدخال وزن المنتج بالجرام' : 'Invalid product weight');
      return;
    }

    setFormSaving(true);

    const payload = {
      name: name.trim(),
      description: description.trim(),
      price: parsedPrice,
      oldPrice: parsedOldPrice,
      stock: parsedStock,
      weightGrams: parsedWeight,
      categoryId: parseInt(categoryId, 10),
      imageUrls: imageUrls,
      allowInspection: allowInspection,
      variants: variants.map((v) => ({
        id: v.id || undefined,
        sku: v.sku.trim() || undefined,
        size: v.size.trim() || undefined,
        color: v.color.trim() || undefined,
        stock: parseInt(v.stock, 10) || 0,
        priceOverride: v.priceOverride ? parseFloat(v.priceOverride) : null,
      })),
    };

    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, payload);
      } else {
        await createProduct(payload);
      }
      setIsModalOpen(false);
      await fetchSellerProducts();
    } catch (err) {
      console.error('Save product failed', err);
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        t('common.error');
      setFormError(msg);
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm(isRTL ? 'هل أنت متأكد من رغبتك في حذف هذا المنتج؟' : 'Are you sure you want to delete this product?')) {
      return;
    }

    try {
      await deleteProduct(id);
      await fetchSellerProducts();
    } catch (err) {
      alert(t('common.error'));
    }
  };

  const counts = useMemo(() => {
    const active = products.filter((p) => Number(p.stock) > 0).length;
    const low = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length;
    const out = products.filter((p) => Number(p.stock) <= 0).length;
    return { all: products.length, active, low, out };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter === 'active' && Number(p.stock) <= 0) return false;
      if (statusFilter === 'low' && !(Number(p.stock) > 0 && Number(p.stock) <= 5)) return false;
      if (statusFilter === 'out' && Number(p.stock) > 0) return false;
      if (categoryFilter !== 'all' && String(p.categoryId) !== String(categoryFilter)) return false;
      if (q) {
        const hay = `${p.name || ''} ${p.id || ''} ${p.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, statusFilter, categoryFilter, searchQuery]);

  const handleExportCsv = () => {
    const headers = ['ID', 'Name', 'Category', 'Price', 'OldPrice', 'Stock', 'WeightGrams'];
    const rows = filteredProducts.map((p) => [
      p.id,
      `"${String(p.name || '').replace(/"/g, '""')}"`,
      `"${String(p.categoryName || '').replace(/"/g, '""')}"`,
      p.price ?? 0,
      p.oldPrice ?? '',
      p.stock ?? 0,
      p.weightGrams ?? '',
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'egyshop-products.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top Curated Action & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#1A1F1D] p-5 rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-black text-[#181A18] dark:text-[#F6F4EF] text-lg">
                {isRTL ? 'إدارة المنتجات' : 'Manage Products'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996] text-xs font-extrabold">
                {products.length}
              </span>
            </div>
            <p className="text-xs text-[#525855] dark:text-[#A6B0AC] mt-0.5">
              {isRTL ? 'تحكم في منتجاتك وأسعارك والمخزون' : 'Control your products, pricing, and stock'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#858C88] absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isRTL ? 'ابحث بالاسم أو كود SKU...' : 'Search by name or SKU...'}
              className="w-full h-10 ps-10 pe-4 rounded-full bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] text-xs text-[#181A18] dark:text-[#F6F4EF] placeholder-[#858C88] outline-none focus:border-[#113932] dark:focus:border-[#48A996]"
            />
          </div>

          <button
            onClick={fetchSellerProducts}
            type="button"
            className="w-10 h-10 rounded-full border border-[#EAE6DF] dark:border-[#2A332F] bg-white dark:bg-[#141918] text-[#525855] dark:text-[#A6B0AC] hover:text-[#113932] flex items-center justify-center transition-colors cursor-pointer"
            title={t('common.refresh')}
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={openCreateModal}
            type="button"
            className="h-10 px-5 bg-[#113932] dark:bg-[#236B5C] hover:bg-[#0C2924] dark:hover:bg-[#2B806E] text-white font-bold text-xs rounded-full flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>{isRTL ? 'إضافة منتج جديد' : 'Add Product'}</span>
          </button>
        </div>
      </div>

      {/* Filter Pills + Category Filter + Export CSV Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: isRTL ? `الكل (${counts.all})` : `All (${counts.all})` },
            { key: 'active', label: isRTL ? `نشط (${counts.active})` : `Active (${counts.active})` },
            { key: 'low', label: isRTL ? `مخزون منخفض (${counts.low})` : `Low Stock (${counts.low})`, warn: true },
            { key: 'out', label: isRTL ? `نفد المخزون (${counts.out})` : `Out of Stock (${counts.out})` },
          ].map((pill) => {
            const active = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#113932] dark:bg-[#236B5C] text-white border-[#113932] dark:border-[#236B5C]'
                    : pill.warn
                      ? 'bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] border-transparent'
                      : 'bg-white dark:bg-[#1A1F1D] text-[#525855] dark:text-[#A6B0AC] border-[#EAE6DF] dark:border-[#2A332F]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-3 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#EAE6DF] dark:border-[#2A332F] text-xs font-bold text-[#181A18] dark:text-[#F6F4EF] outline-none"
          >
            <option value="all">{isRTL ? 'القسم: الكل' : 'Category: All'}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {isRTL ? c.nameAr || c.name : c.nameEn || c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredProducts.length === 0}
            className="h-9 px-3.5 rounded-full bg-white dark:bg-[#1A1F1D] border border-[#EAE6DF] dark:border-[#2A332F] text-xs font-bold text-[#181A18] dark:text-[#F6F4EF] hover:border-[#113932] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isRTL ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-[#FDECEC] dark:bg-[#321F1A] border border-[#C43E3E]/30 text-[#C43E3E] dark:text-[#F28C6E] rounded-2xl p-4 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Curated Products Table */}
      {loading ? (
        <StoreLoader size="sm" fullHeight={false} />
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl p-12 text-center border border-[#EAE6DF] dark:border-[#2A332F] space-y-4 shadow-xs">
          <Package className="w-16 h-16 text-[#858C88] mx-auto opacity-60" />
          <h3 className="font-bold text-[#181A18] dark:text-[#F6F4EF] text-base">
            {products.length === 0 ? t('seller.noProducts') : isRTL ? 'لا توجد منتجات مطابقة' : 'No matching products'}
          </h3>
          {products.length === 0 && (
            <button
              onClick={openCreateModal}
              className="px-6 py-2.5 bg-[#113932] dark:bg-[#236B5C] text-white font-bold text-xs rounded-full shadow-sm cursor-pointer"
            >
              {t('seller.addProduct')}
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1A1F1D] rounded-3xl border border-[#EAE6DF] dark:border-[#2A332F] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="bg-[#F6F4EF] dark:bg-[#141918] text-[#525855] dark:text-[#A6B0AC] font-extrabold border-b border-[#EAE6DF] dark:border-[#2A332F]">
                <tr>
                  <th className="py-3.5 px-5 text-start">{isRTL ? 'المنتج' : 'Product'}</th>
                  <th className="py-3.5 px-4 text-start">{t('seller.category')}</th>
                  <th className="py-3.5 px-4 text-start">{t('seller.price')}</th>
                  <th className="py-3.5 px-4 text-start">{t('seller.stock')}</th>
                  <th className="py-3.5 px-4 text-center">{isRTL ? 'الحالة' : 'Status'}</th>
                  <th className="py-3.5 px-5 text-center">{isRTL ? 'إجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6DF] dark:divide-[#2A332F]">
                {filteredProducts.map((p) => {
                  const img = p.imageUrls?.[0] ? getImageUrl(p.imageUrls[0]) : null;
                  const isLow = p.stock > 0 && p.stock <= 5;
                  const isOut = p.stock <= 0;

                  return (
                    <tr key={`seller-prod-${p.id}`} className="hover:bg-[#F6F4EF]/60 dark:hover:bg-[#232C29]/40 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3.5">
                          <div className="w-14 h-14 rounded-xl bg-[#E7EFEA] dark:bg-[#232C29] overflow-hidden flex-shrink-0 flex items-center justify-center p-1.5">
                            {img ? (
                              <img
                                src={img}
                                alt=""
                                onError={handleImageError}
                                className="w-full h-full object-contain dark:brightness-95"
                              />
                            ) : (
                              <Package className="w-6 h-6 text-[#858C88]" />
                            )}
                          </div>
                          <div>
                            <span className="font-extrabold text-sm text-[#181A18] dark:text-[#F6F4EF] block line-clamp-1 max-w-xs">
                              {p.name}
                            </span>
                            <span className="text-[11px] text-[#858C88] dark:text-[#6E7874] font-mono">
                              SKU-{p.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-[#525855] dark:text-[#A6B0AC] font-semibold">
                        {p.categoryName || '—'}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-black text-sm text-[#113932] dark:text-[#48A996]">
                          {formatCurrency(p.price)}
                        </span>
                        {p.oldPrice && (
                          <span className="block text-[11px] text-[#858C88] dark:text-[#6E7874] line-through">
                            {formatCurrency(p.oldPrice)}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block font-extrabold px-2.5 py-1 rounded-full text-[11px] ${
                            isOut
                              ? 'bg-[#E4E1D8] dark:bg-[#252A28] text-[#525855] dark:text-[#8F9995]'
                              : isLow
                                ? 'bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E]'
                                : 'bg-[#DCE7E3] dark:bg-[#1B2D29] text-[#113932] dark:text-[#48A996]'
                          }`}
                        >
                          {isOut
                            ? isRTL ? 'نفد المخزون' : 'Out of Stock'
                            : isLow
                              ? isRTL ? `باقي ${p.stock} فقط` : `Only ${p.stock} left`
                              : isRTL ? `متوفر: ${p.stock}` : `In Stock: ${p.stock}`}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isOut
                              ? 'bg-[#F6F4EF] dark:bg-[#252A28] text-[#858C88]'
                              : 'bg-[#E6F4EE] dark:bg-[#172E26] text-[#1F7A5A] dark:text-[#34B387]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isOut ? 'bg-[#858C88]' : 'bg-[#1F7A5A] dark:bg-[#34B387]'}`} />
                          <span>{isOut ? (isRTL ? 'متوقف' : 'Inactive') : (isRTL ? 'نشط' : 'Active')}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Link
                            to={`/product/${p.id}`}
                            className="p-2 rounded-lg bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] text-[#525855] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996] transition-colors"
                            title={isRTL ? 'معاينة' : 'Preview'}
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => openEditModal(p)}
                            type="button"
                            className="p-2 rounded-lg bg-[#F6F4EF] dark:bg-[#141918] border border-[#EAE6DF] dark:border-[#2A332F] text-[#525855] dark:text-[#A6B0AC] hover:text-[#113932] dark:hover:text-[#48A996] transition-colors cursor-pointer"
                            title={t('common.edit')}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id)}
                            type="button"
                            className="p-2 rounded-lg bg-[#FBECE7] dark:bg-[#321F1A] text-[#C85A38] dark:text-[#F28C6E] hover:bg-[#D95D39] hover:text-white transition-colors cursor-pointer"
                            title={t('common.delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 border-t border-[#EAE6DF] dark:border-[#2A332F] text-xs text-[#858C88] dark:text-[#A6B0AC]">
            {isRTL
              ? `عرض ${filteredProducts.length} من ${products.length} منتج`
              : `Showing ${filteredProducts.length} of ${products.length} products`}
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
          <div role="dialog" aria-modal="true" aria-label="إدارة المنتج / Product Modal" className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-black text-sm text-slate-900">
                {editingProduct
                  ? isRTL ? `تعديل المنتج #${editingProduct.id}` : `Edit Product #${editingProduct.id}`
                  : t('seller.addProduct')}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="bg-red-50 text-red-800 p-3 rounded-xl text-xs font-semibold border border-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('seller.productName')} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isRTL ? 'مثال: ساعة يد ذكية مقاومة للماء' : 'e.g. Smart Waterproof Watch'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('seller.category')} *
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none bg-white"
                  >
                    {categories.map((c) => (
                      <option key={`cat-opt-${c.id}`} value={c.id}>
                        {isRTL ? c.nameAr || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('seller.weightGrams')} *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    placeholder="500"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('seller.price')} *
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="299"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('seller.oldPrice')}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={oldPrice}
                    onChange={(e) => setOldPrice(e.target.value)}
                    placeholder="399"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {t('seller.stock')} *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="10"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t('seller.description')}
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('seller.description')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none"
                ></textarea>
              </div>

              {/* Allow Inspection Checkbox (GAP-BUY-01) */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-emerald-900">
                    {isRTL ? 'معاينة الطرد عند الاستلام أمام المندوب' : 'Open-Box Inspection Allowed'}
                  </div>
                  <div className="text-[11px] text-emerald-700">
                    {isRTL
                      ? 'السماح للعميل بفتح الشحنة وفحص المنتج قبل سداد قيمة الدفع عند الاستلام (يرفع نسبة نجاح التسليم بنسبة 40%)'
                      : 'Allow buyer to inspect the package at the doorstep before paying.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={allowInspection}
                  onChange={(e) => setAllowInspection(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded border-emerald-300 focus:ring-emerald-500"
                />
              </div>

              {/* Product Variants Management (GAP-SEL-02) */}
              <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">
                      {isRTL ? 'مقاسات وألوان وخصائص المنتج (Product Variants)' : 'Product Variants (Sizes & Colors)'}
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      {isRTL
                        ? 'أضف المقاسات أو الألوان مع المخزون الخاص وسعر التخفيض إن وجد'
                        : 'Define variants with dedicated stock and optional price override.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddVariant}
                    className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isRTL ? 'إضافة خيار' : 'Add Variant'}</span>
                  </button>
                </div>

                {variants.length === 0 ? (
                  <div className="text-center py-3 text-slate-400 text-xs font-medium">
                    {isRTL ? 'لا توجد خيارات إضافية للمنتج (يعتمد على السعر والمخزون الأساسي)' : 'No variants defined (uses base price & stock)'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {variants.map((v, idx) => (
                      <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-white p-2.5 rounded-xl border border-slate-200 items-center text-xs">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isRTL ? 'المقاس' : 'Size'}</label>
                          <input
                            type="text"
                            value={v.size}
                            onChange={(e) => handleUpdateVariant(idx, 'size', e.target.value)}
                            placeholder="e.g. XL, 42"
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isRTL ? 'اللون' : 'Color'}</label>
                          <input
                            type="text"
                            value={v.color}
                            onChange={(e) => handleUpdateVariant(idx, 'color', e.target.value)}
                            placeholder="e.g. أحمر, Red"
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">SKU</label>
                          <input
                            type="text"
                            value={v.sku}
                            onChange={(e) => handleUpdateVariant(idx, 'sku', e.target.value)}
                            placeholder="SKU-101"
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isRTL ? 'المخزون' : 'Stock'}</label>
                          <input
                            type="number"
                            min="0"
                            value={v.stock}
                            onChange={(e) => handleUpdateVariant(idx, 'stock', e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">{isRTL ? 'السعر البديل' : 'Price Override'}</label>
                          <input
                            type="number"
                            step="0.01"
                            value={v.priceOverride}
                            onChange={(e) => handleUpdateVariant(idx, 'priceOverride', e.target.value)}
                            placeholder="Optional"
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <div className="flex justify-end pt-3 sm:pt-0">
                          <button
                            type="button"
                            onClick={() => handleRemoveVariant(idx)}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Real Multi-Image Uploader */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  {t('seller.imageUrls')} (JPG, PNG, WEBP):
                </label>

                {/* Upload Trigger */}
                <label className="border-2 border-dashed border-slate-300 hover:border-orange-500 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition-colors bg-slate-50 hover:bg-orange-50/20">
                  <Upload className="w-6 h-6 text-orange-500 mb-1" />
                  <span className="text-xs font-bold text-slate-700">
                    {uploadingImage
                      ? t('seller.uploading')
                      : (isRTL ? 'انقر لاختيار صور من جهازك' : 'Click to select image files')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    {isRTL ? 'الحد الأقصى 5 ميجابايت لكل صورة' : 'Max 5MB per image'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploadingImage}
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                </label>

                {/* Image Previews */}
                {imageUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {imageUrls.map((url, idx) => {
                      const resolvedUrl = getImageUrl(url);
                      return (
                        <div
                          key={`img-preview-${idx}`}
                          className="relative w-20 h-20 rounded-xl border border-slate-200 overflow-hidden bg-slate-100 group"
                        >
                          <img
                            src={resolvedUrl}
                            alt=""
                            onError={handleImageError}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="absolute top-1 end-1 bg-red-600 text-white rounded-full p-1 opacity-90 hover:opacity-100 transition-opacity"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={formSaving || uploadingImage}
                  className="px-6 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50"
                >
                  {formSaving ? (isRTL ? 'جاري الحفظ...' : 'Saving...') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
