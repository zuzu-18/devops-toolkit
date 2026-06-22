import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, useColorScheme, ViewStyle, TextStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';

interface ShimmerTextProps {
  children: React.ReactNode;
  baseColor?: string;
  shimmerColors?: string[];
  animationDuration?: number;
  style?: TextStyle;
  containerStyle?: ViewStyle;
  isShimmering?: boolean;
  backgroundColor?: string; // Add backgroundColor prop for dynamic color matching
}

const ShimmerText: React.FC<ShimmerTextProps> = ({
  children,
  baseColor,
  shimmerColors,
  animationDuration = 1500,
  style,
  containerStyle,
  isShimmering = true,
  backgroundColor, // Add backgroundColor parameter
}) => {
  const { colors: themeColors } = useTheme();
  const colorScheme = useColorScheme();
  const shimmerAnimation = useRef(new Animated.Value(0)).current;

  // Default colors based on theme
  const defaultColors = {
    light: {
      base: themeColors.shimmerBase,
      shimmer: [themeColors.shimmerBase, themeColors.shimmerHighlight, themeColors.shimmerBase],
    },
    dark: {
      base: themeColors.shimmerBase,
      shimmer: [themeColors.shimmerBase, themeColors.shimmerHighlight, themeColors.shimmerBase],
    },
  };

  const theme = colorScheme || 'light';
  const colors = defaultColors[theme];

  const finalBaseColor = baseColor || colors.base;
  
  // Use backgroundColor prop if provided, otherwise use default shimmer colors
  const finalShimmerColors = backgroundColor 
    ? [backgroundColor, backgroundColor, backgroundColor] // Single color to match background
    : (shimmerColors || colors.shimmer);

  useEffect(() => {
    if (!isShimmering) return;

    const startShimmer = () => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerAnimation, {
            toValue: 1,
            duration: animationDuration,
            useNativeDriver: false,
          }),
          Animated.timing(shimmerAnimation, {
            toValue: 0,
            duration: animationDuration,
            useNativeDriver: false,
          }),
        ])
      ).start();
    };

    startShimmer();
  }, [shimmerAnimation, animationDuration, isShimmering]);

  // Calculate shimmer position - travels from left to right
  const shimmerTranslateX = shimmerAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['-100%', '100%'],
  });

  // Calculate shimmer opacity - subtle effect to match card background
  const shimmerOpacity = shimmerAnimation.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0.6, 0],
  });

  return (
    <View 
      style={[
        styles.container,
        containerStyle
      ]}
    >
      {/* Base text - always visible */}
      <Text style={[style, { color: finalBaseColor }]}>
        {children}
      </Text>
      
      {/* Shimmer overlay - only when shimmering */}
      {isShimmering && (
        <Animated.View
          style={[
            styles.shimmerContainer,
            {
              opacity: shimmerOpacity,
              transform: [{ translateX: shimmerTranslateX }],
            },
          ]}
        >
          <LinearGradient
            colors={finalShimmerColors as any}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.shimmerGradient}
          >
            <Text style={[style, { color: 'transparent' }]}>
              {children}
            </Text>
          </LinearGradient>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
  },
  shimmerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  shimmerGradient: {
    flex: 1,
    justifyContent: 'center',
  },
});

export default ShimmerText;