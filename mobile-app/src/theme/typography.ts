export const fonts = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

export const typography = {
  tagline: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    letterSpacing: 1,
  },
  caption: {
    fontFamily: fonts.medium,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  button: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    letterSpacing: 0.2,
  },
  link: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 21,
    letterSpacing: 0.1,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
} as const;
