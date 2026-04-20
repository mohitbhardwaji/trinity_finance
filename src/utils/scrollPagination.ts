import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** True when the user has scrolled within `thresholdPx` of the bottom of a ScrollView. */
export function isScrollNearBottom(
  e: NativeSyntheticEvent<NativeScrollEvent>,
  thresholdPx = 160,
): boolean {
  const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - thresholdPx;
}
