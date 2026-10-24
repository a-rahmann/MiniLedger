import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  useWindowDimensions,
  BackHandler,
  ScrollView,
  Platform,
  StatusBar,
  Easing
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useCurrency } from '../context/CurrencyContext';
import { useWalkthrough } from '../context/WalkthroughContext';

export const WalkthroughOverlay: React.FC = () => {
  const {
    isActive,
    currentStep,
    totalSteps,
    currentStepConfig,
    registeredTargets,
    loans,
    summary,
    nextStep,
    prevStep,
    skipWalkthrough,
    finishWalkthrough
  } = useWalkthrough();

  const { colors, isDark } = useTheme();
  const { formatAmount } = useCurrency();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();

  const [cardHeight, setCardHeight] = useState(200);

  const targetId = currentStepConfig?.targetId;
  const rawTarget = targetId ? registeredTargets[targetId] : null;

  // Animated values for silky smooth gliding
  const spotX = useRef(new Animated.Value(0)).current;
  const spotY = useRef(new Animated.Value(0)).current;
  const spotW = useRef(new Animated.Value(0)).current;
  const spotH = useRef(new Animated.Value(0)).current;
  const spotR = useRef(new Animated.Value(16)).current;
  const cardTop = useRef(new Animated.Value(200)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const cardContentFade = useRef(new Animated.Value(1)).current;

  const hasInitializedRef = useRef(false);
  const prevScreenRef = useRef<string | undefined>(undefined);
  const prevStepRef = useRef<number>(-1);
  const [hasEverHadTarget, setHasEverHadTarget] = useState(false);

  // Android back button handling
  useEffect(() => {
    if (!isActive) return;

    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (currentStep > 0) {
        prevStep();
      } else {
        skipWalkthrough();
      }
      return true;
    });

    return () => backHandler.remove();
  }, [isActive, currentStep, prevStep, skipWalkthrough]);

  // Exact box coverage - pad is 0 for precision boxes, but 4px for brand header so text has breathing room
  const pad = targetId === 'dashboard-brand-header' ? 4 : 0;

  // Tailored spotlight border radius matching element designs
  let targetRadius = 16;
  if (targetId === 'bottom-nav-bar') {
    targetRadius = rawTarget ? Math.round(rawTarget.height / 2) : 28;
  } else if (targetId === 'nav-add-button') {
    targetRadius = 22;
  } else if (targetId === 'dashboard-mascot') {
    targetRadius = 24;
  } else if (
    targetId === 'history-search-bar' ||
    targetId === 'settings-currency-item' ||
    targetId === 'settings-replay-item'
  ) {
    targetRadius = 12;
  } else if (targetId === 'dashboard-brand-header' || targetId === 'insights-month-chips') {
    targetRadius = 14;
  } else if (targetId === 'settings-appearance-section' || targetId === 'history-people-button') {
    targetRadius = 14;
  } else {
    targetRadius = 16;
  }

  // On Android, measureInWindow returns window coordinates excluding the status bar,
  // whereas WalkthroughOverlay spans the entire screen (y=0).
  // Therefore, StatusBar.currentHeight must be added to y for all targets on Android.
  const statusBarOffset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? insets.top ?? 0) : 0;

  const target = rawTarget
    ? {
        x: Math.max(0, rawTarget.x - pad),
        y: Math.max(0, rawTarget.y + statusBarOffset - pad),
        width: Math.min(windowWidth, rawTarget.width + pad * 2),
        height: rawTarget.height + pad * 2
      }
    : null;

  const cornerR = target
    ? Math.min(targetRadius, Math.floor(target.width / 2), Math.floor(target.height / 2))
    : targetRadius;

  const isLastStep = currentStep === totalSteps - 1;
  const descriptionText = currentStepConfig.getDescription({ loans, summary, formatAmount });

  // Screen bounds respecting device safe areas
  const safeTop = insets.top + 12;
  const safeBottom = windowHeight - insets.bottom - 16;
  const effectiveCardHeight = Math.max(cardHeight, 180);

  let targetCardTop = safeTop;
  if (target && target.y >= 0 && target.y < windowHeight) {
    const targetTop = target.y;
    const targetBottom = target.y + target.height;

    const spaceBelow = safeBottom - targetBottom;
    const spaceAbove = targetTop - safeTop;

    if (spaceBelow >= effectiveCardHeight + 16) {
      // Comfortably fits below target with 14px clearance
      targetCardTop = Math.min(targetBottom + 14, safeBottom - effectiveCardHeight);
    } else if (spaceAbove >= effectiveCardHeight + 16) {
      // Comfortably fits above target: position strictly above targetTop to guarantee 0 overlap
      targetCardTop = Math.max(safeTop, targetTop - effectiveCardHeight - 14);
    } else {
      // Target is tall or occupies middle: dock where there is more space
      if (spaceBelow >= spaceAbove) {
        targetCardTop = Math.min(targetBottom + 14, safeBottom - effectiveCardHeight);
      } else {
        targetCardTop = safeTop;
      }
    }
  } else {
    // Default safe bottom placement
    targetCardTop = Math.max(safeTop, safeBottom - effectiveCardHeight);
  }

  // Smooth glide & transition animation orchestration
  useEffect(() => {
    if (!isActive) {
      hasInitializedRef.current = false;
      prevScreenRef.current = undefined;
      prevStepRef.current = -1;
      setHasEverHadTarget(false);
      overlayOpacity.setValue(0);
      return;
    }

    if (!target) {
      // If switching screens and the target isn't measured yet,
      // softly fade down so there is no visual tearing across tabs
      if (prevScreenRef.current !== currentStepConfig?.screenTarget) {
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 140,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false
        }).start();
      }
      return;
    }

    setHasEverHadTarget(true);

    const currentScreen = currentStepConfig?.screenTarget;
    const isScreenChange = prevScreenRef.current !== undefined && prevScreenRef.current !== currentScreen;
    const isStepChange = prevStepRef.current !== currentStep;

    if (!hasInitializedRef.current || isScreenChange) {
      // Tab change or initial walkthrough activation:
      // Set new target coordinates immediately, then fade in cleanly
      hasInitializedRef.current = true;
      prevScreenRef.current = currentScreen;
      prevStepRef.current = currentStep;

      spotX.setValue(target.x);
      spotY.setValue(target.y);
      spotW.setValue(target.width);
      spotH.setValue(target.height);
      spotR.setValue(cornerR);
      cardTop.setValue(targetCardTop);
      cardContentFade.setValue(1);

      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false
      }).start();
    } else {
      // SAME SCREEN: SILKY SMOOTH GLIDE!
      prevScreenRef.current = currentScreen;
      prevStepRef.current = currentStep;

      Animated.parallel([
        Animated.timing(spotX, {
          toValue: target.x,
          duration: 380,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false
        }),
        Animated.timing(spotY, {
          toValue: target.y,
          duration: 380,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false
        }),
        Animated.timing(spotW, {
          toValue: target.width,
          duration: 380,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false
        }),
        Animated.timing(spotH, {
          toValue: target.height,
          duration: 380,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false
        }),
        Animated.timing(spotR, {
          toValue: cornerR,
          duration: 380,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false
        }),
        Animated.timing(cardTop, {
          toValue: targetCardTop,
          duration: 380,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: false
        }),
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false
        }),
        ...(isStepChange
          ? [
              Animated.sequence([
                Animated.timing(cardContentFade, {
                  toValue: 0.25,
                  duration: 110,
                  easing: Easing.out(Easing.quad),
                  useNativeDriver: false
                }),
                Animated.timing(cardContentFade, {
                  toValue: 1,
                  duration: 270,
                  easing: Easing.out(Easing.quad),
                  useNativeDriver: false
                })
              ])
            ]
          : [])
      ]).start();
    }
  }, [
    isActive,
    currentStep,
    currentStepConfig?.screenTarget,
    target?.x,
    target?.y,
    target?.width,
    target?.height,
    targetCardTop,
    cornerR
  ]);

  if (!isActive) return null;

  const dimColor = isDark ? 'rgba(4, 9, 15, 0.78)' : 'rgba(15, 23, 42, 0.72)';

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { opacity: overlayOpacity }
      ]}
      pointerEvents="box-none"
    >
      {/* 4 Dimming rectangles around spotlight cutout */}
      {hasEverHadTarget ? (
        <>
          {/* Top dim */}
          <Animated.View
            style={[
              styles.dimBox,
              {
                top: 0,
                left: 0,
                right: 0,
                height: spotY,
                backgroundColor: dimColor
              }
            ]}
            pointerEvents="auto"
          />

          {/* Bottom dim */}
          <Animated.View
            style={[
              styles.dimBox,
              {
                top: Animated.add(spotY, spotH) as any,
                left: 0,
                right: 0,
                height: windowHeight,
                backgroundColor: dimColor
              }
            ]}
            pointerEvents="auto"
          />

          {/* Left dim */}
          <Animated.View
            style={[
              styles.dimBox,
              {
                top: spotY,
                left: 0,
                width: spotX,
                height: spotH,
                backgroundColor: dimColor
              }
            ]}
            pointerEvents="auto"
          />

          {/* Right dim */}
          <Animated.View
            style={[
              styles.dimBox,
              {
                top: spotY,
                left: Animated.add(spotX, spotW) as any,
                width: windowWidth,
                height: spotH,
                backgroundColor: dimColor
              }
            ]}
            pointerEvents="auto"
          />

          {/* 4 Corner Caps: Invert-mask the 4 rounded corners so outside the border is 100% dimmed */}
          {cornerR > 0 && (
            <>
              {/* Top-Left Corner Cap */}
              <Animated.View
                style={[
                  styles.dimBox,
                  {
                    top: spotY,
                    left: spotX,
                    width: cornerR,
                    height: cornerR,
                    overflow: 'hidden'
                  }
                ]}
                pointerEvents="none"
              >
                <View
                  style={{
                    position: 'absolute',
                    top: -cornerR,
                    left: -cornerR,
                    width: cornerR * 4,
                    height: cornerR * 4,
                    borderRadius: cornerR * 2,
                    borderWidth: cornerR,
                    borderColor: dimColor,
                    backgroundColor: 'transparent'
                  }}
                />
              </Animated.View>

              {/* Top-Right Corner Cap */}
              <Animated.View
                style={[
                  styles.dimBox,
                  {
                    top: spotY,
                    left: Animated.subtract(Animated.add(spotX, spotW), cornerR) as any,
                    width: cornerR,
                    height: cornerR,
                    overflow: 'hidden'
                  }
                ]}
                pointerEvents="none"
              >
                <View
                  style={{
                    position: 'absolute',
                    top: -cornerR,
                    left: -cornerR * 2,
                    width: cornerR * 4,
                    height: cornerR * 4,
                    borderRadius: cornerR * 2,
                    borderWidth: cornerR,
                    borderColor: dimColor,
                    backgroundColor: 'transparent'
                  }}
                />
              </Animated.View>

              {/* Bottom-Left Corner Cap */}
              <Animated.View
                style={[
                  styles.dimBox,
                  {
                    top: Animated.subtract(Animated.add(spotY, spotH), cornerR) as any,
                    left: spotX,
                    width: cornerR,
                    height: cornerR,
                    overflow: 'hidden'
                  }
                ]}
                pointerEvents="none"
              >
                <View
                  style={{
                    position: 'absolute',
                    top: -cornerR * 2,
                    left: -cornerR,
                    width: cornerR * 4,
                    height: cornerR * 4,
                    borderRadius: cornerR * 2,
                    borderWidth: cornerR,
                    borderColor: dimColor,
                    backgroundColor: 'transparent'
                  }}
                />
              </Animated.View>

              {/* Bottom-Right Corner Cap */}
              <Animated.View
                style={[
                  styles.dimBox,
                  {
                    top: Animated.subtract(Animated.add(spotY, spotH), cornerR) as any,
                    left: Animated.subtract(Animated.add(spotX, spotW), cornerR) as any,
                    width: cornerR,
                    height: cornerR,
                    overflow: 'hidden'
                  }
                ]}
                pointerEvents="none"
              >
                <View
                  style={{
                    position: 'absolute',
                    top: -cornerR * 2,
                    left: -cornerR * 2,
                    width: cornerR * 4,
                    height: cornerR * 4,
                    borderRadius: cornerR * 2,
                    borderWidth: cornerR,
                    borderColor: dimColor,
                    backgroundColor: 'transparent'
                  }}
                />
              </Animated.View>
            </>
          )}

          {/* Highlighted border outline around target */}
          <Animated.View
            style={[
              styles.spotlightFrame,
              {
                top: spotY,
                left: spotX,
                width: spotW,
                height: spotH,
                borderRadius: spotR,
                borderColor: colors.primary
              }
            ]}
            pointerEvents="none"
          />
        </>
      ) : (
        /* Full backdrop if no target registered yet */
        <View style={[StyleSheet.absoluteFill, { backgroundColor: dimColor }]} pointerEvents="auto" />
      )}

      {/* Tooltip Card Container */}
      <Animated.View
        style={[
          styles.cardContainer,
          {
            top: cardTop
          }
        ]}
        pointerEvents="box-none"
      >
        <Animated.View
          style={{
            width: '100%',
            alignItems: 'center',
            opacity: cardContentFade
          }}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 60 && Math.abs(h - cardHeight) > 6) {
              setCardHeight(Math.round(h));
            }
          }}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.primary,
                shadowColor: '#000'
              }
            ]}
            pointerEvents="auto"
          >
            {/* Header row */}
            <View style={styles.cardHeader}>
              <View style={[styles.stepBadge, { backgroundColor: colors.primaryLight }]}>
                <Text style={[styles.stepBadgeText, { color: colors.primary }]}>
                  {currentStepConfig.badge}
                </Text>
              </View>

              <TouchableOpacity
                onPress={skipWalkthrough}
                style={[styles.closeBtn, { backgroundColor: colors.cardSecondary }]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Title */}
            <Text style={[styles.cardTitle, { color: colors.text }]}>{currentStepConfig.title}</Text>

            {/* Description */}
            <ScrollView
              style={styles.descScroll}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
            >
              <Text style={[styles.cardDesc, { color: colors.textSecondary }]}>
                {descriptionText}
              </Text>
            </ScrollView>

            {/* Footer Controls */}
            <View style={styles.footerRow}>
              {currentStep > 0 ? (
                <TouchableOpacity
                  style={[styles.backBtn, { borderColor: colors.border }]}
                  onPress={prevStep}
                  activeOpacity={0.7}
                >
                  <Ionicons name="chevron-back" size={16} color={colors.text} style={{ marginRight: 2 }} />
                  <Text style={[styles.backBtnText, { color: colors.text }]}>Back</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.skipBtn}
                  onPress={skipWalkthrough}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.skipBtnText, { color: colors.textSecondary }]}>Skip Tour</Text>
                </TouchableOpacity>
              )}

              <View style={{ flex: 1 }} />

              <TouchableOpacity
                style={[styles.nextBtn, { backgroundColor: colors.primary }]}
                onPress={isLastStep ? finishWalkthrough : nextStep}
                activeOpacity={0.85}
              >
                <Text style={styles.nextBtnText}>
                  {isLastStep ? 'Finish Tour' : 'Next'}
                </Text>
                {!isLastStep && (
                  <Ionicons name="chevron-forward" size={16} color="#FFFFFF" style={{ marginLeft: 4 }} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  dimBox: {
    position: 'absolute'
  },
  spotlightFrame: {
    position: 'absolute',
    borderWidth: 2.5,
    borderRadius: 14,
    backgroundColor: 'transparent'
  },
  cardContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 9999,
    elevation: 20
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 18,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 10
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  stepBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8
  },
  stepBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: -0.2
  },
  descScroll: {
    maxHeight: 120,
    marginBottom: 14
  },
  cardDesc: {
    fontSize: 13.5,
    lineHeight: 19
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(150, 150, 150, 0.2)'
  },
  backBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center'
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '600'
  },
  skipBtn: {
    paddingVertical: 8,
    paddingHorizontal: 4
  },
  skipBtnText: {
    fontSize: 13,
    fontWeight: '600'
  },
  nextBtn: {
    height: 38,
    paddingHorizontal: 18,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center'
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700'
  }
});
