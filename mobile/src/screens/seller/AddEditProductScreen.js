import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  Modal,
  StyleSheet,
  I18nManager,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { createProduct, updateProduct, uploadProductImage } from '../../api/productsApi';
import { getCategories } from '../../api/categoriesApi';
import { getMySellerProfile } from '../../api/usersApi';
import { getImageUrl } from '../../utils/imageUrl';
import { getCategoryIconName } from '../../utils/categoryIcons';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';

const MAX_IMAGES = 6;
const MAX_IMAGE_DIMENSION = 1600;
const JPEG_COMPRESS_QUALITY = 0.8;
const DRAFT_STORAGE_KEY = '@egyshop_seller_product_draft_v1';

const PRESET_COLORS = [
  { key: 'ivory', ar: 'عاجي', en: 'Ivory', hex: '#F3EFE7', border: '#D7D2C8' },
  { key: 'forest', ar: 'أخضر غامق', en: 'Forest Green', hex: '#113932', border: '#113932' },
  { key: 'charcoal', ar: 'أسود', en: 'Black', hex: '#1F2422', border: '#1F2422' },
  { key: 'terracotta', ar: 'تيراكوتا', en: 'Terracotta', hex: '#C85A38', border: '#C85A38' },
  { key: 'camel', ar: 'جملي', en: 'Camel', hex: '#9E7349', border: '#9E7349' },
];

const DEFAULT_SIZES = ['40', '41', '42', '43'];

