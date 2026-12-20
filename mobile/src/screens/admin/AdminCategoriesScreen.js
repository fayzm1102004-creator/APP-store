import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Switch,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import tw from '../../theme/tw';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../../api/categoriesApi';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import AnimatedPressable from '../../components/common/AnimatedPressable';
import { useTheme } from '../../context/ThemeContext';
import StoreLoader from '../../components/common/StoreLoader';
import { themeHex } from '../../theme/colors';

export default function AdminCategoriesScreen({ navigation }) {
  useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const isRTL = i18n.language === 'ar';
  const floatingNavClearance = 64 + Math.max(insets.bottom, Platform.OS === 'android' ? 14 : 10) + 16;

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await getCategories(true);
      if (res && Array.isArray(res.data)) {
        setCategories(res.data);
      } else {
        setCategories([]);
      }
    } catch (err) {
      console.warn('Failed to load admin categories:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      fetchCategories();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchCategories]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchCategories();
  };

  const handleOpenAdd = () => {
    setEditingCategory(null);
    setNameAr('');
    setNameEn('');
    setDisplayOrder(String(categories.length + 1));
    setIsActive(true);
    setModalVisible(true);
  };

  const handleOpenEdit = (cat) => {
    setEditingCategory(cat);
    setNameAr(cat.nameAr || '');
    setNameEn(cat.nameEn || cat.name || '');
    setDisplayOrder(String(cat.displayOrder ?? 0));
    setIsActive(cat.isActive !== false);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!nameAr.trim() || !nameEn.trim()) {
      Alert.alert(t('common.error'), isRTL ? 'يرجى إدخال الاسمين بالعربية والإنجليزية' : 'Please enter both Arabic and English names');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim(),
        displayOrder: parseInt(displayOrder, 10) || 0,
        isActive: Boolean(isActive),
      };

      if (editingCategory) {
        await updateCategory(editingCategory.id, payload);
      } else {
        await createCategory(payload);
      }

      setModalVisible(false);
      fetchCategories();
    } catch (err) {
      console.warn('Failed to save category:', err);
      const msg = err?.response?.data?.message || err?.message || t('common.error');
      Alert.alert(t('common.error'), msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (cat) => {
    Alert.alert(
      t('categoriesAdmin.delete'),
      t('categoriesAdmin.deleteConfirm'),
      [
        { text: t('categoriesAdmin.cancel'), style: 'cancel' },
        {
          text: t('categoriesAdmin.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCategory(cat.id);
              fetchCategories();
            } catch (err) {
              console.warn('Failed to delete category:', err);
              const msg =
                err?.response?.data?.message ||
                t('categoriesAdmin.hasProductsError');
              Alert.alert(t('common.error'), msg);
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }) => {
    return (
      <View
        style={[
          [tw`rounded-2xl p-4 mb-3 mx-4 border`, { backgroundColor: colors.cardBg, borderColor: colors.border }],
          { borderColor: 'rgba(236, 233, 230, 0.95)' },
          shadows.cardElevated,
        ]}
      >
        <View style={tw`flex-row justify-between items-start mb-2`}>
          <View style={tw`flex-row items-center gap-2`}>
            <View style={tw`w-7 h-7 rounded-lg bg-red-50 items-center justify-center`}>
              <Text style={tw`text-red-700 font-mono font-bold text-xs`}>
                #{item.id}
              </Text>
            </View>
            <View>
              <Text style={[tw`font-extrabold text-sm`, { color: colors.textPrimary }]}>
                {item.nameAr || item.name}
              </Text>
              <Text style={[tw`text-xs`, { color: colors.textMuted }]}>
                {item.nameEn || item.name}
              </Text>
            </View>
          </View>

          <View style={tw`flex-row items-center gap-1.5`}>
            <View
              style={[
                tw`px-2 py-0.5 rounded-full`,
                item.isActive !== false ? { backgroundColor: colors.successSoft } : { backgroundColor: colors.softSurface },
              ]}
            >
              <Text
                style={[
                  tw`text-[10px] font-bold`,
                  item.isActive !== false ? { color: colors.success } : { color: colors.textMuted },
                ]}
              >
                {item.isActive !== false ? t('categoriesAdmin.active') : t('categoriesAdmin.inactive')}
              </Text>
            </View>
          </View>
        </View>

        <View style={[tw`flex-row justify-between items-center pt-2 mt-2 border-t`, { borderTopColor: colors.border }]}>
          <View style={tw`flex-row items-center gap-3`}>
            <View style={tw`flex-row items-center gap-1`}>
              <MaterialCommunityIcons name="sort-numeric-ascending" size={14} color={colors.textMuted} />
              <Text style={[tw`text-xs font-mono`, { color: colors.textSecondary }]}>
                {item.displayOrder ?? 0}
              </Text>
            </View>

            <View style={tw`flex-row items-center gap-1`}>
              <MaterialCommunityIcons name="package-variant" size={14} color={colors.textMuted} />
              <Text style={[tw`text-xs`, { color: colors.textSecondary }]}>
                {item.productsCount ?? 0} {t('categoriesAdmin.productsCount')}
              </Text>
            </View>
          </View>

          <View style={tw`flex-row items-center gap-2`}>
            <AnimatedPressable
              accessible={true}
              accessibilityRole="button"
              onPress={() => handleOpenEdit(item)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              scaleTo={0.88}
              style={[tw`p-2 rounded-lg border`, { backgroundColor: colors.softSurface, borderColor: colors.border }]}
            >
              <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.textDark} />
            </AnimatedPressable>

            <AnimatedPressable
              accessible={true}
              accessibilityRole="button"
              onPress={() => handleDelete(item)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              scaleTo={0.88}
              style={tw`p-2 rounded-lg bg-red-50 border border-red-100`}
            >
              <MaterialCommunityIcons name="trash-can-outline" size={16} color={colors.error} />
            </AnimatedPressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[tw`flex-1`, { backgroundColor: colors.screenBg }]}>
      {/* Header */}
      <View style={[tw`px-5 pt-12 pb-4 border-b flex-row items-center justify-between`, { backgroundColor: colors.cardBg, borderBottomColor: colors.border }]}>
        <View style={tw`flex-row items-center gap-2`}>
          <View style={tw`w-9 h-9 rounded-xl bg-red-50 items-center justify-center`}>
            <MaterialCommunityIcons name="shape" size={20} color={themeHex('#DC2626')} />
          </View>
          <View>
            <Text style={[tw`font-black text-lg`, { color: colors.textPrimary }]}>
              {t('categoriesAdmin.title')}
            </Text>
            <Text style={[tw`text-xs`, { color: colors.textMuted }]}>
              {categories.length} {t('categoriesAdmin.title')}
            </Text>
          </View>
        </View>

        <AnimatedPressable
          accessible={true}
          accessibilityRole="button"
          onPress={handleOpenAdd}
          scaleTo={0.94}
          style={[
            tw`bg-red-600 px-4 py-2.5 rounded-xl flex-row items-center gap-1.5`,
            {
              borderBottomWidth: 3,
              borderBottomColor: '#0C2924',
              borderTopWidth: 1,
              borderTopColor: 'rgba(255, 255, 255, 0.28)',
              ...shadows.tactilePrimary,
            },
          ]}
        >
          <MaterialCommunityIcons name="plus" size={16} color="#FFF" />
          <Text style={tw`text-white font-bold text-xs`}>
            {t('categoriesAdmin.addCategory')}
          </Text>
        </AnimatedPressable>
      </View>

      {/* Content */}
      {loading ? (
        <View style={tw`flex-1 items-center justify-center`}>
          <StoreLoader />
        </View>
      ) : categories.length === 0 ? (
        <View style={tw`flex-1 items-center justify-center px-6`}>
          <MaterialCommunityIcons name="shape-outline" size={48} color={colors.textMuted} />
          <Text style={[tw`text-sm mt-3`, { color: colors.textMuted }]}>
            {t('categoriesAdmin.title')}
          </Text>
        </View>
      ) : (
        <FlatList
          data={categories}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[tw`py-4`, { paddingBottom: floatingNavClearance }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={themeHex('#DC2626')}
            />
          }
        />
      )}

      {/* Add / Edit Category Modal with KeyboardAvoidingView */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={tw`flex-1 bg-black/60 justify-center p-4`}
        >
          <View style={[tw`rounded-3xl p-6 shadow-xl`, { backgroundColor: colors.cardBg }]}>
            <View style={[tw`flex-row items-center justify-between pb-3 border-b mb-4`, { borderBottomColor: colors.border }]}>
              <Text style={[tw`font-black text-base`, { color: colors.textPrimary }]}>
                {editingCategory ? t('categoriesAdmin.editCategory') : t('categoriesAdmin.addCategory')}
              </Text>
              <TouchableOpacity accessible={true} accessibilityRole="button" onPress={() => setModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={tw`mb-3`}>
                <Text style={[tw`font-bold text-xs mb-1.5`, { color: colors.textSecondary }]}>
                  {t('categoriesAdmin.nameAr')} *
                </Text>
                <TextInput
                  value={nameAr}
                  onChangeText={setNameAr}
                  placeholder="مثال: إلكترونيات"
                  placeholderTextColor={themeHex('#94A3B8')}
                  style={[tw`border rounded-xl px-3 py-2.5 text-xs`, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                />
              </View>

              <View style={tw`mb-3`}>
                <Text style={[tw`font-bold text-xs mb-1.5`, { color: colors.textSecondary }]}>
                  {t('categoriesAdmin.nameEn')} *
                </Text>
                <TextInput
                  value={nameEn}
                  onChangeText={setNameEn}
                  placeholder="e.g. Electronics"
                  placeholderTextColor={themeHex('#94A3B8')}
                  style={[tw`border rounded-xl px-3 py-2.5 text-xs`, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                />
              </View>

              <View style={tw`mb-3`}>
                <Text style={[tw`font-bold text-xs mb-1.5`, { color: colors.textSecondary }]}>
                  {t('categoriesAdmin.displayOrder')}
                </Text>
                <TextInput
                  value={displayOrder}
                  onChangeText={setDisplayOrder}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={themeHex('#94A3B8')}
                  style={[tw`border rounded-xl px-3 py-2.5 text-xs font-mono`, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                />
              </View>

              <View style={tw`flex-row items-center justify-between py-2 mb-4`}>
                <Text style={[tw`font-bold text-xs`, { color: colors.textPrimary }]}>
                  {t('categoriesAdmin.active')}
                </Text>
                <Switch
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ false: '#E2E8F0', true: '#DC2626' }}
                  thumbColor="#FFF"
                />
              </View>

              <View style={[tw`flex-row justify-end gap-2 pt-3 border-t`, { borderTopColor: colors.border }]}>
                <TouchableOpacity accessible={true} accessibilityRole="button"
                  onPress={() => setModalVisible(false)}
                  style={[tw`px-4 py-2.5 rounded-xl`, { backgroundColor: colors.softSurface }]}
                >
                  <Text style={[tw`font-bold text-xs`, { color: colors.textSecondary }]}>
                    {t('categoriesAdmin.cancel')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity accessible={true} accessibilityRole="button"
                  onPress={handleSave}
                  disabled={submitting}
                  style={tw`px-5 py-2.5 rounded-xl bg-red-600 flex-row items-center gap-1 shadow-sm`}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={tw`text-white font-bold text-xs`}>
                      {t('categoriesAdmin.save')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
