import { Activity, CheckCircle2, Flame, Gauge, LifeBuoy, Radio, ShieldCheck, Wifi, Zap } from 'lucide-react';
import type { NetworkStatus, SosHealStep } from '../types/network';

interface DashboardTabProps {
  status: NetworkStatus | null;
  pingHistory: number[];
  turboActive: boolean;
  turboLoading: boolean;
  onToggleTurbo: () => void;
  sosLoading: boolean;
  sosSteps: SosHealStep[] | null;
  onRunSos: () => void;
  watchdogEnabled: boolean;
  dataSaverActive: boolean;
}

export function DashboardTab({
  status,
  pingHistory,
  turboActive,
  turboLoading,
  onToggleTurbo,
  sosLoading,
  sosSteps,
  onRunSos,
  watchdogEnabled,
  dataSaverActive,
}: DashboardTabProps) {
  const maxPing = Math.max(60, ...pingHistory);

  return (
    <div className="space-y-5">
      {/* Hero Action Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Giant Turbo Boost Card */}
        <div
          className={`lg:col-span-7 nb-card p-6 transition-colors ${
            turboActive ? 'bg-[#C8FF2E]' : 'bg-white'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="nb-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold bg-[#141414] text-white uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 text-[#C8FF2E]" />
                Moteur X10THING
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold mt-3 leading-tight">
                {turboActive ? 'Connexion Boostée au Max !' : 'Booste ton Wi-Fi en 1 clic'}
              </h2>
              <p className="text-sm font-medium text-[#141414]/80 mt-1.5 max-w-md">
                Coupe la mise en veille de la carte Wi-Fi, optimise la pile TCP/IP Windows, supprime le bridage réseau et vide le cache DNS.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={onToggleTurbo}
              disabled={turboLoading}
              className={`nb-btn px-6 py-3.5 text-base font-bold flex items-center gap-2.5 ${
                turboActive
                  ? 'bg-[#141414] text-[#C8FF2E]'
                  : 'bg-[#3B5BFF] text-white'
              }`}
            >
              <Zap className={`w-5 h-5 ${turboLoading ? 'animate-spin' : ''}`} />
              {turboLoading
                ? 'Optimisation en cours...'
                : turboActive
                ? 'Désactiver Turbo Boost'
                : 'ACTIVER TURBO BOOST'}
            </button>

            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="nb-pill px-3 py-1.5 bg-white">
                Anti-Veille NIC : {turboActive ? 'ON' : 'AUTO'}
              </span>
              <span className="nb-pill px-3 py-1.5 bg-white">
                TCP Low-Latency : {turboActive ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>
        </div>

        {/* SOS Panic Repair Card */}
        <div className="lg:col-span-5 nb-card p-6 bg-[#FF5D5D] text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="nb-pill px-3 py-1 text-xs font-bold bg-[#141414] text-[#FFD84D] uppercase">
                Urgence Carte Wi-Fi
              </span>
              <LifeBuoy className="w-6 h-6 stroke-[2.5]" />
            </div>
            <h3 className="text-2xl font-bold mt-3 leading-tight">
              Le Wi-Fi pète un plomb ?
            </h3>
            <p className="text-sm text-white/90 font-medium mt-1">
              Réanimation express en 4 étapes : Flush DNS, renouvellement DHCP, redémarrage carte réseau & reconnexion auto.
            </p>
          </div>

          <button
            onClick={onRunSos}
            disabled={sosLoading}
            className="nb-btn mt-5 w-full py-3.5 px-4 bg-[#FFD84D] text-[#141414] font-bold text-sm flex items-center justify-center gap-2"
          >
            <LifeBuoy className={`w-5 h-5 stroke-[2.5] ${sosLoading ? 'animate-spin' : ''}`} />
            {sosLoading ? 'Réanimation en cours...' : 'SOS — RÉPARER MON WI-FI MAINTENANT'}
          </button>
        </div>
      </div>

      {/* SOS Steps Result Banner */}
      {sosSteps && (
        <div className="nb-card-sm p-4 bg-[#C8FF2E]">
          <div className="flex items-center gap-2 font-bold text-sm mb-2">
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
            Réanimation Wi-Fi terminée avec succès !
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {sosSteps.map((s, idx) => (
              <div
                key={idx}
                className="bg-white border-2 border-[#141414] rounded-xl px-3 py-2 text-xs font-bold flex items-center gap-2"
              >
                <span className="w-5 h-5 rounded-full bg-[#C8FF2E] border-2 border-[#141414] flex items-center justify-center shrink-0">
                  ✓
                </span>
                <span className="truncate">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nb-card-sm p-4 bg-white">
          <div className="flex items-center justify-between text-xs font-bold text-[#141414]/70">
            <span>PING LIVE</span>
            <Activity className="w-4 h-4 text-[#3B5BFF]" />
          </div>
          <div className="font-mono-tech text-3xl font-extrabold mt-2">
            {status?.pingMs ?? '--'}
            <span className="text-base font-bold ml-1">ms</span>
          </div>
          <span className="inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-lg bg-[#C8FF2E] border border-[#141414]">
            {(status?.pingMs ?? 99) < 25 ? 'Ultra Fluide' : 'Correct'}
          </span>
        </div>

        <div className="nb-card-sm p-4 bg-white">
          <div className="flex items-center justify-between text-xs font-bold text-[#141414]/70">
            <span>SIGNAL WI-FI</span>
            <Wifi className="w-4 h-4 text-[#3B5BFF]" />
          </div>
          <div className="font-mono-tech text-3xl font-extrabold mt-2">
            {status?.signal ?? '--'}
            <span className="text-base font-bold ml-0.5">%</span>
          </div>
          <span className="inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-lg bg-[#C4B5FD] border border-[#141414]">
            {status?.band || '5 GHz'} • Canal {status?.channel || 36}
          </span>
        </div>

        <div className="nb-card-sm p-4 bg-white">
          <div className="flex items-center justify-between text-xs font-bold text-[#141414]/70">
            <span>DÉBIT LIEN</span>
            <Gauge className="w-4 h-4 text-[#3B5BFF]" />
          </div>
          <div className="font-mono-tech text-3xl font-extrabold mt-2">
            {status?.rxRate ?? '--'}
            <span className="text-base font-bold ml-1">Mbps</span>
          </div>
          <span className="inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-lg bg-[#FFD84D] border border-[#141414]">
            TX {status?.txRate ?? '--'} Mbps
          </span>
        </div>

        <div className="nb-card-sm p-4 bg-white">
          <div className="flex items-center justify-between text-xs font-bold text-[#141414]/70">
            <span>PROTECTIONS</span>
            <ShieldCheck className="w-4 h-4 text-[#3B5BFF]" />
          </div>
          <div className="mt-2.5 space-y-1.5 text-xs font-bold">
            <div className="flex items-center justify-between">
              <span>Watchdog Anti-Drop</span>
              <span className={`px-2 py-0.5 rounded-md border border-[#141414] ${watchdogEnabled ? 'bg-[#C8FF2E]' : 'bg-gray-200'}`}>
                {watchdogEnabled ? 'ACTIF' : 'OFF'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Éco Données</span>
              <span className={`px-2 py-0.5 rounded-md border border-[#141414] ${dataSaverActive ? 'bg-[#FFD84D]' : 'bg-gray-200'}`}>
                {dataSaverActive ? 'ACTIF' : 'OFF'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Ping Sparkline Radar */}
      <div className="nb-card p-5 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#3B5BFF] stroke-[2.5]" />
            <h3 className="font-bold text-base">Radar de Stabilité & Latence en Direct</h3>
          </div>
          <span className="font-mono-tech text-xs font-bold text-[#141414]/70">
            Carte : {status?.description || 'Adaptateur Wi-Fi'}
          </span>
        </div>

        <div className="h-32 flex items-end gap-1.5 pt-4 px-2 bg-[#FFFBF0] border-2 border-[#141414] rounded-2xl">
          {pingHistory.map((p, idx) => {
            const pct = Math.min(100, Math.max(12, Math.round((p / maxPing) * 100)));
            const barColor =
              p < 22 ? 'bg-[#C8FF2E]' : p < 45 ? 'bg-[#FFD84D]' : 'bg-[#FF5D5D]';
            return (
              <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full group relative">
                <div
                  className={`w-full rounded-t-lg border-2 border-[#141414] transition-all duration-300 ${barColor}`}
                  style={{ height: `${pct}%` }}
                />
                <span className="opacity-0 group-hover:opacity-100 absolute -top-6 bg-[#141414] text-white text-[10px] font-mono-tech px-1.5 py-0.5 rounded pointer-events-none">
                  {p}ms
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
