import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { ShoppingBag, Sparkles } from 'lucide-react-native';
import { COLORS } from '../constants/theme';

interface Props {
  onComplete: () => void;
}

export const SplashScreen: React.FC<Props> = ({ onComplete }) => {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.82)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(18)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const sparkleRotate = useRef(new Animated.Value(0)).current;
  const dotAnimations = useRef([
    new Animated.Value(1),
    new Animated.Value(1),
    new Animated.Value(1),
  ]).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 450,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(textTranslateY, {
        toValue: 0,
        duration: 450,
        delay: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 450,
        delay: 220,
        useNativeDriver: true,
      }),
    ]).start();

    const spinLoop = Animated.loop(
      Animated.timing(sparkleRotate, {
        toValue: 1,
        duration: 4000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spinLoop.start();

    const dotLoops = dotAnimations.map((dot, idx) => {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.delay(idx * 180),
          Animated.timing(dot, {
            toValue: 1.45,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return loop;
    });

    const timer = setTimeout(() => {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 380,
        useNativeDriver: true,
      }).start(() => onComplete());
    }, 1800);

    return () => {
      clearTimeout(timer);
      spinLoop.stop();
      dotLoops.forEach((loop) => loop.stop());
    };
  }, [
    containerOpacity,
    dotAnimations,
    logoOpacity,
    logoScale,
    onComplete,
    sparkleRotate,
    textOpacity,
    textTranslateY,
  ]);

  const spinInterpolate = sparkleRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View style={[styles.container, { opacity: containerOpacity }]}>
      <Animated.View
        style={[
          styles.logoWrapper,
          { opacity: logoOpacity, transform: [{ scale: logoScale }] },
        ]}
      >
        <View style={styles.logoCard}>
          <ShoppingBag size={56} color={COLORS.primary} strokeWidth={2.2} />
        </View>
        <Animated.View
          style={[
            styles.sparkleBadge,
            { transform: [{ rotate: spinInterpolate }] },
          ]}
        >
          <Sparkles size={28} color="#FDE047" strokeWidth={2.2} />
        </Animated.View>
      </Animated.View>

      <Animated.View
        style={[
          styles.titleBlock,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
          },
        ]}
      >
        <Text style={styles.title}>ShopMate</Text>
        <Text style={styles.subtitle}>Your Smart Shopping Assistant</Text>
      </Animated.View>

      <View style={styles.dotsRow}>
        {dotAnimations.map((dot, idx) => (
          <Animated.View
            key={idx}
            style={[styles.dot, { transform: [{ scale: dot }] }]}
          />
        ))}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoWrapper: {
    position: 'relative',
  },
  logoCard: {
    backgroundColor: COLORS.surface,
    padding: 24,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  sparkleBadge: {
    position: 'absolute',
    top: -10,
    right: -10,
  },
  titleBlock: {
    marginTop: 28,
    alignItems: 'center',
  },
  title: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.primaryLight,
    marginTop: 6,
  },
  dotsRow: {
    position: 'absolute',
    bottom: 48,
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
});
