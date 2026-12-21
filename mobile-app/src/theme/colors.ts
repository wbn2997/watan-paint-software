export const colors = {
  racingGreen: '#04180A',
  deepGreen: '#072A12',
  midGreen: '#0B3B19',
  forestGreen: '#104B20',
  brightGreen: '#16E63B',
  brightGreenPressed: '#11C832',
  brightGreenSoft: 'rgba(22, 230, 59, 0.14)',
  surface: 'rgba(5, 35, 14, 0.88)',
  surfaceRaised: 'rgba(8, 45, 18, 0.82)',
  inputDark: 'rgba(7, 42, 17, 0.84)',
  white: '#FFFFFF',
  offWhite: '#F2F5F2',
  inputText: '#183021',
  placeholder: '#9CADA1',
  silver: '#CFD8D1',
  silverMuted: '#9AA99D',
  error: '#FF6B6B',
  overlay: 'rgba(2, 14, 6, 0.48)',
  greenBorder: 'rgba(121, 177, 130, 0.24)',
  shadow: '#021208',
} as const;

export type ColorName = keyof typeof colors;
