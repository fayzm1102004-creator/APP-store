import React, { useContext, useEffect } from 'react';
import { View, Text, Image, ActivityIndicator, Alert } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import VerifyScreen from '../screens/auth/VerifyScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';

import BuyerTabs from './BuyerTabs';
import SellerTabs from './SellerTabs';
import AdminTabs from './AdminTabs';
import AddEditProductScreen from '../screens/seller/AddEditProductScreen';
import SellerWalletScreen from '../screens/seller/SellerWalletScreen';
import SellerCouponsScreen from '../screens/seller/SellerCouponsScreen';
import StoreSettingsScreen from '../screens/seller/StoreSettingsScreen';
import ProductDetailsScreen from '../screens/buyer/ProductDetailsScreen';
import SellerStoreScreen from '../screens/buyer/SellerStoreScreen';
import CheckoutScreen from '../screens/buyer/CheckoutScreen';
import MobileSearchScreen from '../screens/buyer/MobileSearchScreen';
import MobileLocationPicker from '../components/MobileLocationPicker';
import WishlistScreen from '../screens/buyer/WishlistScreen';
import NotificationsScreen from '../screens/common/NotificationsScreen';
import HelpCenterScreen from '../screens/common/HelpCenterScreen';
import OrderTrackingScreen from '../screens/buyer/OrderTrackingScreen';

import { colors } from '../theme/colors';
import { isRoleAuthorizedForScreen } from '../utils/deepLinkValidator';

const Stack = createNativeStackNavigator();

