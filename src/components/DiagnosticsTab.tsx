import { HardDrive, RotateCcw, Terminal, Wrench } from 'lucide-react';
import type { NetworkStatus } from '../types/network';

interface DiagnosticsTabProps {
  status: NetworkStatus | null;
  onRestoreDefaults: () => void;
  restoring: boolean;
}

export function DiagnosticsTab({ status, onRestoreDefaults, restoring }: DiagnosticsTabProps) {
  const rows = [
    { label: 'Interface réseau', value: status?.name || 'Wi-Fi' },
    { label: 'Modèle de carte', value: status?.description || 'Adaptateur Wi-Fi' },
    { label: 'Réseau SSID', value: status?.ssid || 'Non connecté' },
    { label: 'Bande / Canal', value: `${status?.band || '5 GHz'} (Canal ${status?.channel || 36})` },
    { label: 'Débit RX / TX', value: `${status?.rxRate ?? 0} Mbps / ${status?.txRate ?? 0} Mbps` },
    { label: 'Environnement', value: status?.platform === 'win32' ? 'Windows Natif (.exe)' : 'Aperçu Interactif Web' },
  ];

  return (
    <div className="space-y-5">
      <div className="nb-card p-6 bg-white">
        <div className="flex items-center gap-2 font-bold text-xl mb-4">
          <Terminal className="w-5 h-5 text-[#3B5BFF]" />
          Diagnostic Matériel & Pile Réseau
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rows.map((r) => (
            <div
              key={r.label}
              className="p-3.5 rounded-2xl border-2 border-[#141414] bg-[#FFFBF0] flex flex-col"
            >
              <span className="text-[11px] font-bold uppercase text-[#141414]/60">{r.label}</span>
              <span className="font-mono-tech text-sm font-bold mt-1">{r.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="nb-card p-6 bg-[#FFFBF0] flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Wrench className="w-5 h-5 text-[#FF5D5D]" />
            Zone Sécurisée — Rollback 100% Réversible
          </div>
          <p className="text-xs font-medium text-[#141414]/75 mt-1">
            Tu veux revenir aux réglages d'origine de Windows ? Ce bouton réinitialise le DNS en DHCP, rétablit les services Windows et remet la pile TCP par défaut.
          </p>
        </div>

        <button
          onClick={onRestoreDefaults}
          disabled={restoring}
          className="nb-btn px-5 py-3 bg-[#FF5D5D] text-white font-bold text-sm flex items-center gap-2"
        >
          <RotateCcw className={`w-4 h-4 ${restoring ? 'animate-spin' : ''}`} />
          {restoring ? 'Restauration...' : 'Restaurer Windows par défaut'}
        </button>
      </div>

      <div className="nb-card-sm p-4 bg-[#C4B5FD] flex items-center gap-3 text-xs font-bold">
        <HardDrive className="w-5 h-5 shrink-0" />
        <span>
          Build Windows .exe : exécute <code className="font-mono-tech bg-white px-1.5 py-0.5 rounded border border-[#141414]">npm run build:win</code> sur Windows (ou via GitHub Actions) pour générer <code className="font-mono-tech bg-white px-1.5 py-0.5 rounded border border-[#141414]">opti-Muse-Setup-1.0.0.exe</code>.
        </span>
      </div>
    </div>
  );
}
