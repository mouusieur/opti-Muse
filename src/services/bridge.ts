import type { DataSaverConfig, DnsProvider, NetworkStatus, SosHealStep } from '../types/network';

const hasElectron = () => typeof window !== 'undefined' && Boolean(window.optiMuse?.isElectron);

let simulatedTurbo = false;

export const bridge = {
  isDesktopApp(): boolean {
    return hasElectron();
  },

  async windowControl(action: 'minimize' | 'maximize' | 'close'): Promise<void> {
    if (hasElectron()) {
      await window.optiMuse!.windowControl(action);
    }
  },

  async getNetworkStatus(): Promise<NetworkStatus> {
    if (hasElectron()) {
      return window.optiMuse!.getNetworkStatus();
    }
    const basePing = simulatedTurbo ? 11 : 34;
    const jitter = Math.floor(Math.random() * (simulatedTurbo ? 5 : 18));
    return {
      name: 'Wi-Fi',
      description: 'Realtek / Intel Wi-Fi 6 AX201 160MHz',
      ssid: 'Livebox-5G-Muse',
      signal: simulatedTurbo ? 92 : 76 + Math.floor(Math.random() * 8),
      band: '5 GHz',
      channel: 36,
      rxRate: simulatedTurbo ? 866 : 433,
      txRate: simulatedTurbo ? 780 : 390,
      state: 'connected',
      pingMs: basePing + jitter,
      online: true,
      platform: 'win32-preview',
      timestamp: Date.now(),
    };
  },

  async runSosHeal(): Promise<{ ok: boolean; steps: SosHealStep[] }> {
    if (hasElectron()) {
      return window.optiMuse!.runSosHeal();
    }
    await new Promise((r) => setTimeout(r, 950));
    return {
      ok: true,
      steps: [
        { label: 'Vidage du cache DNS & table ARP', ok: true },
        { label: 'Renouvellement du bail DHCP / IP', ok: true },
        { label: 'Redémarrage propre de la carte Wi-Fi', ok: true },
        { label: 'Reconnexion automatique à Livebox-5G-Muse', ok: true },
      ],
    };
  },

  async applyTurboBoost(enabled: boolean): Promise<{ ok: boolean; enabled: boolean }> {
    simulatedTurbo = enabled;
    if (hasElectron()) {
      return window.optiMuse!.applyTurboBoost(enabled);
    }
    await new Promise((r) => setTimeout(r, 420));
    return { ok: true, enabled };
  },

  async benchmarkDns(): Promise<DnsProvider[]> {
    if (hasElectron()) {
      return window.optiMuse!.benchmarkDns();
    }
    await new Promise((r) => setTimeout(r, 650));
    const list: DnsProvider[] = [
      {
        id: 'cloudflare',
        name: 'Cloudflare',
        primary: '1.1.1.1',
        secondary: '1.0.0.1',
        tag: 'Ultra-Rapide',
        latency: 9 + Math.floor(Math.random() * 5),
        alive: true,
      },
      {
        id: 'adguard',
        name: 'AdGuard DNS',
        primary: '94.140.14.14',
        secondary: '94.140.15.15',
        tag: 'Anti-Pub & Éco Data',
        latency: 14 + Math.floor(Math.random() * 6),
        alive: true,
      },
      {
        id: 'google',
        name: 'Google DNS',
        primary: '8.8.8.8',
        secondary: '8.8.4.4',
        tag: 'Fiable',
        latency: 13 + Math.floor(Math.random() * 6),
        alive: true,
      },
      {
        id: 'quad9',
        name: 'Quad9',
        primary: '9.9.9.9',
        secondary: '149.112.112.112',
        tag: 'Sécurité Max',
        latency: 19 + Math.floor(Math.random() * 8),
        alive: true,
      },
      {
        id: 'opendns',
        name: 'OpenDNS',
        primary: '208.67.222.222',
        secondary: '208.67.220.220',
        tag: 'Stable',
        latency: 23 + Math.floor(Math.random() * 8),
        alive: true,
      },
    ];
    return list.sort((a, b) => (a.latency ?? 999) - (b.latency ?? 999));
  },

  async applyDns(primary: string | null, secondary: string | null): Promise<{ ok: boolean }> {
    if (hasElectron()) {
      return window.optiMuse!.applyDns(primary, secondary);
    }
    await new Promise((r) => setTimeout(r, 350));
    return { ok: true };
  },

  async setDataSaver(config: DataSaverConfig): Promise<{ ok: boolean }> {
    if (hasElectron()) {
      return window.optiMuse!.setDataSaver(config);
    }
    await new Promise((r) => setTimeout(r, 350));
    return { ok: true };
  },

  async restoreDefaults(): Promise<{ ok: boolean }> {
    simulatedTurbo = false;
    if (hasElectron()) {
      return window.optiMuse!.restoreDefaults();
    }
    await new Promise((r) => setTimeout(r, 500));
    return { ok: true };
  },
};
