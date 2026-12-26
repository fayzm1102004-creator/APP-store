import React, { useState } from 'react';
import { View, Text, Image } from 'react-native';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

const getInitials = (name) => {
  if (!name || typeof name !== 'string') return 'EM';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

export default function ProfileAvatar({
  name = '',
  imageUrl = null,
  size = 56,
  role = 'Buyer',
}) {
  useTheme();
  const [imageError, setImageError] = useState(false);
  const initials = getInitials(name);
  const fontSize = Math.round(size * 0.36);

  const isSeller = role === 'Seller';

  return (
    <View
      style={[
        styles.outerContainer,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: isSeller ? 2 : 0,
          borderColor: isSeller ? colors.gold : 'transparent',
        },
      ]}
    >
      {imageUrl && !imageError ? (
        <Image
          source={{ uri: imageUrl }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setImageError(true)}
          resizeMode="cover"
        />
      ) : (
        <View
          style={[
            styles.fallbackCircle,
            {
              width: isSeller ? size - 4 : size,
              height: isSeller ? size - 4 : size,
              borderRadius: (isSeller ? size - 4 : size) / 2,
            },
          ]}
        >
          <Text style={[styles.initialsText, { fontSize }]}>{initials}</Text>
        </View>
      )}
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  outerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  fallbackCircle: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: isDark ? c.primaryCta : '#113932',
  },
  initialsText: {
    color: '#F6F4EF',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
}));
