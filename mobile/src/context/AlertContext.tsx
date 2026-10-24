import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from './ThemeContext';

export interface AlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export type AlertType = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface AlertOptions {
  title: string;
  message?: string;
  buttons?: AlertButton[];
  type?: AlertType;
}

interface AlertContextType {
  showAlert: (options: AlertOptions) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType>({
  showAlert: () => {},
  hideAlert: () => {}
});

// Global reference for calling alerts from anywhere without hooks if needed
let globalShowAlert: ((options: AlertOptions) => void) | null = null;

export const showThemedAlert = (
  title: string,
  message?: string,
  buttons?: AlertButton[],
  type?: AlertType
) => {
  if (globalShowAlert) {
    globalShowAlert({ title, message, buttons, type });
  }
};

export const useAlert = () => useContext(AlertContext);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { colors, isDark } = useTheme();

  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<AlertOptions>({
    title: '',
    message: '',
    buttons: [{ text: 'OK' }],
    type: 'info'
  });

  const hideAlert = useCallback(() => {
    setVisible(false);
  }, []);

  const showAlert = useCallback((options: AlertOptions) => {
    setConfig({
      title: options.title || '',
      message: options.message || '',
      buttons: options.buttons && options.buttons.length > 0 ? options.buttons : [{ text: 'OK' }],
      type: options.type || inferTypeFromTitle(options.title)
    });
    setVisible(true);
  }, []);

  // Register global handler
  globalShowAlert = showAlert;

  const handleButtonPress = (btn: AlertButton) => {
    hideAlert();
    if (btn.onPress) {
      setTimeout(() => {
        btn.onPress?.();
      }, 100);
    }
  };

  // Determine icon and colors based on alert type
  const alertType = config.type || inferTypeFromTitle(config.title);

  const getIconInfo = () => {
    switch (alertType) {
      case 'success':
        return {
          name: 'checkmark-circle' as const,
          color: colors.primary,
          bg: colors.primaryLight
        };
      case 'error':
        return {
          name: 'alert-circle' as const,
          color: colors.overdue,
          bg: colors.overdueLight
        };
      case 'warning':
        return {
          name: 'warning' as const,
          color: colors.pending,
          bg: colors.pendingLight
        };
      case 'confirm':
        return {
          name: 'help-circle' as const,
          color: colors.primary,
          bg: colors.primaryLight
        };
      default:
        return {
          name: 'information-circle' as const,
          color: colors.primary,
          bg: colors.primaryLight
        };
    }
  };

  const iconInfo = getIconInfo();

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={hideAlert}
      >
        <TouchableWithoutFeedback onPress={hideAlert}>
          <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    shadowColor: colors.shadowColor
                  }
                ]}
              >
                {/* Status Icon */}
                <View style={[styles.iconCircle, { backgroundColor: iconInfo.bg }]}>
                  <Ionicons name={iconInfo.name} size={30} color={iconInfo.color} />
                </View>

                {/* Title */}
                <Text style={[styles.title, { color: colors.text }]}>{config.title}</Text>

                {/* Message */}
                {Boolean(config.message) && (
                  <Text style={[styles.message, { color: colors.textSecondary }]}>
                    {config.message}
                  </Text>
                )}

                {/* Action Buttons */}
                <View
                  style={[
                    styles.buttonContainer,
                    config.buttons && config.buttons.length > 2 && styles.buttonColContainer
                  ]}
                >
                  {config.buttons?.map((btn, index) => {
                    const isDestructive = btn.style === 'destructive';
                    const isCancel = btn.style === 'cancel';
                    const isPrimary = !isDestructive && !isCancel;

                    let btnBg = colors.primary;
                    let btnText = '#FFFFFF';
                    let btnBorder = 'transparent';

                    if (isDestructive) {
                      btnBg = colors.overdue;
                      btnText = '#FFFFFF';
                    } else if (isCancel) {
                      btnBg = colors.cardSecondary;
                      btnText = colors.textSecondary;
                      btnBorder = colors.border;
                    }

                    return (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.actionButton,
                          config.buttons && config.buttons.length <= 2 && { flex: 1 },
                          {
                            backgroundColor: btnBg,
                            borderColor: btnBorder,
                            borderWidth: isCancel ? 1 : 0
                          }
                        ]}
                        onPress={() => handleButtonPress(btn)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.actionButtonText,
                            { color: btnText },
                            isPrimary && styles.primaryButtonText
                          ]}
                        >
                          {btn.text}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </AlertContext.Provider>
  );
};

function inferTypeFromTitle(title?: string): AlertType {
  if (!title) return 'info';
  const t = title.toLowerCase();
  if (t.includes('success') || t.includes('settled') || t.includes('saved')) return 'success';
  if (t.includes('error') || t.includes('failed') || t.includes('delete') || t.includes('invalid')) {
    return 'error';
  }
  if (t.includes('warning') || t.includes('overdue')) return 'warning';
  if (t.includes('confirm') || t.includes('log out') || t.includes('sure')) return 'confirm';
  return 'info';
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20
  },
  buttonContainer: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
    marginTop: 8
  },
  buttonColContainer: {
    flexDirection: 'column',
    gap: 10
  },
  actionButton: {
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '600'
  },
  primaryButtonText: {
    fontWeight: '700'
  }
});
