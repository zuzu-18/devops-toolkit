import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';

interface ShimmerLoaderProps {
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  style?: any;
  children?: React.ReactNode;
}

const ShimmerLoader: React.FC<ShimmerLoaderProps> = ({
  width = '100%',
  height = 20,
  borderRadius = 4,
  style,
  children
}) => {
  const shimmerAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const startShimmer = () => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: false,
          }),
          Animated.timing(shimmerAnimation, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: false,
          }),
        ])
      ).start();
    };

    startShimmer();
  }, [shimmerAnimation]);

  const shimmerStyle = {
    backgroundColor: shimmerAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: ['#f0f0f0', '#e0e0e0'],
    }),
    opacity: shimmerAnimation.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [0.3, 0.7, 0.3],
    }),
  };

  if (children) {
    return (
      <View style={[styles.container, { borderRadius }, style]}>
        <Animated.View style={[styles.shimmerOverlay, shimmerStyle]} />
        {children}
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.shimmer,
        {
          width,
          height,
          borderRadius,
          ...shimmerStyle,
        },
        style,
      ]}
    />
  );
};

// Specialized shimmer components for common use cases
export const ShimmerText: React.FC<{ width?: number | string; height?: number }> = ({
  width = '80%',
  height = 16
}) => (
  <ShimmerLoader width={width} height={height} borderRadius={3} />
);

export const ShimmerCard: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <View style={styles.cardContainer}>
    <ShimmerLoader style={styles.cardShimmer} />
    {children}
  </View>
);

export const ShimmerList: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <View style={styles.listContainer}>
    {Array.from({ length: count }).map((_, index) => (
      <View key={index} style={styles.listItem}>
        <ShimmerLoader width={60} height={16} borderRadius={8} />
        <ShimmerText width="70%" height={14} />
        <ShimmerText width="40%" height={12} />
      </View>
    ))}
  </View>
);

export const ShimmerCodeEditor: React.FC = () => (
  <View style={styles.codeEditorContainer}>
    <View style={styles.lineNumbersShimmer}>
      {Array.from({ length: 20 }).map((_, index) => (
        <ShimmerText key={index} width={25} height={16} />
      ))}
    </View>
    <View style={styles.codeContentShimmer}>
      {Array.from({ length: 15 }).map((_, index) => (
        <View key={index} style={styles.codeLine}>
          <ShimmerText width={`${Math.random() * 40 + 20}%`} height={16} />
        </View>
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
  },
  shimmer: {
    backgroundColor: '#f0f0f0',
  },
  shimmerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  cardContainer: {
    position: 'relative',
    overflow: 'hidden',
  },
  cardShimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  listContainer: {
    padding: 16,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  codeEditorContainer: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#263238',
  },
  lineNumbersShimmer: {
    width: 40,
    backgroundColor: '#2d3748',
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  codeContentShimmer: {
    flex: 1,
    padding: 12,
    gap: 4,
  },
  codeLine: {
    marginBottom: 2,
  },
});


export default ShimmerLoader;
