import { useWindowDimensions } from 'react-native';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isCompact = height < 760;
  const isShort = height < 700;
  const isNarrow = width < 360;
  const contentWidth = Math.min(width - (isNarrow ? 28 : 36), 420);
  const workspaceWidth = Math.min(width - (isNarrow ? 20 : 28), 560);

  return {
    width,
    height,
    isCompact,
    isShort,
    isNarrow,
    contentWidth,
    workspaceWidth,
  };
}
