import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { fetchAppVersionConfig } from '../../config/appVersionConfig';
import { AppMaintenanceScreen } from '../../screens/app/AppMaintenanceScreen';
import { AppUnderDevelopmentScreen } from '../../screens/app/AppUnderDevelopmentScreen';
import { AppForceUpdateScreen } from '../../screens/app/AppForceUpdateScreen';
import { AppSoftUpdateModal } from '../../screens/app/AppSoftUpdateModal';
import { useTheme } from '../../theme';
import { loadDismissedOptionalVersion, saveDismissedOptionalVersion } from './appGateStorage';
import { CURRENT_APP_VERSION, evaluateAppGateState } from './evaluateAppGateState';
import type { AppGateState } from './types';

const POLL_MS = 30_000;
const NAV_REFRESH_THROTTLE_MS = 5_000;

export type AppGateContextValue = {
  gateState: AppGateState;
  isBlocking: boolean;
  /** True after the first remote config fetch finishes (success or failure). */
  hydrated: boolean;
  refresh: () => Promise<void>;
  dismissOptionalUpdate: () => void;
  /** Pass to `NavigationContainer` `onStateChange` so backend changes apply after navigation. */
  onNavigationStateChange: () => void;
};

const AppGateContext = createContext<AppGateContextValue | null>(null);

function AppGateBlockingLayer({
  hydrated,
  gateState,
  isBlocking,
}: {
  hydrated: boolean;
  gateState: AppGateState;
  isBlocking: boolean;
}) {
  const { colors } = useTheme();

  if (!hydrated) {
    return (
      <View
        style={[StyleSheet.absoluteFill, styles.layer, { backgroundColor: colors.bg }]}
        pointerEvents="auto">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!isBlocking) {
    return null;
  }

  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]} pointerEvents="auto">
      {gateState.type === 'maintenance' ? (
        <AppMaintenanceScreen
          title={gateState.title}
          message={gateState.message}
          estimatedTimeLabel={gateState.estimatedTimeLabel}
        />
      ) : gateState.type === 'under_development' ? (
        <AppUnderDevelopmentScreen title={gateState.title} message={gateState.message} />
      ) : gateState.type === 'force_update' ? (
        <AppForceUpdateScreen
          title={gateState.title}
          message={gateState.message}
          updateUrl={gateState.updateUrl}
        />
      ) : null}
    </View>
  );
}

export function AppGateProvider({ children }: { children: React.ReactNode }) {
  const [gateState, setGateState] = useState<AppGateState>({ type: 'none' });
  const [hydrated, setHydrated] = useState(false);
  const dismissedRef = useRef<string | null>(null);
  const lastNavRefresh = useRef(0);

  const applyConfig = useCallback(async () => {
    try {
      const config = await fetchAppVersionConfig();
      const next = evaluateAppGateState(
        config,
        CURRENT_APP_VERSION,
        dismissedRef.current,
      );
      setGateState(next);
    } catch {
      setGateState({ type: 'none' });
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await loadDismissedOptionalVersion();
      if (cancelled) return;
      dismissedRef.current = stored;
      await applyConfig();
    })();
    return () => {
      cancelled = true;
    };
  }, [applyConfig]);

  useEffect(() => {
    const id = setInterval(() => {
      void applyConfig();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [applyConfig]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void applyConfig();
      }
    });
    return () => sub.remove();
  }, [applyConfig]);

  const refresh = useCallback(async () => {
    await applyConfig();
  }, [applyConfig]);

  const onNavigationStateChange = useCallback(() => {
    const t = Date.now();
    if (t - lastNavRefresh.current < NAV_REFRESH_THROTTLE_MS) {
      return;
    }
    lastNavRefresh.current = t;
    void applyConfig();
  }, [applyConfig]);

  const dismissOptionalUpdate = useCallback(() => {
    setGateState(s => {
      if (s.type !== 'optional_update') {
        return s;
      }
      dismissedRef.current = s.latestVersion;
      void saveDismissedOptionalVersion(s.latestVersion);
      return { type: 'none' };
    });
  }, []);

  const isBlocking =
    gateState.type === 'maintenance' ||
    gateState.type === 'under_development' ||
    gateState.type === 'force_update';

  const value = useMemo(
    (): AppGateContextValue => ({
      gateState,
      isBlocking,
      hydrated,
      refresh,
      dismissOptionalUpdate,
      onNavigationStateChange,
    }),
    [gateState, isBlocking, hydrated, refresh, dismissOptionalUpdate, onNavigationStateChange],
  );

  return (
    <AppGateContext.Provider value={value}>
      <View style={styles.flex}>
        {children}
        <AppGateBlockingLayer hydrated={hydrated} gateState={gateState} isBlocking={isBlocking} />
      </View>
      <AppSoftUpdateModal
        visible={hydrated && gateState.type === 'optional_update'}
        title={gateState.type === 'optional_update' ? gateState.title : ''}
        message={gateState.type === 'optional_update' ? gateState.message : ''}
        updateUrl={gateState.type === 'optional_update' ? gateState.updateUrl : ''}
        onLater={dismissOptionalUpdate}
      />
    </AppGateContext.Provider>
  );
}

export function useAppGate(): AppGateContextValue {
  const ctx = useContext(AppGateContext);
  if (!ctx) {
    throw new Error('useAppGate must be used within AppGateProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  layer: {
    zIndex: 100000,
    elevation: 1000,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
