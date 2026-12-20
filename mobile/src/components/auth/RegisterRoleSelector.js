import React, { useEffect, useState } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AnimatedPressable from '../common/AnimatedPressable';
import { AUTH_PALETTE } from './authTheme';
import { useTheme } from '../../context/ThemeContext';
import { colors, createThemedStyles } from '../../theme/colors';
const ROLE_CONFIG = [
  {
    key: 'Buyer',
    icon: 'cart-outline',
    activeIcon: 'cart',
    titleKey: 'auth.roleBuyer',
    subKey: 'auth.roleSubBuyer',
  },
  {
    key: 'Seller',
    icon: 'storefront-outline',
    activeIcon: 'storefront',
    titleKey: 'auth.roleSeller',
    subKey: 'auth.roleSubSeller',
  },
];

function RoleOptionCard({
  role,
  isSelected,
  onSelect,
  isRTL,
  isCompact,
  reduceMotion,
  t,
}) {
  const [colorAnim] = useState(() => new Animated.Value(isSelected ? 1 : 0));
  const [popAnim] = useState(() => new Animated.Value(isSelected ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      colorAnim.setValue(isSelected ? 1 : 0);
      popAnim.setValue(isSelected ? 1 : 0);
      return;
    }

    Animated.parallel([
      Animated.timing(colorAnim, {
        toValue: isSelected ? 1 : 0,
        duration: 180,
        useNativeDriver: false,
      }),
      Animated.spring(popAnim, {
        toValue: isSelected ? 1 : 0,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isSelected, reduceMotion, colorAnim, popAnim]);

  const borderColor = colorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [AUTH_PALETTE.softNeutral, AUTH_PALETTE.crimson],
  });

  const backgroundColor = colorAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [AUTH_PALETTE.inputBg, AUTH_PALETTE.crimsonSoft],
  });

  const iconScale = popAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.07],
  });

  const checkScale = popAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });

  const title = t(role.titleKey);
  const subtitle = t(role.subKey);

  return (
    <View style={styles.cardSlot}>
      <AnimatedPressable
        onPress={() => onSelect(role.key)}
        scaleTo={reduceMotion ? 1 : 0.965}
        containerStyle={styles.cardPressableContainer}
        style={styles.cardPressable}
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected, checked: isSelected }}
        accessibilityLabel={`${title} - ${subtitle}`}
      >
        <Animated.View
          style={[
            styles.roleCard,
            isCompact && styles.roleCardCompact,
            {
              borderColor,
              backgroundColor,
            },
            isSelected && styles.roleCardSelectedShadow,
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.checkBadge,
              {
                opacity: popAnim,
                transform: [{ scale: checkScale }],
              },
            ]}
          >
            <Ionicons name="checkmark-circle" size={19} color={AUTH_PALETTE.crimson} />
          </Animated.View>

          <Animated.View
            style={[
              styles.iconWrap,
              isSelected ? styles.iconWrapSelected : styles.iconWrapIdle,
              { transform: [{ scale: iconScale }] },
            ]}
          >
            <Ionicons
              name={isSelected ? role.activeIcon : role.icon}
              size={22}
              color={isSelected ? AUTH_PALETTE.crimson : AUTH_PALETTE.textMuted}
            />
          </Animated.View>

          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[
              styles.roleTitle,
              isSelected && styles.roleTitleSelected,
              { writingDirection: isRTL ? 'rtl' : 'ltr' },
            ]}
          >
            {title}
          </Text>

          <Text
            style={[
              styles.roleSub,
              isSelected && styles.roleSubSelected,
              { writingDirection: isRTL ? 'rtl' : 'ltr' },
            ]}
          >
            {subtitle}
          </Text>
        </Animated.View>
      </AnimatedPressable>
    </View>
  );
}

/**
 * Equal-width Buyer / Seller role selector cards with smooth transitions
 * and zero horizontal clipping on small Android screens (360px+).
 */
export default function RegisterRoleSelector({
  selectedRole,
  onSelectRole,
  isRTL,
  isCompact = false,
  reduceMotion = false,
  t,
}) {
  useTheme();
  return (
    <View style={styles.sectionWrap}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.headerHairline} />
        <Text style={styles.sectionLabel}>{t('auth.selectRole')}</Text>
        <View style={styles.headerHairline} />
      </View>

      <View
        style={[styles.roleRow, { direction: isRTL ? 'rtl' : 'ltr' }]}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('auth.selectRole')}
      >
        {ROLE_CONFIG.map((role) => (
          <RoleOptionCard
            key={role.key}
            role={role}
            isSelected={selectedRole === role.key}
            onSelect={onSelectRole}
            isRTL={isRTL}
            isCompact={isCompact}
            reduceMotion={reduceMotion}
            t={t}
          />
        ))}
      </View>
    </View>
  );
}

const styles = createThemedStyles(() => ({
  sectionWrap: {
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  headerHairline: {
    flex: 1,
    height: 1,
    backgroundColor: AUTH_PALETTE.softNeutral,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: AUTH_PALETTE.textPrimary,
    letterSpacing: 0.1,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    width: '100%',
    gap: 10,
  },
  cardSlot: {
    flex: 1,
    minWidth: 0,
  },
  cardPressableContainer: {
    flex: 1,
    width: '100%',
  },
  cardPressable: {
    flex: 1,
    width: '100%',
  },
  roleCard: {
    flex: 1,
    width: '100%',
    minHeight: 118,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingVertical: 13,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'relative',
  },
  roleCardCompact: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    minHeight: 112,
  },
  roleCardSelectedShadow: {
    shadowColor: AUTH_PALETTE.crimson,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 2,
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    end: 8,
    backgroundColor: AUTH_PALETTE.cardBg,
    borderRadius: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  iconWrapIdle: {
    backgroundColor: AUTH_PALETTE.cardBg,
    borderColor: AUTH_PALETTE.softNeutral,
  },
  iconWrapSelected: {
    backgroundColor: AUTH_PALETTE.cardBg,
    borderColor: AUTH_PALETTE.crimsonBorder,
  },
  roleTitle: {
    width: '100%',
    fontSize: 13.5,
    fontWeight: '800',
    color: AUTH_PALETTE.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
    flexShrink: 1,
  },
  roleTitleSelected: {
    color: AUTH_PALETTE.crimson,
  },
  roleSub: {
    width: '100%',
    fontSize: 10.5,
    lineHeight: 15,
    color: AUTH_PALETTE.textMuted,
    textAlign: 'center',
    flexShrink: 1,
  },
  roleSubSelected: {
    color: AUTH_PALETTE.crimson,
    fontWeight: '600',
  },
}));