export default function AppNavigator({
  userRole: propUserRole,
  pendingNavigation,
  onPendingNavigationConsumed,
} = {}) {
  const authContext = useContext(AuthContext);
  const { isDark, colors: themeColors } = useTheme();
  const userRole = propUserRole !== undefined ? propUserRole : authContext?.userRole;
  const isLoading = authContext?.isLoading;
  const { t } = useTranslation();
  const navigationRef = useNavigationContainerRef();

  // Consume and execute validated pending navigation after unlock
  useEffect(() => {
    if (pendingNavigation && navigationRef.isReady()) {
      const { screen, params } = pendingNavigation;
      const isAllowed = isRoleAuthorizedForScreen(screen, userRole);

      if (isAllowed) {
        try {
          navigationRef.navigate(screen, params);
        } catch (err) {
          console.warn('[AppNavigator] Failed to navigate to pending route:', err?.message);
        }
      } else {
        console.warn(`[AppNavigator] Blocked unauthorized navigation attempt to '${screen}' for role '${userRole}'`);
        try {
          Alert.alert(
            t('common.accessDenied', 'عذراً'),
            t('common.unauthorizedRoleScreen', 'لا تملك الصلاحية الكافية للوصول إلى هذه الشاشة.')
          );
        } catch {
          // Graceful fallback for non-GUI environments / headless test runners
        }
      }

      if (onPendingNavigationConsumed) {
        onPendingNavigationConsumed();
      }
    }
  }, [pendingNavigation, userRole, navigationRef, onPendingNavigationConsumed]);

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: '#123830',
        }}
      >
        <Image
          source={require('../../assets/splash-icon.png')}
          style={{ width: 140, height: 140 }}
          resizeMode="contain"
          accessibilityLabel="Egy-Shop"
        />
        <Text
          style={{
            marginTop: 8,
            fontSize: 22,
            fontWeight: '900',
            color: '#F3F1ED',
            letterSpacing: -0.4,
          }}
        >
          Egy<Text style={{ color: '#D95A38' }}>-</Text>Shop
        </Text>
        <ActivityIndicator
          size="small"
          color="#F3F1ED"
          style={{ marginTop: 24 }}
        />
      </View>
    );
  }

  const baseNavTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseNavTheme,
    dark: isDark,
    colors: {
      ...baseNavTheme.colors,
      primary: themeColors.primary,
      background: themeColors.screenBg,
      card: themeColors.cardBg,
      text: themeColors.textPrimary,
      border: themeColors.border,
      notification: themeColors.discount,
    },
  };

  const linking = {
    prefixes: ['marketplace://', 'marketplacemobile://', 'https://marketplace.com'],
    config: {
      screens: {
        BuyerRoot: {
          screens: {
            Catalog: 'catalog',
            Categories: 'categories',
            Cart: 'cart',
            MyOrders: 'orders',
            Profile: 'profile',
          },
        },
        ProductDetails: 'product/:productId',
        ProductDetailsAlt: 'product/:id',
        SellerStore: 'store/:sellerId',
        Checkout: 'checkout',
        Login: 'login',
      },
    },
  };

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme} linking={linking}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          headerStyle: {
            backgroundColor: colors.primary,
          },
          headerTintColor: colors.white,
          headerTitleStyle: {
            fontWeight: '800',
            fontSize: 18,
          },
          contentStyle: {
            backgroundColor: colors.screenBg,
          },
        }}
      >
        {userRole == null ? (
          // Guest User -> Can browse Catalog, Categories, Cart, Search, ProductDetails (GAP-BUY-02 & GAP-COM-02)
          <Stack.Group>
            <Stack.Screen name="BuyerRoot" component={BuyerTabs} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
            <Stack.Screen name="Verify" component={VerifyScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
            <Stack.Screen
              name="Search"
              component={MobileSearchScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ProductDetails"
              component={ProductDetailsScreen}
              options={{
                headerShown: false,
                title: t('buyer.productDetails'),
              }}
            />
            <Stack.Screen
              name="SellerStore"
              component={SellerStoreScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Wishlist"
              component={WishlistScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Checkout"
              component={CheckoutScreen}
              options={{
                headerShown: false,
                title: t('buyer.checkout'),
              }}
            />
            <Stack.Screen
              name="LocationPicker"
              component={MobileLocationPicker}
              options={{
                presentation: 'modal',
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="HelpCenter"
              component={HelpCenterScreen}
              options={{ headerShown: false }}
            />
          </Stack.Group>
        ) : userRole === 'Admin' ? (
          // Role = Admin
          <Stack.Group>
            <Stack.Screen name="AdminRoot" component={AdminTabs} />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="HelpCenter"
              component={HelpCenterScreen}
              options={{ headerShown: false }}
            />
          </Stack.Group>
        ) : userRole === 'Seller' ? (
          // Role = Seller
          <Stack.Group>
            <Stack.Screen name="SellerRoot" component={SellerTabs} />
            <Stack.Screen
              name="AddEditProduct"
              component={AddEditProductScreen}
              options={{ presentation: 'modal', headerShown: false, title: '' }}
            />
            <Stack.Screen
              name="SellerWallet"
              component={SellerWalletScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SellerCoupons"
              component={SellerCouponsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="StoreSettings"
              component={StoreSettingsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="HelpCenter"
              component={HelpCenterScreen}
              options={{ headerShown: false }}
            />
          </Stack.Group>
        ) : (
          // Default to Buyer
          <Stack.Group>
            <Stack.Screen name="BuyerRoot" component={BuyerTabs} />
            <Stack.Screen
              name="Wishlist"
              component={WishlistScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Search"
              component={MobileSearchScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="ProductDetails"
              component={ProductDetailsScreen}
              options={{
                headerShown: false,
                title: t('buyer.productDetails'),
              }}
            />
            <Stack.Screen
              name="SellerStore"
              component={SellerStoreScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="Checkout"
              component={CheckoutScreen}
              options={{
                headerShown: false,
                title: t('buyer.checkout'),
              }}
            />
            <Stack.Screen
              name="LocationPicker"
              component={MobileLocationPicker}
              options={{
                presentation: 'modal',
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="HelpCenter"
              component={HelpCenterScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="OrderTracking"
              component={OrderTrackingScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="OrderDetails"
              component={OrderTrackingScreen}
              options={{ headerShown: false }}
            />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
