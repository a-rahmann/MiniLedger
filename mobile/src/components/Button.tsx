import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle
} from 'react-native';
import { colors } from '../constants/colors';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  size?: 'normal' | 'small' | 'large';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'normal',
  loading = false,
  disabled = false,
  style,
  textStyle,
  icon
}) => {
  const isDisabled = disabled || loading;

  const getContainerStyle = () => {
    switch (variant) {
      case 'secondary':
        return styles.secondaryContainer;
      case 'outline':
        return styles.outlineContainer;
      case 'danger':
        return styles.dangerContainer;
      default:
        return styles.primaryContainer;
    }
  };

  const getTextStyle = () => {
    switch (variant) {
      case 'secondary':
        return styles.secondaryText;
      case 'outline':
        return styles.outlineText;
      case 'danger':
        return styles.dangerText;
      default:
        return styles.primaryText;
    }
  };

  const getSizeStyle = () => {
    switch (size) {
      case 'small':
        return styles.smallSize;
      case 'large':
        return styles.largeSize;
      default:
        return styles.normalSize;
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.baseContainer,
        getContainerStyle(),
        getSizeStyle(),
        isDisabled && styles.disabledContainer,
        style
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'secondary' ? colors.primary : '#FFFFFF'}
        />
      ) : (
        <>
          {icon}
          <Text
            style={[
              styles.baseText,
              getTextStyle(),
              icon ? { marginLeft: 8 } : {},
              textStyle
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  baseContainer: {
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row'
  },
  normalSize: {
    paddingVertical: 12,
    paddingHorizontal: 20
  },
  smallSize: {
    paddingVertical: 8,
    paddingHorizontal: 12
  },
  largeSize: {
    paddingVertical: 15,
    paddingHorizontal: 24
  },
  primaryContainer: {
    backgroundColor: colors.primary
  },
  secondaryContainer: {
    backgroundColor: colors.cardSecondary
  },
  outlineContainer: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.border
  },
  dangerContainer: {
    backgroundColor: colors.overdueLight,
    borderWidth: 1,
    borderColor: colors.overdue
  },
  disabledContainer: {
    opacity: 0.55
  },
  baseText: {
    fontWeight: '600',
    fontSize: 15
  },
  primaryText: {
    color: '#FFFFFF'
  },
  secondaryText: {
    color: colors.text
  },
  outlineText: {
    color: colors.text
  },
  dangerText: {
    color: colors.overdueDark
  }
});
