export type AppGateState =
  | { type: 'none' }
  | {
      type: 'maintenance';
      title: string;
      message: string;
      estimatedTimeLabel: string | null;
    }
  | { type: 'under_development'; title: string; message: string }
  | { type: 'force_update'; title: string; message: string; updateUrl: string }
  | {
      type: 'optional_update';
      title: string;
      message: string;
      updateUrl: string;
      latestVersion: string;
    };
