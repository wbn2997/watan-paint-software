import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet, View } from 'react-native';

import { images } from '../assets/images';
import { colors } from '../theme';

type HeroCarProps = {
  height: number;
};

export function HeroCar({ height }: HeroCarProps) {
  return (
    <View style={[styles.wrap, { height }]}>
      <Image
        source={images.carHero}
        style={styles.image}
        resizeMode="cover"
        accessibilityLabel="WATAN green luxury car"
      />
      <LinearGradient
        colors={[colors.deepGreen, 'transparent']}
        style={styles.fadeTop}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['transparent', colors.racingGreen]}
        style={styles.fadeBottom}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[colors.deepGreen, 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.fadeLeft}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['transparent', colors.racingGreen]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.fadeRight}
        pointerEvents="none"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    marginTop: 8,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 58,
  },
  fadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 78,
  },
  fadeLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 70,
  },
  fadeRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 70,
  },
});
