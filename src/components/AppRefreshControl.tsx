import React from 'react';
import { Platform, RefreshControl, type RefreshControlProps } from 'react-native';
import type { AppColors } from '../theme/colors';

type BuildArgs = {
  colors: AppColors;
  refreshing: boolean;
  onRefresh: () => void;
};

/**
 * Build a native `RefreshControl` for `ScrollView` / `FlatList`.
 *
 * On Android, passing a **custom component** as `refreshControl={<Foo />}` breaks (blank content / wrong
 * wiring). Call this **function** so the prop receives `RefreshControl` directly.
 * @see https://github.com/facebook/react-native/issues/49878
 */
export function buildAppRefreshControl({ colors, refreshing, onRefresh }: BuildArgs): React.ReactElement<RefreshControlProps> {
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.primary}
      colors={[colors.primary]}
      progressBackgroundColor={Platform.OS === 'android' ? colors.white : undefined}
    />
  );
}
