import { useCallback, useState } from 'react';

/**
 * Standard pull-to-refresh: runs `onReload` and clears the spinner when finished.
 * Errors should be handled inside `onReload` (e.g. toast).
 */
export function usePullToRefresh(onReload: () => void | Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void Promise.resolve()
      .then(() => onReload())
      .finally(() => setRefreshing(false));
  }, [onReload]);
  return { refreshing, onRefresh };
}
