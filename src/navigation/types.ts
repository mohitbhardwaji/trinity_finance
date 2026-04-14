export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
};

export type MainAppStackParamList = {
  Tabs: undefined;
  Settings: undefined;
  Notifications: undefined;
  Account: undefined;
  Legal: { kind: 'terms' | 'privacy' };
};
