export type TabId = 'dashboard' | 'watchdog' | 'dns' | 'datasaver' | 'diagnostics';

export interface NetworkStatus {
  name: string;
  description: string;
  ssid: string;
  signal: number;
  band: string;
  channel: number;
  rxRate: number;
  txRate: number;
  state: 'connected' | 'disconnected';
  pingMs: number;
  online: boolean;
  platform: string;
  timestamp: number;
}

export interface DnsProvider {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  tag: string;
  latency: number | null;
  alive: boolean;
}

export interface SosHealStep {
  label: string;
  ok: boolean;
}

export interface WatchdogEvent {
  id: string;
  time: string;
  type: 'info' | 'heal' | 'boost' | 'warning';
  message: string;
}

export interface DataSaverConfig {
  metered: boolean;
  adblockDns: boolean;
  pauseBackgroundHogs: boolean;
}

declare global {
  interface Window {
    optiMuse?: {
      isElectron: boolean;
      windowControl: (action: 'minimize' | 'maximize' | 'close') => Promise<void>;
      getNetworkStatus: () => Promise<NetworkStatus>;
      runSosHeal: () => Promise<{ ok: boolean; steps: SosHealStep[] }>;
      applyTurboBoost: (enabled: boolean) => Promise<{ ok: boolean; enabled: boolean }>;
      benchmarkDns: () => Promise<DnsProvider[]>;
      applyDns: (primary: string | null, secondary: string | null) => Promise<{ ok: boolean }>;
      setDataSaver: (config: DataSaverConfig) => Promise<{ ok: boolean }>;
      restoreDefaults: () => Promise<{ ok: boolean }>;
    };
  }
}
