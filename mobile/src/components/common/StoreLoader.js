import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext';

const PRIMARY_FOREST = '#113932';
const PRIMARY_EMERALD = '#2E8B78';
const ACCENT_TERRACOTTA = '#D95D39';
const ACCENT_GOLD = '#E5B14B';

/**
 * Branded animated shopping-bag loader for mobile loading & waiting states.
 * Reinforces the store identity ("سوق مصر" / "Egypt Market") across every screen.
 */
export default function StoreLoader({
  label,
  size = 'md',
  fullScreen = false,
  style,
}) {
  const { t } = useTranslation();
  const { isDark, colors: themeColors } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  const [anim] = useState(() => ({
    bagFloat: new Animated.Value(0),
    ringPulse: new Animated.Value(0),
    dot1: new Animated.Value(0),
    dot2: new Animated.Value(0),
    dot3: new Animated.Value(0),
  }));

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) return undefined;

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim.bagFloat, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(anim.bagFloat, {
          toValue: 0,
          duration: 750,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const ringLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim.ringPulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(anim.ringPulse, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const makeDotLoop = (val, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 380,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.delay(Math.max(0, 360 - delay)),
        ])
      );

    const dotLoop1 = makeDotLoop(anim.dot1, 0);
    const dotLoop2 = makeDotLoop(anim.dot2, 160);
    const dotLoop3 = makeDotLoop(anim.dot3, 320);

    floatLoop.start();
    ringLoop.start();
    dotLoop1.start();
    dotLoop2.start();
    dotLoop3.start();

    return () => {
      floatLoop.stop();
      ringLoop.stop();
      dotLoop1.stop();
      dotLoop2.stop();
      dotLoop3.stop();
    };
  }, [reduceMotion, anim]);

  const isSmall = size === 'sm';
  const brandName = t('splash.brandName');
  const displayLabel = label || t('common.loading');

  const bagTranslateY = anim.bagFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, isSmall ? -5 : -8],
  });
  const bagRotate = anim.bagFloat.interpolate({
    inputRange: [0, 1],
    outputRange: ['-2deg', '2deg'],
  });
  const shadowScaleX = anim.bagFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.72],
  });
  const shadowOpacity = anim.bagFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0.22, 0.09],
  });
  const ringScale = anim.ringPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1.08],
  });
  const ringOpacity = anim.ringPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.22, 0.5],
  });

  const makeDotStyle = (val) => ({
    opacity: val.interpolate({
      inputRange: [0, 1],
      outputRange: [0.45, 1],
    }),
    transform: [
      {
        translateY: val.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -5],
        }),
      },
      {
        scale: val.interpolate({
          inputRange: [0, 1],
          outputRange: [0.85, 1.2],
        }),
      },
    ],
  });

  const scaleFactor = isSmall ? 0.72 : 1;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={displayLabel}
      style={[
        styles.container,
        fullScreen && { flex: 1, backgroundColor: themeColors.screenBg },
        style,
      ]}
    >
      {/* Bag Stage */}
      <View
        style={[
          styles.stage,
          {
            width: 92 * scaleFactor,
            height: 92 * scaleFactor,
          },
        ]}
      >
        {/* Pulsing Brand Halo */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              width: 88 * scaleFactor,
              height: 88 * scaleFactor,
              borderRadius: 44 * scaleFactor,
              backgroundColor: isDark
                ? 'rgba(52, 160, 138, 0.2)'
                : 'rgba(17, 57, 50, 0.1)',
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            },
          ]}
        />

        {/* Floating Branded Shopping Bag */}
        <Animated.View
          style={[
            styles.bagWrap,
            {
              transform: [
                { translateY: bagTranslateY },
                { rotate: bagRotate },
                { scale: scaleFactor },
              ],
            },
          ]}
        >
          {/* Back & Front Arched Handles */}
          <View style={styles.handleBack} />
          <View style={styles.handleFront} />

          {/* Main Shopping Bag Body */}
          <LinearGradient
            colors={['#1B564B', PRIMARY_FOREST]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.bagBody}
          >
            {/* Terracotta Collar */}
            <View style={styles.bagCollar} />

            {/* Handle Rivets */}
            <View style={styles.rivetRow}>
              <View style={styles.rivet} />
              <View style={styles.rivet} />
            </View>

            {/* Brand Name Plate */}
            <View style={styles.brandPlate}>
              <Text style={styles.brandPlateText} numberOfLines={1}>
                {brandName}
              </Text>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Ground Shadow */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shadow,
            {
              width: 48 * scaleFactor,
              opacity: shadowOpacity,
              transform: [{ scaleX: shadowScaleX }],
            },
          ]}
        />
      </View>

      {/* Staggered Brand Dots */}
      <View style={styles.dotsRow}>
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: isDark ? PRIMARY_EMERALD : PRIMARY_FOREST },
            makeDotStyle(anim.dot1),
          ]}
        />
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: ACCENT_TERRACOTTA },
            makeDotStyle(anim.dot2),
          ]}
        />
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: ACCENT_GOLD },
            makeDotStyle(anim.dot3),
          ]}
        />
      </View>

      {/* Brand Name & Loading Label */}
      {!isSmall && (
        <Text
          style={[
            styles.brandTitle,
            { color: isDark ? '#F4F2ED' : PRIMARY_FOREST },
          ]}
        >
          {brandName}
        </Text>
      )}
      <Text style={[styles.labelText, { color: themeColors.textSecondary }]}>
        {displayLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  halo: {
    position: 'absolute',
  },
  bagWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  handleBack: {
    position: 'absolute',
    top: -11,
    width: 22,
    height: 16,
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
    borderWidth: 3,
    borderBottomWidth: 0,
    borderColor: ACCENT_TERRACOTTA,
    opacity: 0.75,
  },
  handleFront: {
    width: 28,
    height: 15,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderWidth: 3,
    borderBottomWidth: 0,
    borderColor: '#F6F4EF',
    marginBottom: -3,
    zIndex: 3,
  },
  bagBody: {
    width: 58,
    height: 52,
    borderRadius: 10,
    borderBottomLeftRadius: 13,
    borderBottomRightRadius: 13,
    borderWidth: 1.5,
    borderColor: PRIMARY_FOREST,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bagCollar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 9,
    backgroundColor: ACCENT_TERRACOTTA,
  },
  rivetRow: {
    position: 'absolute',
    top: 4,
    width: 26,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rivet: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#F6F4EF',
  },
  brandPlate: {
    marginTop: 8,
    backgroundColor: '#F6F4EF',
    borderColor: ACCENT_TERRACOTTA,
    borderWidth: 1.2,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    maxWidth: 48,
  },
  brandPlateText: {
    color: PRIMARY_FOREST,
    fontSize: 8.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  shadow: {
    position: 'absolute',
    bottom: 4,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#181A18',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  brandTitle: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  labelText: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
});
