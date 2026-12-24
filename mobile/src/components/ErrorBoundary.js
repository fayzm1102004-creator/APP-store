import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import i18n from '../locales/i18n';
import { colors, createThemedStyles } from '../theme/colors';
import { sanitizeErrorDetails } from '../utils/errorSanitizer';
import client from '../api/client';

export { sanitizeErrorDetails };

const GENERIC_COMPONENTS = new Set([
  'View',
  'Text',
  'RCTView',
  'RCTText',
  'ScrollView',
  'FlatList',
  'VirtualizedList',
  'CellRenderer',
  'TouchableOpacity',
  'Pressable',
  'SafeAreaView',
  'ErrorBoundary',
]);

function extractScreenName(componentStack) {
  if (!componentStack || typeof componentStack !== 'string') return '';
  const matches = componentStack.matchAll(/(?:at|in)\s+([A-Z][A-Za-z0-9_]+)/g);
  let fallback = '';
  for (const match of matches) {
    const name = match[1];
    if (!name || GENERIC_COMPONENTS.has(name)) continue;
    if (!fallback) fallback = name;
    if (name.endsWith('Screen') || name.endsWith('Modal') || name.endsWith('Tab')) {
      return name;
    }
  }
  return fallback;
}

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      sanitizedMessage: '',
      screenName: '',
      reportSent: false,
      resetKey: 0,
    };
  }

  static getDerivedStateFromError(error) {
    const sanitized = sanitizeErrorDetails(error, null);
    return {
      hasError: true,
      error,
      sanitizedMessage: sanitized.message,
    };
  }

  componentDidCatch(error, errorInfo) {
    const sanitized = sanitizeErrorDetails(error, errorInfo);
    const screenName = extractScreenName(sanitized.componentStack);

    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error('ErrorBoundary caught an error:', error, errorInfo);
    } else {
      // In production: sanitized logging only, zero PII, tokens, or absolute paths
      console.error('[PROD_ERROR_BOUNDARY]', screenName ? `[${screenName}]` : '', sanitized.message);
    }

    this.setState({
      error,
      errorInfo,
      sanitizedMessage: sanitized.message,
      screenName,
      reportSent: false,
    });

    // Fire-and-forget sanitized crash report to backend logs (Railway)
    try {
      client
        .post(
          '/security/client-errors',
          {
            errorName: (error?.name || 'Error').slice(0, 80),
            message: (sanitized.message || 'Unknown error').slice(0, 400),
            screen: screenName.slice(0, 80),
            componentStack: (sanitized.componentStack || '').slice(0, 800),
            platform: Platform.OS,
            appVersion: '1.0.0',
          },
          { timeout: 5000 }
        )
        .then(() => {
          if (this.state.hasError) {
            this.setState({ reportSent: true });
          }
        })
        .catch(() => {
          // Never throw secondary errors from error reporting
        });
    } catch {
      // Ignore reporting failures
    }
  }

  resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      sanitizedMessage: '',
      screenName: '',
      reportSent: false,
    });
  };

  goHome = () => {
    this.setState((prev) => ({
      hasError: false,
      error: null,
      errorInfo: null,
      sanitizedMessage: '',
      screenName: '',
      reportSent: false,
      resetKey: prev.resetKey + 1,
    }));
  };

  render() {
    if (this.state.hasError) {
      const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
      return (
        <SafeAreaView style={styles.safeArea}>
          <StatusBar barStyle="dark-content" backgroundColor={colors.screenBg} />
          <View style={styles.container}>
            <View style={styles.header}>
              <Text style={styles.icon}>⚠️</Text>
              <Text style={styles.title}>{i18n.t('common.errorBoundaryTitle')}</Text>
              <Text style={styles.subtitle}>
                {i18n.t('common.errorBoundarySubtitle')}
              </Text>
            </View>

            {isDev ? (
              <ScrollView style={styles.errorBox} showsVerticalScrollIndicator={true}>
                <Text style={styles.errorLabel}>{i18n.t('common.errorBoundaryDetails')}</Text>
                <Text style={styles.errorText}>
                  {this.state.error?.toString() || 'Unknown Error'}
                </Text>
                {this.state.errorInfo?.componentStack && (
                  <>
                    <Text style={[styles.errorLabel, { marginTop: 12 }]}>{i18n.t('common.errorBoundaryDetails')}</Text>
                    <Text style={styles.stackText}>
                      {this.state.errorInfo.componentStack}
                    </Text>
                  </>
                )}
              </ScrollView>
            ) : (
              <View style={styles.prodErrorBox}>
                <Text style={styles.prodErrorText}>
                  {i18n.t('common.errorBoundaryProductionMsg')}
                </Text>

                {Boolean(this.state.screenName) && (
                  <View style={styles.reasonRow}>
                    <Text style={styles.reasonLabel}>
                      {i18n.t('common.errorBoundaryScreenLabel')}{' '}
                    </Text>
                    <Text style={styles.reasonValue}>{this.state.screenName}</Text>
                  </View>
                )}

                {Boolean(this.state.sanitizedMessage) && (
                  <ScrollView style={styles.prodReasonScroll} nestedScrollEnabled>
                    <Text style={styles.reasonLabel}>
                      {i18n.t('common.errorBoundaryReasonLabel')}
                    </Text>
                    <Text style={styles.prodReasonText} selectable>
                      {this.state.sanitizedMessage}
                    </Text>
                  </ScrollView>
                )}

                {this.state.reportSent && (
                  <Text style={styles.reportedText}>
                    ✓ {i18n.t('common.errorBoundaryReported')}
                  </Text>
                )}
              </View>
            )}

            <TouchableOpacity
              style={styles.retryButton}
              onPress={this.goHome}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={i18n.t('common.errorBoundaryGoHome')}
            >
              <Text style={styles.retryText}>{i18n.t('common.errorBoundaryGoHome')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={this.resetError}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={i18n.t('common.retry')}
            >
              <Text style={styles.secondaryButtonText}>{i18n.t('common.retry')}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }

    return <React.Fragment key={this.state.resetKey}>{this.props.children}</React.Fragment>;
  }
}

const styles = createThemedStyles(() => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.screenBg,
  },
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  icon: {
    fontSize: 48,
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  errorBox: {
    maxHeight: 280,
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  errorLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  errorText: {
    fontSize: 13,
    color: colors.primary,
    fontFamily: 'monospace',
  },
  stackText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontFamily: 'monospace',
  },
  prodErrorBox: {
    backgroundColor: colors.cardBg,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  prodErrorText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 12,
  },
  reasonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  reasonLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 4,
  },
  reasonValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    fontFamily: 'monospace',
  },
  prodReasonScroll: {
    maxHeight: 110,
    backgroundColor: colors.screenBg,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prodReasonText: {
    fontSize: 12,
    color: colors.textPrimary,
    fontFamily: 'monospace',
    lineHeight: 18,
  },
  reportedText: {
    fontSize: 11,
    color: colors.success,
    textAlign: 'center',
    marginTop: 10,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 10,
  },
  retryText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    backgroundColor: colors.cardBg,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
}));

export default ErrorBoundary;
