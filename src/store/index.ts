import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import agreementsReducer, {
  mergeAgreementsWithDemoSeed,
  mergeBorrowerLensWithDemoSeed,
  mergeBorrowerNoticesWithDemoSeed,
  rehydrateState,
} from './agreementsSlice';
import { Agreement, AppStateShape, BorrowerLensEntry, BorrowerReminderNotice } from '../types';

const STORAGE_KEY = 'trinity-finance-app-state-v1';

export const store = configureStore({
  reducer: agreementsReducer,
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
