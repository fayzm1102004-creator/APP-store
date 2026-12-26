import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { colors, createThemedStyles } from '../../theme/colors';
import { useTheme } from '../../context/ThemeContext';

export default function ProfileSectionHeader({
  title = '',
  actionLabel = null,
  actionIcon = null,
  onActionPress = null,
  icon = null,
}) {
  const { i18n } = useTranslation();
  useTheme();
  const isRTL = i18n.language?.startsWith('ar');

  return (
    <View style={[styles.headerContainer, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
      <View style={[styles.titleGroup, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={18}
            color={colors.primary}
            style={isRTL ? styles.iconRtl : styles.iconLtr}
          />
        )}
        <Text style={[styles.titleText, { textAlign: isRTL ? 'right' : 'left' }]}>
          {title}
        </Text>
      </View>

      {actionLabel && onActionPress && (
        <TouchableOpacity
          accessible={true}
          accessibilityRole="button"
          onPress={onActionPress}
          activeOpacity={0.7}
          style={[styles.actionButton, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
        >
          {actionIcon && (
            <MaterialCommunityIcons
              name={actionIcon}
              size={15}
              color={colors.accentText}
              style={isRTL ? { marginLeft: 3 } : { marginRight: 3 }}
            />
          )}
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = createThemedStyles((c, isDark) => ({
  headerContainer: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginTop: 18,
    marginBottom: 10,
  },
  titleGroup: {
    alignItems: 'center',
    flex: 1,
  },
  iconRtl: {
    marginLeft: 6,
  },
  iconLtr: {
    marginRight: 6,
  },
  titleText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: c.textPrimary,
    letterSpacing: 0.1,
  },
  actionButton: {
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '700',
    color: isDark ? c.accent : c.accentText,
  },
}));
