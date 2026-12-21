import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';

import { images } from '../assets/images';
import { colors } from '../theme';

type ScreenBackgroundProps = {
  children: ReactNode;
  variant?: 'default' | 'hero';
};

export function ScreenBackground({ children, variant = 'default' }: ScreenBackgroundProps) {
  if (variant === 'hero') {
    return (
      <View style={styles.root}>
        <ImageBackground
          source={images.carHero}
          resizeMode="cover"
          style={styles.heroFill}
          imageStyle={styles.heroImage}
          accessibilityLabel="WATAN green luxury car"
        >
          <LinearGradient
            colors={[
              'rgba(4, 24, 10, 0.78)',
              'rgba(4, 24, 10, 0.44)',
              'rgba(4, 24, 10, 0.34)',
              'rgba(4, 24, 10, 0.68)',
            ]}
            locations={[0, 0.30, 0.58, 1]}
            style={StyleSheet.absoluteFill}
          />
        </ImageBackground>
        {children}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.deepGreen, colors.racingGreen, '#021207']}
        locations={[0, 0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: colors.racingGreen,
  },
  heroFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
});