export default function AddEditProductScreen({ route, navigation }) {
  const { isDark } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language?.startsWith('ar');
  const rowDirection = isRTL !== I18nManager.isRTL ? 'row-reverse' : 'row';
  const textAlign = isRTL ? 'right' : 'left';
  const currency = isRTL ? 'ج.م' : 'EGP';

  const editingProduct = route.params?.product;
  const isMountedRef = useRef(true);

  // Price mapping:
  // If editingProduct has oldPrice > price: basePrice = oldPrice, discountPrice = price
  // Else: basePrice = price, discountPrice = ''
  const initialHasDiscount =
    editingProduct?.oldPrice != null &&
    editingProduct?.price != null &&
    Number(editingProduct.oldPrice) > Number(editingProduct.price);

  const [name, setName] = useState(editingProduct?.name || '');
  const [description, setDescription] = useState(editingProduct?.description || '');
  const [basePrice, setBasePrice] = useState(
    initialHasDiscount
      ? String(editingProduct.oldPrice)
      : editingProduct?.price != null
        ? String(editingProduct.price)
        : ''
  );
  const [discountPrice, setDiscountPrice] = useState(
    initialHasDiscount ? String(editingProduct.price) : ''
  );
  const [stock, setStock] = useState(
    editingProduct?.stock != null ? String(editingProduct.stock) : '1'
  );
  const [weightGrams, setWeightGrams] = useState(
    editingProduct?.weightGrams != null ? String(editingProduct.weightGrams) : '500'
  );

  // Quick Colors & Sizes selection
  const [selectedColors, setSelectedColors] = useState(() => {
    if (!Array.isArray(editingProduct?.variants)) return [];
    const unique = new Set();
    editingProduct.variants.forEach((v) => {
      if (v.color) unique.add(v.color);
    });
    return Array.from(unique);
  });
  const [customColors, setCustomColors] = useState([]);

  const [availableSizes, setAvailableSizes] = useState(() => {
    const base = [...DEFAULT_SIZES];
    if (Array.isArray(editingProduct?.variants)) {
      editingProduct.variants.forEach((v) => {
        if (v.size && !base.includes(v.size)) base.push(v.size);
      });
    }
    return base;
  });
  const [selectedSizes, setSelectedSizes] = useState(() => {
    if (!Array.isArray(editingProduct?.variants)) return [];
    const unique = new Set();
    editingProduct.variants.forEach((v) => {
      if (v.size) unique.add(v.size);
    });
    return Array.from(unique);
  });

  // Custom color/size modals
  const [customInputModal, setCustomInputModal] = useState(null); // 'color' | 'size' | null
  const [customInputValue, setCustomInputValue] = useState('');

  // Advanced Product Variants State (preserved for power sellers)
  const [variants, setVariants] = useState(
    Array.isArray(editingProduct?.variants) ? editingProduct.variants : []
  );
  const [newVariantSize, setNewVariantSize] = useState('');
  const [newVariantColor, setNewVariantColor] = useState('');
  const [newVariantPrice, setNewVariantPrice] = useState('');
  const [newVariantStock, setNewVariantStock] = useState('');
  const [newVariantSku, setNewVariantSku] = useState('');
  const [showAdvancedVariants, setShowAdvancedVariants] = useState(false);

  // Category selector
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [selectedCategoryKey, setSelectedCategoryKey] = useState(
    editingProduct?.categoryKey || null
  );
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);

  // Preview modal
  const [previewVisible, setPreviewVisible] = useState(false);

  // Ordered product images state (up to MAX_IMAGES)
  const [images, setImages] = useState(() => {
    const initialUrls = Array.isArray(editingProduct?.imageUrls)
      ? editingProduct.imageUrls.slice(0, MAX_IMAGES)
      : [];
    return initialUrls.map((url, idx) => ({
      id: `existing_${idx}_${Date.now()}`,
      localUri: url,
      remoteUrl: url,
      asset: null,
      status: 'uploaded',
      progress: 100,
      errorMsg: null,
    }));
  });

  const [loading, setLoading] = useState(false);
  const [, setDispatchCityChecked] = useState(false);

  const anyUploading = images.some((img) => img.status === 'uploading');

  // Auto-calculated discount %
  const discountPercent = useMemo(() => {
    const baseNum = parseFloat(basePrice);
    const discNum = parseFloat(discountPrice);
    if (!isNaN(baseNum) && !isNaN(discNum) && baseNum > 0 && discNum > 0 && discNum < baseNum) {
      return Math.round(((baseNum - discNum) / baseNum) * 100);
    }
    return 0;
  }, [basePrice, discountPrice]);

  // Restore draft when adding a new product
  useEffect(() => {
    if (editingProduct) return;
    let active = true;
    AsyncStorage.getItem(DRAFT_STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const draft = JSON.parse(raw);
        if (draft.name) setName(draft.name);
        if (draft.description) setDescription(draft.description);
        if (draft.basePrice) setBasePrice(draft.basePrice);
        if (draft.discountPrice) setDiscountPrice(draft.discountPrice);
        if (draft.stock) setStock(draft.stock);
        if (draft.weightGrams) setWeightGrams(draft.weightGrams);
        if (draft.selectedCategoryKey) setSelectedCategoryKey(draft.selectedCategoryKey);
        if (Array.isArray(draft.selectedColors)) setSelectedColors(draft.selectedColors);
        if (Array.isArray(draft.selectedSizes)) setSelectedSizes(draft.selectedSizes);
        if (Array.isArray(draft.variants)) setVariants(draft.variants);
        if (Array.isArray(draft.imageUrls) && draft.imageUrls.length > 0) {
          setImages(
            draft.imageUrls.slice(0, MAX_IMAGES).map((url, idx) => ({
              id: `draft_${idx}_${Date.now()}`,
              localUri: url,
              remoteUrl: url,
              asset: null,
              status: 'uploaded',
              progress: 100,
              errorMsg: null,
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [editingProduct]);

  useEffect(() => {
    isMountedRef.current = true;

    const verifySellerProfile = async () => {
      try {
        const res = await getMySellerProfile();
        if (isMountedRef.current) {
          if (!res?.data?.dispatchCity) {
            Alert.alert(t('seller.dispatchAlertTitle'), t('seller.dispatchAlertMsg'), [
              {
                text: t('common.cancel'),
                style: 'cancel',
                onPress: () => {
                  if (navigation.canGoBack()) {
                    navigation.goBack();
                  }
                },
              },
              {
                text: t('seller.goToProfile'),
                onPress: () => navigation.navigate('SellerRoot', { screen: 'Profile' }),
              },
            ]);
          }
          setDispatchCityChecked(true);
        }
      } catch {
        if (isMountedRef.current) setDispatchCityChecked(true);
      }
    };

    const fetchCategoriesList = async () => {
      try {
        setLoadingCategories(true);
        const res = await getCategories();
        const fetched = Array.isArray(res.data) ? res.data : [];
        if (!isMountedRef.current) return;
        setCategories(fetched);

        if (editingProduct) {
          if (editingProduct.categoryKey) {
            setSelectedCategoryKey(editingProduct.categoryKey);
          } else if (editingProduct.categoryId) {
            const matched = fetched.find((c) => c.id === editingProduct.categoryId);
            if (matched) setSelectedCategoryKey(matched.key);
          }
        }
      } catch (err) {
        console.error('Failed to load categories', err);
        if (isMountedRef.current) {
          Alert.alert(t('common.error'), t('seller.loadCategoriesError'));
        }
      } finally {
        if (isMountedRef.current) setLoadingCategories(false);
      }
    };

    verifySellerProfile();
    fetchCategoriesList();
    return () => {
      isMountedRef.current = false;
    };
  }, [editingProduct, t, navigation]);

  const handleSaveDraft = async () => {
    try {
      const payload = {
        name,
        description,
        basePrice,
        discountPrice,
        stock,
        weightGrams,
        selectedCategoryKey,
        selectedColors,
        selectedSizes,
        variants,
        imageUrls: images.map((img) => img.remoteUrl).filter(Boolean),
      };
      await AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      Alert.alert(t('common.success'), t('addProductForm.draftSaved'));
    } catch {
      Alert.alert(t('common.error'), t('common.error'));
    }
  };

  const updateImageItem = (id, patch) => {
    if (!isMountedRef.current) return;
    setImages((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const resizeAndCompressImage = async (asset) => {
    const actions = [];
    const width = asset?.width || 0;
    const height = asset?.height || 0;

    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
      if (width >= height) {
        actions.push({ resize: { width: MAX_IMAGE_DIMENSION } });
      } else {
        actions.push({ resize: { height: MAX_IMAGE_DIMENSION } });
      }
    }

    const manipulated = await manipulateAsync(asset.uri, actions, {
      compress: JPEG_COMPRESS_QUALITY,
      format: SaveFormat.JPEG,
    });
    return manipulated.uri;
  };

  const processAndUploadItem = async (item) => {
    updateImageItem(item.id, {
      status: 'uploading',
      progress: 5,
      errorMsg: null,
    });

    try {
      let uploadUri = item.localUri;
      if (item.asset) {
        try {
          uploadUri = await resizeAndCompressImage(item.asset);
        } catch (manipErr) {
          console.warn('Image manipulation fallback to original URI', manipErr);
          uploadUri = item.asset.uri;
        }
      }

      if (!isMountedRef.current) return;
      updateImageItem(item.id, { localUri: uploadUri, progress: 15 });

      const fileName = `product_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`;
      const formData = new FormData();
      formData.append('file', {
        uri: uploadUri,
        name: fileName,
        type: 'image/jpeg',
      });

      const res = await uploadProductImage(formData, (progressEvent) => {
        if (!progressEvent || !progressEvent.total) return;
        const pct = Math.min(
          99,
          Math.max(15, Math.round((progressEvent.loaded * 100) / progressEvent.total))
        );
        updateImageItem(item.id, { progress: pct });
      });

      if (res.data?.url) {
        updateImageItem(item.id, {
          remoteUrl: res.data.url,
          status: 'uploaded',
          progress: 100,
          errorMsg: null,
        });
      } else {
        throw new Error(t('seller.uploadImageFailed'));
      }
    } catch (err) {
      console.error('Image upload failed', err);
      const msg = err.response?.data?.error || t('seller.uploadImageFailed');
      updateImageItem(item.id, {
        status: 'error',
        progress: 0,
        errorMsg: msg,
      });
    }
  };

  const pickImages = async () => {
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      Alert.alert(t('common.error'), t('seller.maxImagesReached'));
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 1,
      });

      if (!result.canceled && Array.isArray(result.assets) && result.assets.length > 0) {
        const selectedAssets = result.assets.slice(0, remaining);
        const now = Date.now();
        const newItems = selectedAssets.map((asset, idx) => ({
          id: `img_${now}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
          localUri: asset.uri,
          remoteUrl: null,
          asset,
          status: 'uploading',
          progress: 0,
          errorMsg: null,
        }));

        setImages((prev) => [...prev, ...newItems].slice(0, MAX_IMAGES));

        for (const item of newItems) {
          processAndUploadItem(item);
        }
      }
    } catch (err) {
      console.error('Image picker error', err);
      Alert.alert(t('common.error'), t('seller.imagePickerError'));
    }
  };

  const handleRetryUpload = (id) => {
    const target = images.find((img) => img.id === id);
    if (target) processAndUploadItem(target);
  };

  const handleRemoveImage = (id) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleMakeMain = (index) => {
    if (index <= 0 || index >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      next.unshift(chosen);
      return next;
    });
  };

  const toggleColor = (colorLabel) => {
    setSelectedColors((prev) =>
      prev.includes(colorLabel) ? prev.filter((c) => c !== colorLabel) : [...prev, colorLabel]
    );
  };

  const toggleSize = (sz) => {
    setSelectedSizes((prev) => (prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]));
  };

  const handleConfirmCustomInput = () => {
    const val = customInputValue.trim();
    if (!val) {
      setCustomInputModal(null);
      return;
    }
    if (customInputModal === 'color') {
      if (!customColors.includes(val)) setCustomColors((prev) => [...prev, val]);
      if (!selectedColors.includes(val)) setSelectedColors((prev) => [...prev, val]);
    } else if (customInputModal === 'size') {
      if (!availableSizes.includes(val)) setAvailableSizes((prev) => [...prev, val]);
      if (!selectedSizes.includes(val)) setSelectedSizes((prev) => [...prev, val]);
    }
    setCustomInputValue('');
    setCustomInputModal(null);
  };

  const handleAddVariant = () => {
    if (!newVariantSize.trim() && !newVariantColor.trim()) {
      Alert.alert(t('seller.variantAlertTitle'), t('seller.variantReqAlert'));
      return;
    }
    const st = parseInt(newVariantStock, 10);
    if (isNaN(st) || st < 0) {
      Alert.alert(t('seller.variantAlertTitle'), t('seller.variantStockAlert'));
      return;
    }
    const pr = newVariantPrice.trim() ? parseFloat(newVariantPrice) : null;
    if (pr !== null && (isNaN(pr) || pr <= 0)) {
      Alert.alert(t('seller.variantAlertTitle'), t('seller.variantPriceAlert'));
      return;
    }

    setVariants((prev) => [
      ...prev,
      {
        sku: newVariantSku.trim() || null,
        size: newVariantSize.trim() || null,
        color: newVariantColor.trim() || null,
        priceOverride: pr,
        stock: st,
      },
    ]);
    setNewVariantSize('');
    setNewVariantColor('');
    setNewVariantPrice('');
    setNewVariantStock('');
    setNewVariantSku('');
  };

  const handleRemoveVariant = (index) => {
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  const adjustStock = (delta) => {
    const current = parseInt(stock, 10) || 0;
    const next = Math.max(0, current + delta);
    setStock(String(next));
  };

  const handleSave = async () => {
    if (!name.trim() || !basePrice.trim() || !stock.trim()) {
      Alert.alert(t('common.error'), t('common.fillAllFields'));
      return;
    }

    const effectiveDescription = description.trim() || name.trim();
    const parsedWeight = parseInt(weightGrams, 10) || 500;
    if (parsedWeight <= 0) {
      Alert.alert(t('common.error'), t('seller.weightAlert'));
      return;
    }

    const selectedCategory = categories.find((c) => c.key === selectedCategoryKey);
    if (!selectedCategory) {
      Alert.alert(t('common.error'), t('seller.selectCategory'));
      return;
    }

    if (images.some((img) => img.status === 'uploading')) {
      Alert.alert(t('common.error'), t('seller.waitForUploads'));
      return;
    }

    if (images.some((img) => img.status === 'error')) {
      Alert.alert(t('common.error'), t('seller.fixFailedUploads'));
      return;
    }

    const parsedBase = parseFloat(basePrice);
    const parsedDisc = discountPrice.trim() ? parseFloat(discountPrice) : null;
    if (isNaN(parsedBase) || parsedBase <= 0) {
      Alert.alert(t('common.error'), t('common.fillAllFields'));
      return;
    }

    const hasValidDiscount = parsedDisc !== null && !isNaN(parsedDisc) && parsedDisc > 0 && parsedDisc < parsedBase;
    const finalPrice = hasValidDiscount ? parsedDisc : parsedBase;
    const finalOldPrice = hasValidDiscount ? parsedBase : null;
    const parsedStock = Math.max(0, parseInt(stock, 10) || 0);

    const orderedImageUrls = images
      .map((img) => img.remoteUrl)
      .filter(Boolean)
      .slice(0, MAX_IMAGES);

    // Build variants: use explicit advanced variants if present, otherwise synthesize from quick colors/sizes
    let finalVariants = null;
    if (variants.length > 0) {
      finalVariants = variants.map((v) => ({
        sku: v.sku || null,
        size: v.size || null,
        color: v.color || null,
        priceOverride: v.priceOverride || null,
        stock: v.stock || 0,
        imageUrl: v.imageUrl || null,
      }));
    } else if (selectedColors.length > 0 || selectedSizes.length > 0) {
      const combos = [];
      const cols = selectedColors.length > 0 ? selectedColors : [null];
      const szs = selectedSizes.length > 0 ? selectedSizes : [null];
      const perComboStock = Math.max(1, Math.floor(parsedStock / (cols.length * szs.length)));
      cols.forEach((c) => {
        szs.forEach((s) => {
          combos.push({
            sku: null,
            size: s,
            color: c,
            priceOverride: null,
            stock: perComboStock,
            imageUrl: null,
          });
        });
      });
      finalVariants = combos;
    }

    setLoading(true);
    try {
      const data = {
        name: name.trim(),
        description: effectiveDescription,
        price: finalPrice,
        oldPrice: finalOldPrice,
        stock: parsedStock,
        weightGrams: parsedWeight,
        imageUrls: orderedImageUrls,
        categoryId: selectedCategory.id,
        variants: finalVariants,
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, data);
      } else {
        await createProduct(data);
        await AsyncStorage.removeItem(DRAFT_STORAGE_KEY).catch(() => {});
      }
      navigation.goBack();
    } catch (err) {
      const errData = err.response?.data;
      const validationMsg = errData?.errors
        ? Object.values(errData.errors).flat().join('\n')
        : null;
      Alert.alert(t('common.error'), validationMsg || errData?.error || err.message);
    } finally {
      setLoading(false);
    }
  };

  // Design tokens (Light + Forest-Charcoal Dark)
  const canvasBg = colors.screenBg;
  const cardBg = colors.cardBg;
  const inputBg = isDark ? colors.inputBg : '#F5F3EE';
  const subtleTileBg = isDark ? colors.placeholderBg : '#E3ECE8';
  const primaryCtaBg = isDark ? colors.primaryCta : '#113932';
  const primaryInk = isDark ? colors.primaryLight : '#113932';
  const softPrimaryBg = isDark ? colors.primarySoft : '#DCE7E3';
  const accentColor = isDark ? '#E56B47' : '#C85A38';
  const accentSoftBg = isDark ? colors.accentSoft : '#FBECE7';
  const accentSoftInk = isDark ? '#F28C6E' : '#C85A38';
  const dockBg = isDark ? colors.elevatedBg : '#FFFFFF';

  const selectedCategoryObj = categories.find((c) => c.key === selectedCategoryKey);
  const selectedCategoryLabel = selectedCategoryObj
    ? t(`categories.${selectedCategoryObj.key}`, { defaultValue: selectedCategoryObj.key })
    : t('seller.selectCategory');

  const previewPrice = discountPercent > 0 ? discountPrice : basePrice;
  const previewMainImage = images[0]
    ? getImageUrl(images[0].remoteUrl || images[0].localUri) || images[0].localUri
    : null;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: canvasBg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Integrated Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            flexDirection: rowDirection,
            backgroundColor: canvasBg,
          },
        ]}
      >
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => navigation.goBack()}
          style={[
            styles.backBtn,
            {
              backgroundColor: cardBg,
              borderColor: colors.border,
            },
            shadows.soft,
          ]}
        >
          <MaterialCommunityIcons
            name={isRTL ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.textPrimary}
          />
        </TouchableOpacity>

        <Text
          numberOfLines={1}
          style={[styles.headerTitle, { color: colors.textPrimary }]}
        >
          {editingProduct ? t('seller.editProduct') : t('seller.addProduct')}
        </Text>

        {!editingProduct ? (
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={handleSaveDraft}
            style={styles.draftBtn}
          >
            <Text style={[styles.draftBtnText, { color: colors.textSecondary }]}>
              {t('addProductForm.saveDraft')}
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 64 }} />
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 16) + 104,
          gap: 14,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* CARD 1: Product Images */}
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          <View style={[styles.cardHeaderRow, { flexDirection: rowDirection }]}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              {t('addProductForm.imagesTitle')}
            </Text>
            <Text style={[styles.imageCounterText, { color: colors.textSecondary }]}>
              {images.length} / {MAX_IMAGES}
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              flexDirection: rowDirection,
              gap: 10,
              paddingVertical: 2,
            }}
          >
            {/* Dashed Add Photo Tile */}
            {images.length < MAX_IMAGES && (
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={pickImages}
                style={[
                  styles.addPhotoTile,
                  {
                    backgroundColor: isDark ? '#1B2D29' : subtleTileBg,
                    borderColor: isDark ? '#2F6E60' : '#B9CEC7',
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="camera-plus-outline"
                  size={26}
                  color={primaryInk}
                />
                <Text style={[styles.addPhotoLabel, { color: primaryInk }]}>
                  {t('addProductForm.addPhoto')}
                </Text>
              </TouchableOpacity>
            )}

            {/* Uploaded Image Tiles */}
            {images.map((item, idx) => {
              const isMain = idx === 0;
              const previewUri = getImageUrl(item.remoteUrl || item.localUri) || item.localUri;

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.88}
                  onPress={() => !isMain && handleMakeMain(idx)}
                  style={[
                    styles.photoTile,
                    {
                      backgroundColor: subtleTileBg,
                      borderColor: isMain ? primaryCtaBg : colors.border,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: previewUri }}
                    style={[styles.photoImg, isDark && { opacity: 0.95 }]}
                    resizeMode="cover"
                  />

                  {/* Main Badge on first image */}
                  {isMain && (
                    <View
                      style={[
                        styles.mainBadge,
                        {
                          backgroundColor: primaryCtaBg,
                          [isRTL ? 'right' : 'left']: 6,
                        },
                      ]}
                    >
                      <Text style={styles.mainBadgeText}>
                        {t('addProductForm.mainBadge')}
                      </Text>
                    </View>
                  )}

                  {/* Remove X button */}
                  <TouchableOpacity
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={t('seller.removeImage')}
                    onPress={() => handleRemoveImage(item.id)}
                    style={[
                      styles.removePhotoBtn,
                      {
                        backgroundColor: cardBg,
                        [isRTL ? 'left' : 'right']: 6,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={13}
                      color={colors.textPrimary}
                    />
                  </TouchableOpacity>

                  {/* Uploading overlay */}
                  {item.status === 'uploading' && (
                    <View style={styles.uploadOverlay}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.uploadPctText}>{item.progress}%</Text>
                    </View>
                  )}

                  {/* Error overlay */}
                  {item.status === 'error' && (
                    <TouchableOpacity
                      onPress={() => handleRetryUpload(item.id)}
                      style={[styles.uploadOverlay, { backgroundColor: 'rgba(185,28,28,0.85)' }]}
                    >
                      <MaterialCommunityIcons name="refresh" size={20} color="#FFFFFF" />
                      <Text style={styles.uploadPctText}>{t('seller.retryUpload')}</Text>
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* CARD 2: Name, Category, Price & Discount, Description */}
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          {/* Product Name */}
          <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign }]}>
            {t('seller.productName')}
          </Text>
          <TextInput
            style={[
              styles.inputBox,
              {
                backgroundColor: inputBg,
                borderColor: colors.border,
                color: colors.textPrimary,
                textAlign,
              },
            ]}
            placeholder={t('seller.productName')}
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          {/* Category Dropdown */}
          <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign, marginTop: 12 }]}>
            {t('seller.category')}
          </Text>
          <TouchableOpacity
            accessible={true}
            accessibilityRole="button"
            onPress={() => setCategoryModalVisible(true)}
            style={[
              styles.dropdownBtn,
              {
                flexDirection: rowDirection,
                backgroundColor: inputBg,
                borderColor: colors.border,
              },
            ]}
          >
            {loadingCategories ? (
              <ActivityIndicator size="small" color={primaryInk} />
            ) : (
              <Text
                numberOfLines={1}
                style={[
                  styles.dropdownText,
                  {
                    color: selectedCategoryObj ? colors.textPrimary : colors.textMuted,
                    textAlign,
                  },
                ]}
              >
                {selectedCategoryLabel}
              </Text>
            )}
            <MaterialCommunityIcons
              name="chevron-down"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {/* Price & After-Discount 2-column row */}
          <View style={[styles.twoColRow, { flexDirection: rowDirection, marginTop: 12 }]}>
            {/* Original / Base Price */}
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign }]}>
                {t('seller.price')}
              </Text>
              <TextInput
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: inputBg,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                    textAlign,
                    fontWeight: '700',
                  },
                ]}
                placeholder="1,700"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={basePrice}
                onChangeText={setBasePrice}
              />
            </View>

            {/* After Discount Price + Live Discount Badge */}
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign }]}>
                {t('addProductForm.afterDiscount')}
              </Text>
              <View
                style={[
                  styles.discountInputWrap,
                  {
                    flexDirection: rowDirection,
                    backgroundColor: inputBg,
                    borderColor: colors.border,
                  },
                ]}
              >
                <TextInput
                  style={[
                    styles.discountInputInner,
                    { color: colors.textPrimary, textAlign },
                  ]}
                  placeholder="1,450"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={discountPrice}
                  onChangeText={setDiscountPrice}
                />
                {discountPercent > 0 && (
                  <View style={[styles.discountPill, { backgroundColor: accentSoftBg }]}>
                    <Text style={[styles.discountPillText, { color: accentSoftInk }]}>
                      {t('addProductForm.discountPercent', { percent: discountPercent })}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Description & Weight (required by backend) */}
          <View style={[styles.sectionDivider, { backgroundColor: colors.border }]} />
          <Text style={[styles.fieldLabel, { color: colors.textPrimary, textAlign }]}>
            {t('seller.description')}
          </Text>
          <TextInput
            style={[
              styles.textAreaBox,
              {
                backgroundColor: inputBg,
                borderColor: colors.border,
                color: colors.textPrimary,
                textAlign,
              },
            ]}
            placeholder={t('seller.description')}
            placeholderTextColor={colors.textMuted}
            multiline
            textAlignVertical="top"
            value={description}
            onChangeText={setDescription}
          />

          <View style={[styles.weightRow, { flexDirection: rowDirection }]}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginBottom: 0 }]}>
              {t('seller.weightUnit')}
            </Text>
            <TextInput
              style={[
                styles.weightInput,
                {
                  backgroundColor: inputBg,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              placeholder="500"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              value={weightGrams}
              onChangeText={setWeightGrams}
            />
          </View>
        </View>

        {/* CARD 3: Colors, Sizes & Available Quantity */}
        <View
          style={[
            styles.card,
            { backgroundColor: cardBg, borderColor: colors.border },
            !isDark && shadows.soft,
          ]}
        >
          {/* Colors Row */}
          <View style={[styles.optionRow, { flexDirection: rowDirection }]}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              {t('addProductForm.colorsLabel')}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: rowDirection,
                alignItems: 'center',
                gap: 8,
              }}
            >
              {PRESET_COLORS.map((c) => {
                const label = isRTL ? c.ar : c.en;
                const active = selectedColors.includes(label);
                return (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => toggleColor(label)}
                    accessibilityLabel={label}
                    style={[
                      styles.colorOuterRing,
                      {
                        borderColor: active ? primaryInk : 'transparent',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.colorCircle,
                        {
                          backgroundColor: c.hex,
                          borderColor: c.border,
                        },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}

              {customColors.map((col) => {
                const active = selectedColors.includes(col);
                return (
                  <TouchableOpacity
                    key={col}
                    onPress={() => toggleColor(col)}
                    style={[
                      styles.sizePill,
                      {
                        backgroundColor: active ? primaryCtaBg : inputBg,
                        borderColor: active ? primaryCtaBg : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sizePillText,
                        { color: active ? '#FFFFFF' : colors.textPrimary },
                      ]}
                    >
                      {col}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={t('addProductForm.addCustomColor')}
                onPress={() => {
                  setCustomInputValue('');
                  setCustomInputModal('color');
                }}
                style={[
                  styles.circlePlusBtn,
                  { backgroundColor: inputBg, borderColor: colors.border },
                ]}
              >
                <MaterialCommunityIcons name="plus" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Sizes Section */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary, textAlign, marginTop: 14 }]}>
            {t('addProductForm.sizesLabel')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              flexDirection: rowDirection,
              alignItems: 'center',
              gap: 8,
              paddingVertical: 2,
            }}
          >
            {availableSizes.map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <TouchableOpacity
                  key={sz}
                  onPress={() => toggleSize(sz)}
                  style={[
                    styles.sizePill,
                    {
                      backgroundColor: active ? primaryCtaBg : isDark ? inputBg : cardBg,
                      borderColor: active ? primaryCtaBg : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.sizePillText,
                      { color: active ? '#FFFFFF' : colors.textPrimary },
                    ]}
                  >
                    {sz}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={t('addProductForm.addCustomSize')}
              onPress={() => {
                setCustomInputValue('');
                setCustomInputModal('size');
              }}
              style={[
                styles.circlePlusBtn,
                { backgroundColor: inputBg, borderColor: colors.border },
              ]}
            >
              <MaterialCommunityIcons name="plus" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </ScrollView>

          {/* Divider */}
          <View style={[styles.sectionDivider, { backgroundColor: colors.border }]} />

          {/* Available Quantity Stepper */}
          <View style={[styles.qtyRow, { flexDirection: rowDirection }]}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
              {t('addProductForm.availableQty')}
            </Text>

            <View
              style={[
                styles.stepperPill,
                {
                  flexDirection: rowDirection,
                  backgroundColor: inputBg,
                  borderColor: colors.border,
                },
              ]}
            >
              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => adjustStock(1)}
                style={styles.stepperBtn}
              >
                <MaterialCommunityIcons name="plus" size={17} color={primaryInk} />
              </TouchableOpacity>

              <TextInput
                style={[styles.stepperInput, { color: colors.textPrimary }]}
                keyboardType="numeric"
                value={stock}
                onChangeText={setStock}
                textAlign="center"
              />

              <TouchableOpacity
                accessible={true}
                accessibilityRole="button"
                onPress={() => adjustStock(-1)}
                style={styles.stepperBtn}
              >
                <MaterialCommunityIcons name="minus" size={17} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Optional Advanced Variants Accordion */}
          <TouchableOpacity
            onPress={() => setShowAdvancedVariants((prev) => !prev)}
            style={[
              styles.advancedToggle,
              { flexDirection: rowDirection, borderTopColor: colors.border },
            ]}
          >
            <Text style={[styles.advancedToggleText, { color: primaryInk }]}>
              {t('addProductForm.advancedVariants')}
              {variants.length > 0 ? ` (${variants.length})` : ''}
            </Text>
            <MaterialCommunityIcons
              name={showAdvancedVariants ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={primaryInk}
            />
          </TouchableOpacity>

          {showAdvancedVariants && (
            <View style={{ marginTop: 10 }}>
              {variants.map((v, idx) => {
                const parts = [];
                if (v.size) parts.push(`${t('seller.sizePrefix')} ${v.size}`);
                if (v.color) parts.push(`${t('seller.colorPrefix')} ${v.color}`);
                if (v.sku) parts.push(`SKU: ${v.sku}`);
                return (
                  <View
                    key={idx}
                    style={[
                      styles.variantItem,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: inputBg,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.variantItemTitle, { color: colors.textPrimary, textAlign }]}>
                        {parts.join(' • ') || `${t('seller.optionDefault')} #${idx + 1}`}
                      </Text>
                      <Text style={[styles.variantItemSub, { color: colors.textSecondary, textAlign }]}>
                        {v.priceOverride ? `${v.priceOverride} ${currency}` : t('seller.sameBasePrice')} •{' '}
                        {t('seller.stockPieces', { count: v.stock })}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => handleRemoveVariant(idx)} style={{ padding: 6 }}>
                      <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                );
              })}

              <View style={[styles.twoColRow, { flexDirection: rowDirection, marginTop: 6 }]}>
                <TextInput
                  style={[styles.miniInput, { flex: 1, backgroundColor: inputBg, borderColor: colors.border, color: colors.textPrimary, textAlign }]}
                  placeholder={t('seller.variantSizePlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  value={newVariantSize}
                  onChangeText={setNewVariantSize}
                />
                <TextInput
                  style={[styles.miniInput, { flex: 1, backgroundColor: inputBg, borderColor: colors.border, color: colors.textPrimary, textAlign }]}
                  placeholder={t('seller.variantColorPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  value={newVariantColor}
                  onChangeText={setNewVariantColor}
                />
              </View>
              <View style={[styles.twoColRow, { flexDirection: rowDirection, marginTop: 8 }]}>
                <TextInput
                  style={[styles.miniInput, { flex: 1, backgroundColor: inputBg, borderColor: colors.border, color: colors.textPrimary, textAlign }]}
                  placeholder={t('seller.variantStock')}
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={newVariantStock}
                  onChangeText={setNewVariantStock}
                />
                <TextInput
                  style={[styles.miniInput, { flex: 1, backgroundColor: inputBg, borderColor: colors.border, color: colors.textPrimary, textAlign }]}
                  placeholder={t('seller.sameBasePrice')}
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={newVariantPrice}
                  onChangeText={setNewVariantPrice}
                />
              </View>
              <View style={[styles.twoColRow, { flexDirection: rowDirection, marginTop: 8, alignItems: 'center' }]}>
                <TextInput
                  style={[styles.miniInput, { flex: 1, backgroundColor: inputBg, borderColor: colors.border, color: colors.textPrimary, textAlign }]}
                  placeholder={t('seller.skuPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  value={newVariantSku}
                  onChangeText={setNewVariantSku}
                />
                <TouchableOpacity
                  onPress={handleAddVariant}
                  style={[styles.saveVariantBtn, { backgroundColor: primaryCtaBg }]}
                >
                  <Text style={styles.saveVariantBtnText}>{t('seller.saveVariant')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Floating Bottom Action Dock */}
      <View
        style={[
          styles.bottomDock,
          {
            flexDirection: rowDirection,
            backgroundColor: dockBg,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 12),
          },
          !isDark && shadows.elevated,
        ]}
      >
        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          onPress={handleSave}
          disabled={loading || anyUploading || loadingCategories}
          scaleTo={0.97}
          containerStyle={{ flex: 1 }}
          style={[
            styles.publishBtn,
            {
              flexDirection: rowDirection,
              backgroundColor:
                loading || anyUploading || loadingCategories ? colors.disabledBg : primaryCtaBg,
            },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <MaterialCommunityIcons name="check-decagram" size={20} color={accentColor} />
              <Text style={styles.publishBtnText}>
                {editingProduct
                  ? t('addProductForm.saveChangesBtn')
                  : t('addProductForm.publishBtn')}
              </Text>
            </>
          )}
        </AnimatedPressable>

        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={() => setPreviewVisible(true)}
          style={[styles.previewBtn, { backgroundColor: softPrimaryBg }]}
        >
          <Text style={[styles.previewBtnText, { color: primaryInk }]}>
            {t('addProductForm.previewBtn')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Category Picker Modal */}
      <Modal
        visible={categoryModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setCategoryModalVisible(false)}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.sheetContainer,
              { backgroundColor: dockBg, borderColor: colors.border },
            ]}
          >
            <View style={[styles.sheetHeader, { flexDirection: rowDirection }]}>
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                {t('seller.selectCategory')}
              </Text>
              <TouchableOpacity onPress={() => setCategoryModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {categories.map((cat) => {
                const isSelected = selectedCategoryKey === cat.key;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    onPress={() => {
                      setSelectedCategoryKey(cat.key);
                      setCategoryModalVisible(false);
                    }}
                    style={[
                      styles.catOptionRow,
                      {
                        flexDirection: rowDirection,
                        backgroundColor: isSelected ? softPrimaryBg : 'transparent',
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.catOptionLeft, { flexDirection: rowDirection }]}>
                      <MaterialCommunityIcons
                        name={getCategoryIconName(cat.key)}
                        size={20}
                        color={isSelected ? primaryInk : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.catOptionText,
                          {
                            color: isSelected ? primaryInk : colors.textPrimary,
                            fontWeight: isSelected ? '700' : '500',
                          },
                        ]}
                      >
                        {t(`categories.${cat.key}`, { defaultValue: cat.key })}
                      </Text>
                    </View>
                    {isSelected && (
                      <MaterialCommunityIcons name="check-circle" size={20} color={primaryInk} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Custom Color / Size Input Modal */}
      <Modal
        visible={customInputModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCustomInputModal(null)}
      >
        <View style={styles.centerModalBackdrop}>
          <View style={[styles.centerModalCard, { backgroundColor: dockBg, borderColor: colors.border }]}>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary, textAlign, marginBottom: 12 }]}>
              {customInputModal === 'color'
                ? t('addProductForm.addCustomColor')
                : t('addProductForm.addCustomSize')}
            </Text>
            <TextInput
              style={[
                styles.inputBox,
                {
                  backgroundColor: inputBg,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  textAlign,
                },
              ]}
              placeholder={
                customInputModal === 'color'
                  ? t('addProductForm.customColorPlaceholder')
                  : t('addProductForm.customSizePlaceholder')
              }
              placeholderTextColor={colors.textMuted}
              value={customInputValue}
              onChangeText={setCustomInputValue}
              autoFocus
            />
            <View style={[styles.twoColRow, { flexDirection: rowDirection, marginTop: 14 }]}>
              <TouchableOpacity
                onPress={handleConfirmCustomInput}
                style={[styles.modalActionBtn, { flex: 1, backgroundColor: primaryCtaBg }]}
              >
                <Text style={styles.publishBtnText}>{t('common.save')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setCustomInputModal(null)}
                style={[
                  styles.modalActionBtn,
                  { flex: 1, backgroundColor: inputBg, borderWidth: 1, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.previewBtnText, { color: colors.textPrimary }]}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Live Product Preview Modal */}
      <Modal
        visible={previewVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPreviewVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.sheetContainer, { backgroundColor: dockBg, borderColor: colors.border }]}>
            <View style={[styles.sheetHeader, { flexDirection: rowDirection }]}>
              <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>
                {t('addProductForm.previewTitle')}
              </Text>
              <TouchableOpacity onPress={() => setPreviewVisible(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.previewCard,
                { backgroundColor: cardBg, borderColor: colors.border },
              ]}
            >
              <View style={[styles.previewImgBox, { backgroundColor: subtleTileBg }]}>
                {previewMainImage ? (
                  <Image
                    source={{ uri: previewMainImage }}
                    style={[styles.photoImg, isDark && { opacity: 0.95 }]}
                    resizeMode="cover"
                  />
                ) : (
                  <MaterialCommunityIcons name="image-outline" size={44} color={colors.textMuted} />
                )}
                {discountPercent > 0 && (
                  <View style={[styles.previewDiscBadge, { backgroundColor: accentColor }]}>
                    <Text style={styles.mainBadgeText}>
                      {t('addProductForm.discountPercent', { percent: discountPercent })}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={[styles.previewCat, { color: primaryInk, textAlign }]}>
                {selectedCategoryLabel}
              </Text>
              <Text style={[styles.previewName, { color: colors.textPrimary, textAlign }]}>
                {name.trim() || t('seller.productName')}
              </Text>

              <View style={[styles.previewPriceRow, { flexDirection: rowDirection }]}>
                <Text style={[styles.previewPrice, { color: primaryInk }]}>
                  {previewPrice ? `${previewPrice} ${currency}` : `0 ${currency}`}
                </Text>
                {discountPercent > 0 && (
                  <Text style={[styles.previewOldPrice, { color: colors.textMuted }]}>
                    {basePrice} {currency}
                  </Text>
                )}
              </View>

              {selectedSizes.length > 0 && (
                <Text style={[styles.previewMeta, { color: colors.textSecondary, textAlign }]}>
                  {t('addProductForm.sizesLabel')}: {selectedSizes.join(' • ')}
                </Text>
              )}
              {selectedColors.length > 0 && (
                <Text style={[styles.previewMeta, { color: colors.textSecondary, textAlign }]}>
                  {t('addProductForm.colorsLabel')}: {selectedColors.join(' • ')}
                </Text>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  draftBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  draftBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  cardHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  imageCounterText: {
    fontSize: 13,
    fontWeight: '700',
  },
  addPhotoTile: {
    width: 96,
    height: 96,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPhotoLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  photoTile: {
    width: 96,
    height: 96,
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  mainBadge: {
    position: 'absolute',
    top: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  mainBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  uploadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(17,20,19,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadPctText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputBox: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  textAreaBox: {
    minHeight: 76,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
  },
  dropdownBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  twoColRow: {
    gap: 10,
  },
  discountInputWrap: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  discountInputInner: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    paddingVertical: 0,
  },
  discountPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  discountPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sectionDivider: {
    height: 1,
    marginVertical: 14,
    opacity: 0.7,
  },
  weightRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  weightInput: {
    width: 100,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  optionRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  colorOuterRing: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
  },
  circlePlusBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizePill: {
    minWidth: 44,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizePillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  qtyRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperPill: {
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  stepperBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    minWidth: 42,
    fontSize: 15,
    fontWeight: '800',
    paddingVertical: 0,
  },
  advancedToggle: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  advancedToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  variantItem: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  variantItemTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  variantItemSub: {
    fontSize: 11,
    marginTop: 2,
  },
  miniInput: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
  },
  saveVariantBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveVariantBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  bottomDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 10,
    alignItems: 'center',
  },
  publishBtn: {
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  publishBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  previewBtn: {
    height: 50,
    paddingHorizontal: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 28,
  },
  sheetHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  catOptionRow: {
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catOptionLeft: {
    alignItems: 'center',
    gap: 10,
  },
  catOptionText: {
    fontSize: 14,
  },
  centerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  centerModalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  modalActionBtn: {
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  previewImgBox: {
    width: '100%',
    height: 190,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    position: 'relative',
  },
  previewDiscBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  previewCat: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  previewName: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  previewPriceRow: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  previewPrice: {
    fontSize: 18,
    fontWeight: '900',
  },
  previewOldPrice: {
    fontSize: 14,
    textDecorationLine: 'line-through',
  },
  previewMeta: {
    fontSize: 12,
    marginTop: 2,
  },
});
