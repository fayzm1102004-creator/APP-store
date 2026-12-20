import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';

const PRIMARY_FOREST = '#113932';
const PRIMARY_EMERALD = '#2E8B78';
const ACCENT_TERRACOTTA = '#D95D39';
const ACCENT_GOLD = '#E5B14B';

/**
 * Full-screen mobile entrance splash screen with an animated rolling shopping cart.
 * Matches the web entrance experience using 100% native-driver React Native animations.
 * Never mounts or reveals protected navigation routes until dismissed and auth startup completes.
 */
export default function SplashScreen({ onComplete, isAppReady = true }) {
  const { t } = useTranslation();
  const { isDark, colors: themeColors } = useTheme();
  const insets = useSafeAreaInsets();

  const [minDelayDone, setMinDelayDone] = useState(false);
  const [skipRequested, setSkipRequested] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const exitingRef = useRef(false);
  const completedRef = useRef(false);

  // Core animation values (created once via lazy useState to satisfy react-hooks/refs)
  const [anim] = useState(() => ({
    screenOpacity: new Animated.Value(1),
    screenScale: new Animated.Value(1),
    cartEnterX: new Animated.Value(-85),
    cartEnterOpacity: new Animated.Value(0),
    cartEnterScale: new Animated.Value(0.86),
    chassisBounce: new Animated.Value(0),
    wheelSpin: new Animated.Value(0),
    speedLine1: new Animated.Value(0),
    speedLine2: new Animated.Value(0),
    speedLine3: new Animated.Value(0),
    parcel1: new Animated.Value(0),
    parcel2: new Animated.Value(0),
    parcel3: new Animated.Value(0),
    sparkle1: new Animated.Value(0),
    sparkle2: new Animated.Value(0),
    textReveal: new Animated.Value(0),
    progressFill: new Animated.Value(0),
  }));

  const {
    screenOpacity,
    screenScale,
    cartEnterX,
    cartEnterOpacity,
    cartEnterScale,
    chassisBounce,
    wheelSpin,
    speedLine1,
    speedLine2,
    speedLine3,
    parcel1,
    parcel2,
    parcel3,
    sparkle1,
    sparkle2,
    textReveal,
    progressFill,
  } = anim;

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
    if (reduceMotion) {
      cartEnterX.setValue(0);
      cartEnterOpacity.setValue(1);
      cartEnterScale.setValue(1);
      parcel1.setValue(1);
      parcel2.setValue(1);
      parcel3.setValue(1);
      textReveal.setValue(1);
      progressFill.setValue(1);

      const timer = setTimeout(() => setMinDelayDone(true), 280);
      return () => clearTimeout(timer);
    }

    // 1. Cart rolls in smoothly with spring brake
    const cartEntranceAnim = Animated.parallel([
      Animated.timing(cartEnterOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(cartEnterX, {
        toValue: 0,
        tension: 48,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.spring(cartEnterScale, {
        toValue: 1,
        tension: 52,
        friction: 7,
        useNativeDriver: true,
      }),
    ]);

    // 2. Continuous subtle chassis bounce
    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(chassisBounce, {
          toValue: 1,
          duration: 320,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(chassisBounce, {
          toValue: 0,
          duration: 320,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    // 3. Continuous wheel spin
    const wheelLoop = Animated.loop(
      Animated.timing(wheelSpin, {
        toValue: 1,
        duration: 550,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    // 4. Staggered speed lines
    const makeSpeedLoop = (val, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 780,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const speedLoop1 = makeSpeedLoop(speedLine1, 0);
    const speedLoop2 = makeSpeedLoop(speedLine2, 220);
    const speedLoop3 = makeSpeedLoop(speedLine3, 440);

    // 5. Staggered parcels dropping into basket
    const parcelsAnim = Animated.stagger(150, [
      Animated.sequence([
        Animated.delay(240),
        Animated.spring(parcel1, {
          toValue: 1,
          tension: 65,
          friction: 6,
          useNativeDriver: true,
        }),
      ]),
      Animated.spring(parcel2, {
        toValue: 1,
        tension: 65,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.spring(parcel3, {
        toValue: 1,
        tension: 65,
        friction: 6,
        useNativeDriver: true,
      }),
    ]);

    // 6. Sparkle pulses
    const makeSparkleLoop = (val, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 620,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 620,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
    const sparkleLoop1 = makeSparkleLoop(sparkle1, 80);
    const sparkleLoop2 = makeSparkleLoop(sparkle2, 520);

    // 7. Brand text fade-up & sleek progress bar
    const brandTextAnim = Animated.sequence([
      Animated.delay(220),
      Animated.timing(textReveal, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const barAnim = Animated.timing(progressFill, {
      toValue: 1,
      duration: 1480,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    });

    cartEntranceAnim.start();
    bounceLoop.start();
    wheelLoop.start();
    speedLoop1.start();
    speedLoop2.start();
    speedLoop3.start();
    parcelsAnim.start();
    sparkleLoop1.start();
    sparkleLoop2.start();
    brandTextAnim.start();
    barAnim.start();

    const holdTimer = setTimeout(() => {
      setMinDelayDone(true);
    }, 1550);

    return () => {
      clearTimeout(holdTimer);
      bounceLoop.stop();
      wheelLoop.stop();
      speedLoop1.stop();
      speedLoop2.stop();
      speedLoop3.stop();
      sparkleLoop1.stop();
      sparkleLoop2.stop();
    };
  }, [
    reduceMotion,
    cartEnterX,
    cartEnterOpacity,
    cartEnterScale,
    chassisBounce,
    wheelSpin,
    speedLine1,
    speedLine2,
    speedLine3,
    parcel1,
    parcel2,
    parcel3,
    sparkle1,
    sparkle2,
    textReveal,
    progressFill,
  ]);

  const runExitAnimation = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;

    const duration = reduceMotion ? 120 : 420;
    Animated.parallel([
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(screenScale, {
        toValue: 1.04,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onComplete?.();
      }
    });
  }, [reduceMotion, screenOpacity, screenScale, onComplete]);

  useEffect(() => {
    if (isAppReady && (minDelayDone || skipRequested)) {
      runExitAnimation();
    }
  }, [isAppReady, minDelayDone, skipRequested, runExitAnimation]);

  // Interpolations
  const wheelRotate = wheelSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const chassisTranslateY = chassisBounce.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -3.5],
  });

  const chassisRotate = chassisBounce.interpolate({
    inputRange: [0, 1],
    outputRange: ['-1deg', '1deg'],
  });

  const makeSpeedStyle = (val) => ({
    opacity: val.interpolate({
      inputRange: [0, 0.35, 1],
      outputRange: [0, 0.95, 0],
    }),
    transform: [
      {
        translateX: val.interpolate({
          inputRange: [0, 1],
          outputRange: [-18, 28],
        }),
      },
    ],
  });

  const makeParcelStyle = (val) => ({
    opacity: val.interpolate({
      inputRange: [0, 0.4, 1],
      outputRange: [0, 1, 1],
    }),
    transform: [
      {
        translateY: val.interpolate({
          inputRange: [0, 1],
          outputRange: [-30, 0],
        }),
      },
      {
        scale: val.interpolate({
          inputRange: [0, 1],
          outputRange: [0.55, 1],
        }),
      },
    ],
  });

  const makeSparkleStyle = (val) => ({
    opacity: val.interpolate({
      inputRange: [0, 1],
      outputRange: [0.25, 1],
    }),
    transform: [
      {
        scale: val.interpolate({
          inputRange: [0, 1],
          outputRange: [0.75, 1.2],
        }),
      },
    ],
  });

  const textTranslateY = textReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });

  const bgColor = isDark ? themeColors.screenBg : '#F6F4EF';
  const titleColor = isDark ? '#F6F4EF' : PRIMARY_FOREST;
  const subtitleColor = isDark ? '#A3ABA7' : '#525855';
  const cartFrameColor = isDark ? PRIMARY_EMERALD : PRIMARY_FOREST;

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('splash.loadingLabel')}
      style={[
        styles.container,
        {
          backgroundColor: bgColor,
          opacity: screenOpacity,
          transform: [{ scale: screenScale }],
        },
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Subtle Ambient Brand Glow */}
      <View
        pointerEvents="none"
        style={[
          styles.glowTop,
          {
            backgroundColor: isDark
              ? 'rgba(46, 139, 120, 0.14)'
              : 'rgba(17, 57, 50, 0.08)',
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.glowBottom,
          {
            backgroundColor: isDark
              ? 'rgba(227, 111, 75, 0.12)'
              : 'rgba(217, 93, 57, 0.09)',
          },
        ]}
      />

      {/* Centered Animated Shopping Cart Showcase */}
      <View style={styles.centerContent}>
        <Animated.View
          style={[
            styles.cartStage,
            {
              opacity: cartEnterOpacity,
              transform: [{ translateX: cartEnterX }, { scale: cartEnterScale }],
            },
          ]}
        >
          {/* Ambient Sparkles */}
          <Animated.View style={[styles.sparkleTopRight, makeSparkleStyle(sparkle1)]}>
            <Ionicons name="sparkles" size={18} color={ACCENT_TERRACOTTA} />
          </Animated.View>
          <Animated.View style={[styles.sparkleTopLeft, makeSparkleStyle(sparkle2)]}>
            <Ionicons name="sparkles" size={14} color={PRIMARY_EMERALD} />
          </Animated.View>

          {/* Speed Motion Streaks */}
          <View style={styles.speedLinesColumn} pointerEvents="none">
            <Animated.View
              style={[
                styles.speedLine,
                { width: 24, backgroundColor: ACCENT_TERRACOTTA },
                makeSpeedStyle(speedLine1),
              ]}
            />
            <Animated.View
              style={[
                styles.speedLine,
                { width: 34, backgroundColor: cartFrameColor, marginTop: 10 },
                makeSpeedStyle(speedLine2),
              ]}
            />
            <Animated.View
              style={[
                styles.speedLine,
                { width: 20, backgroundColor: ACCENT_TERRACOTTA, marginTop: 10 },
                makeSpeedStyle(speedLine3),
              ]}
            />
          </View>

          {/* Cart Chassis (Handle + Dropping Parcels + Basket + Wheels) */}
          <Animated.View
            style={[
              styles.cartChassis,
              {
                transform: [
                  { translateY: chassisTranslateY },
                  { rotate: chassisRotate },
                ],
              },
            ]}
          >
            {/* Dropping Parcels inside Basket */}
            <View style={styles.parcelsRow}>
              <Animated.View style={[styles.parcelGreen, makeParcelStyle(parcel1)]}>
                <View style={styles.parcelRibbonV} />
                <View style={styles.parcelRibbonH} />
              </Animated.View>

              <Animated.View style={[styles.parcelTerracotta, makeParcelStyle(parcel2)]}>
                <View style={styles.bagHandle} />
                <Ionicons name="pricetag" size={12} color="#F6F4EF" />
              </Animated.View>

              <Animated.View style={[styles.parcelGold, makeParcelStyle(parcel3)]}>
                <View style={styles.parcelDot} />
              </Animated.View>
            </View>

            {/* Handle + Basket Body Row */}
            <View style={styles.basketRow}>
              {/* Cart Push Handle */}
              <View style={styles.handleGroup}>
                <View style={[styles.handleGrip, { borderColor: cartFrameColor }]} />
                <View style={[styles.handleStem, { backgroundColor: cartFrameColor }]} />
              </View>

              {/* Basket Frame */}
              <View
                style={[
                  styles.basketBody,
                  {
                    borderColor: cartFrameColor,
                    backgroundColor: isDark
                      ? 'rgba(46, 139, 120, 0.12)'
                      : 'rgba(17, 57, 50, 0.07)',
                  },
                ]}
              >
                {/* Inner Terracotta Trim */}
                <View style={styles.basketInnerTrim} />

                {/* Subtle Grid Bars */}
                <View style={styles.gridVertical1} />
                <View style={styles.gridVertical2} />
                <View style={styles.gridHorizontal} />

                {/* Brand Plate */}
                <LinearGradient
                  colors={['#1B564B', PRIMARY_FOREST]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.brandPlate}
                >
                  <Text style={styles.brandPlateText} numberOfLines={1}>
                    {t('splash.brandName')}
                  </Text>
                </LinearGradient>
              </View>
            </View>

            {/* Lower Undercarriage Rail */}
            <View style={[styles.chassisRail, { backgroundColor: cartFrameColor }]} />

            {/* Spinning Spoked Wheels */}
            <View style={styles.wheelsRow}>
              {[0, 1].map((idx) => (
                <Animated.View
                  key={idx}
                  style={[
                    styles.wheelOuter,
                    { transform: [{ rotate: wheelRotate }] },
                  ]}
                >
                  <View style={styles.wheelSpokeV} />
                  <View style={styles.wheelSpokeH} />
                  <View style={styles.wheelHub} />
                </Animated.View>
              ))}
            </View>
          </Animated.View>

          {/* Glowing Track & Ground Shadow */}
          <LinearGradient
            colors={['rgba(217,93,57,0)', ACCENT_TERRACOTTA, PRIMARY_FOREST, 'rgba(17,57,50,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.trackLine}
          />
          <View style={styles.groundShadow} />
        </Animated.View>

        {/* Brand Identity Title & Tagline */}
        <Animated.View
          style={[
            styles.textBlock,
            {
              opacity: textReveal,
              transform: [{ translateY: textTranslateY }],
            },
          ]}
        >
          <Text style={[styles.brandTitle, { color: titleColor }]}>
            {t('splash.brandName')}
          </Text>
          <Text style={[styles.tagline, { color: subtitleColor }]}>
            {t('splash.tagline')}
          </Text>
        </Animated.View>

        {/* Sleek Animated Entrance Bar */}
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: isDark ? '#252C29' : '#DCE7E3' },
          ]}
        >
          <Animated.View
            style={[
              styles.progressFillWrap,
              { transform: [{ scaleX: progressFill }] },
            ]}
          >
            <LinearGradient
              colors={[PRIMARY_FOREST, PRIMARY_EMERALD, ACCENT_TERRACOTTA]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.progressGradient}
            />
          </Animated.View>
        </View>
      </View>

      {/* Subtle Skip Button */}
      <TouchableOpacity
        onPress={() => setSkipRequested(true)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('splash.skip')}
        style={[styles.skipButton, { bottom: Math.max(insets.bottom, 16) + 12 }]}
      >
        <Text style={[styles.skipText, { color: subtitleColor }]}>
          {t('splash.skip')}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  glowTop: {
    position: 'absolute',
    top: -120,
    width: 340,
    height: 340,
    borderRadius: 170,
  },
  glowBottom: {
    position: 'absolute',
    bottom: -120,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    width: '100%',
  },
  cartStage: {
    width: 240,
    height: 176,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  sparkleTopRight: {
    position: 'absolute',
    top: 12,
    end: 18,
  },
  sparkleTopLeft: {
    position: 'absolute',
    top: 4,
    start: 42,
  },
  speedLinesColumn: {
    position: 'absolute',
    start: 6,
    top: 66,
    alignItems: 'flex-start',
  },
  speedLine: {
    height: 3.5,
    borderRadius: 2,
  },
  cartChassis: {
    alignItems: 'center',
    marginBottom: 8,
  },
  parcelsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginBottom: -8,
    marginStart: 20,
    zIndex: 1,
    gap: 5,
  },
  parcelGreen: {
    width: 28,
    height: 26,
    borderRadius: 5,
    backgroundColor: PRIMARY_FOREST,
    borderWidth: 1.5,
    borderColor: '#F6F4EF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  parcelRibbonV: {
    position: 'absolute',
    width: 3,
    height: '100%',
    backgroundColor: ACCENT_TERRACOTTA,
  },
  parcelRibbonH: {
    position: 'absolute',
    height: 3,
    width: '100%',
    backgroundColor: ACCENT_TERRACOTTA,
  },
  parcelTerracotta: {
    width: 28,
    height: 34,
    borderRadius: 5,
    backgroundColor: ACCENT_TERRACOTTA,
    borderWidth: 1.5,
    borderColor: '#F6F4EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bagHandle: {
    position: 'absolute',
    top: -6,
    width: 12,
    height: 7,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: PRIMARY_FOREST,
  },
  parcelGold: {
    width: 22,
    height: 22,
    borderRadius: 5,
    backgroundColor: ACCENT_GOLD,
    borderWidth: 1.5,
    borderColor: '#F6F4EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  parcelDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: PRIMARY_FOREST,
  },
  basketRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  handleGroup: {
    alignItems: 'flex-end',
    marginTop: -10,
    marginEnd: -3,
  },
  handleGrip: {
    width: 20,
    height: 9,
    borderRadius: 5,
    backgroundColor: ACCENT_TERRACOTTA,
    borderWidth: 1.5,
    marginEnd: 4,
  },
  handleStem: {
    width: 5,
    height: 22,
    borderRadius: 3,
    transform: [{ rotate: '-22deg' }],
    marginTop: -2,
    marginEnd: 2,
  },
  basketBody: {
    width: 124,
    height: 58,
    borderRadius: 12,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  basketInnerTrim: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: ACCENT_TERRACOTTA,
    margin: 2,
    opacity: 0.75,
  },
  gridVertical1: {
    position: 'absolute',
    start: '33%',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: 'rgba(17, 57, 50, 0.18)',
  },
  gridVertical2: {
    position: 'absolute',
    start: '66%',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: 'rgba(17, 57, 50, 0.18)',
  },
  gridHorizontal: {
    position: 'absolute',
    start: 0,
    end: 0,
    top: '50%',
    height: 1.5,
    backgroundColor: 'rgba(17, 57, 50, 0.18)',
  },
  brandPlate: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: ACCENT_TERRACOTTA,
    zIndex: 3,
  },
  brandPlateText: {
    color: '#F6F4EF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  chassisRail: {
    width: 108,
    height: 4.5,
    borderRadius: 3,
    marginTop: 5,
    marginStart: 18,
  },
  wheelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 96,
    marginTop: 4,
    marginStart: 18,
  },
  wheelOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#181A18',
    borderWidth: 2.5,
    borderColor: ACCENT_TERRACOTTA,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelSpokeV: {
    position: 'absolute',
    width: 1.5,
    height: 16,
    backgroundColor: '#F6F4EF',
  },
  wheelSpokeH: {
    position: 'absolute',
    height: 1.5,
    width: 16,
    backgroundColor: '#F6F4EF',
  },
  wheelHub: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: PRIMARY_FOREST,
  },
  trackLine: {
    width: 216,
    height: 4,
    borderRadius: 2,
  },
  groundShadow: {
    width: 140,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(24, 26, 24, 0.12)',
    marginTop: 4,
  },
  textBlock: {
    marginTop: 20,
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0.2,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  progressTrack: {
    marginTop: 22,
    width: 180,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFillWrap: {
    width: '100%',
    height: '100%',
  },
  progressGradient: {
    flex: 1,
    borderRadius: 3,
  },
  skipButton: {
    position: 'absolute',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  skipText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
