import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import agreementsReducer, {
  logout,
  mergeAgreementsWithDemoSeed,
  mergeBorrowerLensWithDemoSeed,
  mergeBorrowerNoticesWithDemoSeed,
  rehydrateState,
  setAuthProfileStatus,
  setAuthSession,
} from './agreementsSlice';
import { syncOneSignalUser } from '../push/oneSignalUser';
import {
  Agreement,
  AppStateShape,
  AuthBackendRole,
  BorrowerLensEntry,
  BorrowerReminderNotice,
} from '../types';

const STORAGE_KEY = 'trinity-finance-app-state-v1';

const oneSignalListener = createListenerMiddleware();

oneSignalListener.startListening({
  matcher: isAnyOf(setAuthSession, setAuthProfileStatus, logout, rehydrateState),
  effect: (action, listenerApi) => {
    if (logout.match(action)) {
      syncOneSignalUser(null);
      return;
    }
    const state = (
      rehydrateState.match(action) ? action.payload : listenerApi.getState()
    ) as AppStateShape;
    if (state.auth.isLoggedIn && state.currentUserId) {
      syncOneSignalUser(state.currentUserId);
    } else {
      syncOneSignalUser(null);
    }
  },
});

export const store = configureStore({
  reducer: agreementsReducer,
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware().prepend(oneSignalListener.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

let isHydrating = true;

export const loadPersistedState = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppStateShape> & {
        agreements?: Agreement[];
        borrowerReminderNotices?: BorrowerReminderNotice[];
      };
      const parsedLens =
        parsed.borrowerLens && typeof parsed.borrowerLens === 'object'
          ? (parsed.borrowerLens as Record<string, BorrowerLensEntry>)
          : undefined;
      const merged: AppStateShape = {
        currentUserId: parsed.currentUserId ?? store.getState().currentUserId,
        agreements: mergeAgreementsWithDemoSeed(
          Array.isArray(parsed.agreements) ? parsed.agreements : undefined,
        ),
        auth: {
          isLoggedIn: parsed.auth?.isLoggedIn ?? false,
          persona: parsed.auth?.persona === 'Borrower' ? 'Borrower' : 'Lender',
          accessToken: parsed.auth?.accessToken,
          refreshToken: parsed.auth?.refreshToken,
          phone: parsed.auth?.phone,
          onboardingCompleted: parsed.auth?.onboardingCompleted ?? false,
          isVerified: parsed.auth?.isVerified ?? false,
          fullName: parsed.auth?.fullName,
          email: parsed.auth?.email,
          address: parsed.auth?.address,
          backendRole: ['lender', 'borrower', 'admin'].includes(String(parsed.auth?.backendRole))
            ? (parsed.auth?.backendRole as AuthBackendRole)
            : undefined,
        },
        borrowerLens: mergeBorrowerLensWithDemoSeed(parsedLens),
        borrowerReminderNotices: mergeBorrowerNoticesWithDemoSeed(
          Array.isArray(parsed.borrowerReminderNotices) ? parsed.borrowerReminderNotices : undefined,
        ),
      };
      store.dispatch(rehydrateState(merged));
    }
  } catch (_error) {
    // Falling back to seeded initial state if persistence read fails.
  } finally {
    isHydrating = false;
  }
};

store.subscribe(() => {
  if (isHydrating) {
    return;
  }
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(store.getState())).catch(() => {
    // Non-blocking write; keep app functional even on storage errors.
  });
});
