import { useCallback, useEffect, useState } from 'react';
import { Activity, Globe, Leaf, ShieldCheck, Terminal } from 'lucide-react';
import { bridge } from './services/bridge';
import type {
  DataSaverConfig,
  DnsProvider,
  NetworkStatus,
  SosHealStep,
  TabId,
  WatchdogEvent,
} from './types/network';
import { TitleBar } from './components/TitleBar';
import { DashboardTab } from './components/DashboardTab';
import { WatchdogTab } from './components/WatchdogTab';
import { DnsTab } from './components/DnsTab';
import { DataSaverTab } from './components/DataSaverTab';
import { DiagnosticsTab } from './components/DiagnosticsTab';
import { InstallerPreviewModal } from './components/InstallerPreviewModal';

const nowTime = () =>
  new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Activity; color: string }[] = [
  { id: 'dashboard', label: 'Tableau de bord', icon: Activity, color: 'bg-[#C8FF2E]' },
  { id: 'watchdog', label: 'Anti-Déconnexion', icon: ShieldCheck, color: 'bg-[#C4B5FD]' },
  { id: 'dns', label: 'Smart DNS', icon: Globe, color: 'bg-[#3B5BFF] text-white' },
  { id: 'datasaver', label: 'Éco Données', icon: Leaf, color: 'bg-[#FFD84D]' },
  { id: 'diagnostics', label: 'Diagnostic', icon: Terminal, color: 'bg-white' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [status, setStatus] = useState<NetworkStatus | null>(null);
  const [pingHistory, setPingHistory] = useState<number[]>([28, 32, 26, 35, 30, 29, 24, 27, 31, 25, 22, 26, 29, 24, 21, 23, 25, 22, 20, 24]);

  const [turboActive, setTurboActive] = useState(false);
  const [turboLoading, setTurboLoading] = useState(false);

  const [sosLoading, setSosLoading] = useState(false);
  const [sosSteps, setSosSteps] = useState<SosHealStep[] | null>(null);

  const [watchdogEnabled, setWatchdogEnabled] = useState(true);
  const [antiSleepNic, setAntiSleepNic] = useState(true);
  const [events, setEvents] = useState<WatchdogEvent[]>([
    { id: '1', time: nowTime(), type: 'info', message: 'Watchdog opti-Muse initialisé — surveillance Wi-Fi active.' },
    { id: '2', time: nowTime(), type: 'boost', message: 'Mise en veille sélective de la carte réseau désactivée.' },
  ]);

  const [dnsProviders, setDnsProviders] = useState<DnsProvider[]>([]);
  const [activeDnsId, setActiveDnsId] = useState<string>('cloudflare');
  const [dnsLoading, setDnsLoading] = useState(false);

  const [dataSaver, setDataSaver] = useState<DataSaverConfig>({
    metered: false,
    adblockDns: false,
    pauseBackgroundHogs: false,
  });
  const [savedMb, setSavedMb] = useState(42.6);
  const [dataCapGb, setDataCapGb] = useState(20);

  const [restoring, setRestoring] = useState(false);
  const [installerOpen, setInstallerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const pushToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const pushEvent = useCallback((type: WatchdogEvent['type'], message: string) => {
    setEvents((prev) => [{ id: String(Date.now()), time: nowTime(), type, message }, ...prev].slice(0, 25));
  }, []);

  // Poll live network status every 2.5s
  useEffect(() => {
    let mounted = true;
    const poll = async () => {
      const s = await bridge.getNetworkStatus();
      if (!mounted) return;
      setStatus(s);
      setPingHistory((prev) => [...prev.slice(-19), s.pingMs]);
      if (dataSaver.metered || dataSaver.adblockDns || dataSaver.pauseBackgroundHogs) {
        setSavedMb((mb) => mb + 0.4);
      }
    };
    poll();
    const id = setInterval(poll, 2500);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [dataSaver]);

  // Initial DNS benchmark
  const handleBenchmarkDns = useCallback(async () => {
    setDnsLoading(true);
    const list = await bridge.benchmarkDns();
    setDnsProviders(list);
    setDnsLoading(false);
  }, []);

  useEffect(() => {
    handleBenchmarkDns();
  }, [handleBenchmarkDns]);

  const handleToggleTurbo = async () => {
    setTurboLoading(true);
    const next = !turboActive;
    await bridge.applyTurboBoost(next);
    setTurboActive(next);
    setTurboLoading(false);
    pushEvent('boost', next ? 'Turbo Boost activé : TCP/IP optimisé & anti-veille NIC.' : 'Turbo Boost désactivé.');
    pushToast(next ? '⚡ Turbo Boost activé !' : 'Turbo Boost désactivé');
  };

  const handleRunSos = async () => {
    setSosLoading(true);
    setSosSteps(null);
    const res = await bridge.runSosHeal();
    setSosSteps(res.steps);
    setSosLoading(false);
    pushEvent('heal', 'Réanimation SOS terminée : DNS vidé, IP renouvelée & carte Wi-Fi relancée.');
    pushToast('🩺 Wi-Fi réanimé avec succès !');
  };

  const handleApplyDns = async (provider: DnsProvider) => {
    await bridge.applyDns(provider.primary, provider.secondary);
    setActiveDnsId(provider.id);
    pushEvent('boost', `DNS basculé sur ${provider.name} (${provider.primary}).`);
    pushToast(`🌐 DNS ${provider.name} appliqué !`);
  };

  const handleResetDns = async () => {
    await bridge.applyDns(null, null);
    setActiveDnsId('dhcp');
    pushEvent('info', 'DNS réinitialisé en mode automatique (DHCP).');
    pushToast('DNS remis en automatique (DHCP)');
  };

  const handleUpdateDataSaver = async (next: DataSaverConfig) => {
    setDataSaver(next);
    await bridge.setDataSaver(next);
    pushEvent('info', 'Paramètres Économiseur de Données mis à jour.');
    pushToast('🍃 Économiseur de données mis à jour');
  };

  const handleRestoreDefaults = async () => {
    setRestoring(true);
    await bridge.restoreDefaults();
    setTurboActive(false);
    setDataSaver({ metered: false, adblockDns: false, pauseBackgroundHogs: false });
    setActiveDnsId('dhcp');
    setRestoring(false);
    pushEvent('warning', 'Paramètres réseau Windows restaurés par défaut.');
    pushToast('Paramètres Windows restaurés par défaut');
  };

  const dataSaverActive = dataSaver.metered || dataSaver.adblockDns || dataSaver.pauseBackgroundHogs;

  return (
    <div className="min-h-screen flex flex-col">
      <TitleBar
        status={status}
        turboActive={turboActive}
        onOpenInstaller={() => setInstallerOpen(true)}
      />

      <div className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 flex flex-col md:flex-row gap-5">
        {/* Sidebar Navigation */}
        <aside className="md:w-60 shrink-0 flex md:flex-col gap-2.5 overflow-x-auto pb-1 md:pb-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`nb-btn px-4 py-3 text-sm font-bold flex items-center gap-2.5 shrink-0 text-left ${
                  active ? item.color : 'bg-white text-[#141414]'
                }`}
              >
                <Icon className="w-4 h-4 stroke-[2.5] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Panel */}
        <main className="flex-1 min-w-0">
          {activeTab === 'dashboard' && (
            <DashboardTab
              status={status}
              pingHistory={pingHistory}
              turboActive={turboActive}
              turboLoading={turboLoading}
              onToggleTurbo={handleToggleTurbo}
              sosLoading={sosLoading}
              sosSteps={sosSteps}
              onRunSos={handleRunSos}
              watchdogEnabled={watchdogEnabled}
              dataSaverActive={dataSaverActive}
            />
          )}

          {activeTab === 'watchdog' && (
            <WatchdogTab
              enabled={watchdogEnabled}
              onToggle={() => {
                const next = !watchdogEnabled;
                setWatchdogEnabled(next);
                pushEvent('info', next ? 'Watchdog activé.' : 'Watchdog mis en pause.');
              }}
              antiSleepNic={antiSleepNic}
              onToggleAntiSleep={() => {
                const next = !antiSleepNic;
                setAntiSleepNic(next);
                pushEvent('boost', next ? 'Anti-veille carte Wi-Fi activé.' : 'Anti-veille carte Wi-Fi désactivé.');
              }}
              events={events}
              onTestHeal={handleRunSos}
            />
          )}

          {activeTab === 'dns' && (
            <DnsTab
              providers={dnsProviders}
              activeDnsId={activeDnsId}
              loading={dnsLoading}
              onBenchmark={handleBenchmarkDns}
              onApplyDns={handleApplyDns}
              onResetDns={handleResetDns}
            />
          )}

          {activeTab === 'datasaver' && (
            <DataSaverTab
              config={dataSaver}
              savedMb={savedMb}
              dataCapGb={dataCapGb}
              onChangeDataCap={setDataCapGb}
              onUpdateConfig={handleUpdateDataSaver}
            />
          )}

          {activeTab === 'diagnostics' && (
            <DiagnosticsTab
              status={status}
              onRestoreDefaults={handleRestoreDefaults}
              restoring={restoring}
            />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 nb-card-sm px-4 py-3 bg-[#141414] text-[#C8FF2E] text-xs font-bold">
          {toast}
        </div>
      )}

      {/* Interactive .exe Installer Showcase Modal */}
      <InstallerPreviewModal
        open={installerOpen}
        onClose={() => setInstallerOpen(false)}
      />
    </div>
  );
}
