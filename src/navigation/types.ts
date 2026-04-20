import type { PlatformUserRow } from '../auth/api';

export type RootStackParamList = {
  Auth: undefined;
  Onboarding: undefined;
  ApprovalPending: undefined;
  Main: undefined;
};

export type MainAppStackParamList = {
  Tabs: undefined;
  Settings: undefined;
  Notifications: undefined;
  Account: undefined;
  Help: undefined;
  Legal: { kind: 'terms' | 'privacy' };
  PendingApprovals: undefined;
  PendingUserDetail: { user: PlatformUserRow };
};
