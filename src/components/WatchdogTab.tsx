import { BellRing, Cpu, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { WatchdogEvent } from '../types/network';

interface WatchdogTabProps {
  enabled: boolean;
  onToggle: () => void;
  antiSleepNic: boolean;
  onToggleAntiSleep: () => void;
  events: WatchdogEvent[];
  onTestHeal: () => void;
}

export function WatchdogTab({
  enabled,
  onToggle,
  antiSleepNic,
  onToggleAntiSleep,
  events,
  onTestHeal,
}: WatchdogTabProps) {
  return (
    <div className="space-y-5">
      <div className="nb-card p-6 bg-[#C4B5FD]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <span className="nb-pill px-3 py-1 text-xs font-bold bg-[#141414] text-white uppercase">
              Anti-Déconnexion Automatique
            </span>
            <h2 className="text-2xl font-bold mt-2.5">
              Watchdog Wi-Fi — Fini les coupures aléatoires
            </h2>
            <p className="text-sm font-medium text-[#141414]/85 mt-1">
              Surveille ta connexion toutes les 3 secondes. Dès que le Wi-Fi décroche ou que la carte plante, opti-Muse reconnecte automatiquement en arrière-plan.
            </p>
          </div>

          <button
            onClick={onToggle}
            className={`nb-btn px-6 py-3.5 font-bold text-sm flex items-center gap-2 ${
              enabled ? 'bg-[#C8FF2E] text-[#141414]' : 'bg-white text-[#141414]'
            }`}
          >
            {enabled ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
            {enabled ? 'Watchdog ACTIF' : 'Activer Watchdog'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="nb-card-sm p-5 bg-white flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 font-bold text-base">
              <Cpu className="w-5 h-5 text-[#3B5BFF]" />
              Tueur de Mise en Veille Carte Wi-Fi
            </div>
            <p className="text-xs font-medium text-[#141414]/75 mt-1.5">
              Empêche Windows d'éteindre ta carte réseau pour « économiser l'énergie » — la cause n°1 des déconnexions sans raison sur PC portable.
            </p>
          </div>
          <button
            onClick={onToggleAntiSleep}
            className={`nb-btn mt-4 py-2.5 px-4 text-xs font-bold ${
              antiSleepNic ? 'bg-[#C8FF2E]' : 'bg-[#FFFBF0]'
            }`}
          >
            {antiSleepNic ? '✓ Mise en veille désactivée (Recommandé)' : 'Désactiver la mise en veille NIC'}
          </button>
        </div>

        <div className="nb-card-sm p-5 bg-white flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 font-bold text-base">
              <RefreshCw className="w-5 h-5 text-[#FF5D5D]" />
              Simuler / Tester une Réparation Auto
            </div>
            <p className="text-xs font-medium text-[#141414]/75 mt-1.5">
              Lance un cycle complet de vérification et de rafraîchissement de la carte réseau pour vérifier que l'auto-heal répond instantanément.
            </p>
          </div>
          <button
            onClick={onTestHeal}
            className="nb-btn mt-4 py-2.5 px-4 text-xs font-bold bg-[#3B5BFF] text-white"
          >
            Tester l'Auto-Heal maintenant
          </button>
        </div>
      </div>

      {/* Live Watchdog Log */}
      <div className="nb-card p-5 bg-white">
        <div className="flex items-center gap-2 font-bold text-base mb-3">
          <BellRing className="w-5 h-5 text-[#3B5BFF]" />
          Journal d'activité en temps réel
        </div>
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border-2 border-[#141414] bg-[#FFFBF0] text-xs font-bold"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-2.5 h-2.5 rounded-full border border-[#141414] ${
                    ev.type === 'boost'
                      ? 'bg-[#C8FF2E]'
                      : ev.type === 'heal'
                      ? 'bg-[#3B5BFF]'
                      : ev.type === 'warning'
                      ? 'bg-[#FF5D5D]'
                      : 'bg-[#FFD84D]'
                  }`}
                />
                <span>{ev.message}</span>
              </div>
              <span className="font-mono-tech text-[#141414]/60 shrink-0">{ev.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
