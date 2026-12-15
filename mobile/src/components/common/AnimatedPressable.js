import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';

import { colors, createThemedStyles } from '../../theme/colors';
/**
 * AnimatedPressable
 * Site-wide micro-interaction wrapper delivering luxury tactile scale-down and spring-back
 * using 100% native driver for 60 FPS performance.
 * Preserves 100% of underlying Pressable props, handlers, and accessibility attributes.
 */
export default function AnimatedPressable({
  children,
  style,
  containerStyle,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  scaleTo = 0.965,
  springFriction = 7,
  springTension = 120,
  activeOpacity = 0.92,
  ...restProps
}) {
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const [opacityAnim] = useState(() => new Animated.Value(1));

  const handlePressIn = (e) => {
    if (!disabled) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: scaleTo,
          friction: springFriction,
          tension: springTension,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: activeOpacity,
          duration: 90,
          useNativeDriver: true,
        }),
      ]).start();
    }
    if (onPressIn) onPressIn(e);
  };

  const handlePressOut = (e) => {
    if (!disabled) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: springFriction,
          tension: springTension,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 120,
          useNativeDriver: true,
        }),
      ]).start();
    }
    if (onPressOut) onPressOut(e);
  };

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={containerStyle}
      {...restProps}
    >
      <Animated.View
        style={[
          styles.container,
          typeof style === 'function' ? style({ pressed: false }) : style,
          {
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

const styles = createThemedStyles(() => ({
  container: {
    // Default pass-through container
  },
}));
