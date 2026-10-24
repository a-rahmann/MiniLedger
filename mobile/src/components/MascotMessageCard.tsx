import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  useWindowDimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { companionQueue, CompanionMessage } from '../services/companionQueue';
import { FinancialSummary, Loan } from '../types';
import { WalkthroughTarget } from './WalkthroughTarget';

interface MascotMessageCardProps {
  summary: FinancialSummary | null;
  loans: Loan[];
  userName?: string | null;
}

export const MascotMessageCard: React.FC<MascotMessageCardProps> = ({
  loans,
  userName
}) => {
  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();
  const { width } = useWindowDimensions();

  const [message, setMessage] = useState<CompanionMessage | null>(() =>
    companionQueue.getActiveMessage()
  );

  // Sync loans and user into centralized queue manager
  useEffect(() => {
    companionQueue.syncData(loans, userName ? ({ name: userName } as any) : null, formatAmount);
  }, [loans, userName, formatAmount]);

  // Subscribe to queue updates
  useEffect(() => {
    const unsubscribe = companionQueue.subscribe((msg) => {
      setMessage(msg);
    });
    return unsubscribe;
  }, []);

  // Responsive mascot size: enlarged to fill available companion area prominently
  // Mascot original image ratio is 1024:935 (~1.095:1)
  const isNarrow = width < 360;
  const isExtraNarrow = width < 330;
  const mascotWidth = isNarrow ? 180 : 210;
  const mascotHeight = Math.round(mascotWidth / 1.095); // ~164 on narrow, ~192 on standard

  const handlePressMascot = () => {
    if (message) {
      companionQueue.advance();
    } else {
      companionQueue.reopen();
    }
  };

  const handlePressBubble = () => {
    companionQueue.advance();
  };

  const isOverdue = message?.type === 'overdue';
  const isTransaction = message?.type === 'transaction';
  const isUpcoming = message?.type === 'upcoming';

  const tagColor = isOverdue
    ? colors.overdue
    : isTransaction
    ? colors.repaid
    : isUpcoming
    ? colors.secondaryAccent
    : colors.primary;

  const bubbleBorder = isOverdue
    ? isDark
      ? 'rgba(239, 68, 68, 0.4)'
      : colors.overdueLight
    : colors.border;

  return (
    <View style={[styles.container, isExtraNarrow && styles.containerStacked]}>
      {/* 1. Significantly Larger Book Mascot (Tappable to advance/reopen) */}
      <WalkthroughTarget
        id="dashboard-mascot"
        style={{ width: mascotWidth, height: mascotHeight, justifyContent: 'center', alignItems: 'center' }}
      >
        <TouchableOpacity
          style={[
            styles.mascotWrapper,
            { width: mascotWidth, height: mascotHeight }
          ]}
          onPress={handlePressMascot}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Milo, the MiniLedger Mascot. Tap to advance message."
        >
          <Image
            source={require('../../assets/mascot.png')}
            style={{ width: mascotWidth, height: mascotHeight }}
            resizeMode="contain"
            accessibilityLabel="Milo, the MiniLedger Mascot"
          />
        </TouchableOpacity>
      </WalkthroughTarget>

      {/* 2. Dynamic Thought/Speech Bubble (Removed when message is null) */}
      {message && (
        <TouchableOpacity
          style={[
            styles.bubbleCard,
            {
              backgroundColor: colors.card,
              borderColor: bubbleBorder,
              shadowColor: colors.shadowColor
            },
            isExtraNarrow && styles.bubbleCardStacked
          ]}
          onPress={handlePressBubble}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Message bubble. Tap to advance."
        >
          {/* Pointer Triangle pointing directly toward the Mascot */}
          {!isExtraNarrow && (
            <View
              style={[
                styles.pointer,
                {
                  backgroundColor: colors.card,
                  borderLeftColor: bubbleBorder,
                  borderBottomColor: bubbleBorder
                }
              ]}
            />
          )}

          {/* Optional small contextual label for overdue alerts or transaction confirmations */}
          {message.tag && (
            <View style={styles.tagRow}>
              <Ionicons
                name={
                  isOverdue
                    ? 'alert-circle'
                    : isTransaction
                    ? 'checkmark-done-circle'
                    : 'calendar-outline'
                }
                size={12}
                color={tagColor}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.tagText, { color: tagColor }]}>{message.tag}</Text>
            </View>
          )}

          {/* Dynamic Message Text directly without redundant headings */}
          <Text style={[styles.messageText, { color: colors.text }]}>
            {message.text}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    minHeight: 180
  },
  containerStacked: {
    flexDirection: 'column',
    alignItems: 'center'
  },
  mascotWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0
  },
  bubbleCard: {
    flex: 1,
    marginLeft: 14,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    position: 'relative',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    justifyContent: 'center'
  },
  bubbleCardStacked: {
    marginLeft: 0,
    marginTop: 10,
    width: '100%'
  },
  pointer: {
    position: 'absolute',
    left: -6,
    top: '50%',
    marginTop: -5,
    width: 10,
    height: 10,
    borderLeftWidth: 1,
    borderBottomWidth: 1,
    transform: [{ rotate: '45deg' }]
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase'
  },
  messageText: {
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '600',
    letterSpacing: -0.1
  }
});
