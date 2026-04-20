import React from 'react';
import { FlatList, Platform, ScrollView, type FlatListProps, type ScrollViewProps } from 'react-native';

/**
 * Pull-to-refresh inside native-stack on Android used to show a blank body (header/tab bar OK).
 * We tried `react-native-gesture-handler` ScrollView/FlatList here, but with RefreshControl it can throw
 * `Failed to obtain view for NativeViewGestureHandler` on RN 0.85+. Core lists + these props avoid that
 * and still improve Android layout for refreshable screens.
 */
export function RefreshableScrollView(props: ScrollViewProps) {
  if (Platform.OS === 'android') {
    return (
      <ScrollView
        {...props}
        nestedScrollEnabled={props.nestedScrollEnabled ?? true}
        removeClippedSubviews={props.removeClippedSubviews ?? false}
      />
    );
  }
  return <ScrollView {...props} />;
}

export function RefreshableFlatList<T>(props: FlatListProps<T>) {
  if (Platform.OS === 'android') {
    return (
      <FlatList
        {...props}
        nestedScrollEnabled={props.nestedScrollEnabled ?? true}
        removeClippedSubviews={props.removeClippedSubviews ?? false}
      />
    );
  }
  return <FlatList {...props} />;
}
