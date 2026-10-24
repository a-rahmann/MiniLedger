import React, { useRef, useEffect } from 'react';
import { View, ViewProps, LayoutChangeEvent } from 'react-native';
import { useWalkthrough } from '../context/WalkthroughContext';

interface WalkthroughTargetProps extends ViewProps {
  id: string;
  children: React.ReactNode;
}

/**
 * Lightweight wrapper that registers an element's exact window position
 * so the WalkthroughOverlay can draw a precise highlight box around it.
 */
export const WalkthroughTarget: React.FC<WalkthroughTargetProps> = ({
  id,
  children,
  style,
  ...props
}) => {
  const { registerTarget, isActive, currentStepConfig } = useWalkthrough();
  const viewRef = useRef<any>(null);

  const measure = () => {
    if (viewRef.current && typeof viewRef.current.measureInWindow === 'function') {
      viewRef.current.measureInWindow((x: number, y: number, width: number, height: number) => {
        if (width > 0 && height > 0) {
          registerTarget(id, {
            x: Math.round(x),
            y: Math.round(y),
            width: Math.round(width),
            height: Math.round(height)
          });
        }
      });
    }
  };

  // Re-measure when this target becomes the active step's target
  useEffect(() => {
    if (isActive && currentStepConfig.targetId === id) {
      const timer1 = setTimeout(measure, 40);
      const timer2 = setTimeout(measure, 360);
      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
      };
    }
  }, [isActive, currentStepConfig.targetId, id]);

  const handleLayout = (event: LayoutChangeEvent) => {
    measure();
    setTimeout(measure, 100);
    if (props.onLayout) {
      props.onLayout(event);
    }
  };

  return (
    <View
      ref={viewRef}
      onLayout={handleLayout}
      style={style}
      collapsable={false}
      {...props}
    >
      {children}
    </View>
  );
};
