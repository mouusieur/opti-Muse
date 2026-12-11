import { Check, Globe, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import type { DnsProvider } from '../types/network';

interface DnsTabProps {
  providers: DnsProvider[];
  activeDnsId: string;
  loading: boolean;
  onBenchmark: () => void;
  onApplyDns: (provider: DnsProvider) => void;
  onResetDns: () => void;
}

export function DnsTab({
  providers,
  activeDnsId,
  loading,
  onBenchmark,
  onApplyDns,
  onResetDns,
}: DnsTabProps) {
  return (
    <div className="space-y-5">
      <div className="nb-card p-6 bg-[#3B5BFF] text-white flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-xl">
          <span className="nb-pill px-3 py-1 text-xs font-bold bg-[#C8FF2E] text-[#141414] uppercase">
            Smart DNS Turbo
          </span>
          <h2 className="text-2xl font-bold mt-2.5">
            Trouve & applique le DNS le plus rapide
          </h2>
          <p className="text-sm text-white/90 font-medium mt-1">
            Mesure la latence réelle vers les meilleurs serveurs DNS mondiaux et change tes réglages Windows en 1 clic.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={onBenchmark}
            disabled={loading}
            className="nb-btn px-5 py-3 bg-[#C8FF2E] text-[#141414] font-bold text-sm flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Benchmark...' : 'Tester les DNS'}
          </button>
          <button
            onClick={onResetDns}
            className="nb-btn px-4 py-3 bg-white text-[#141414] font-bold text-sm flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            DHCP Auto
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {providers.map((p, idx) => {
          const isSelected = activeDnsId === p.id;
          const isFastest = idx === 0 && p.latency !== null;
          return (
            <div
              key={p.id}
              className={`nb-card-sm p-5 flex items-center justify-between gap-4 transition-colors ${
                isSelected ? 'bg-[#C8FF2E]' : 'bg-white'
              }`}
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Globe className="w-4 h-4 stroke-[2.5]" />
                  <h3 className="font-bold text-base">{p.name}</h3>
                  {isFastest && (
                    <span className="nb-pill px-2 py-0.5 text-[10px] font-bold bg-[#FFD84D] flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> #1 RAPIDE
                    </span>
                  )}
                </div>
                <p className="font-mono-tech text-xs font-bold text-[#141414]/75 mt-1">
                  {p.primary} • {p.secondary}
                </p>
                <span className="inline-block mt-2 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#FFFBF0] border border-[#141414]">
                  {p.tag}
                </span>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono-tech text-2xl font-extrabold">
                  {p.latency !== null ? `${p.latency}ms` : '--'}
                </div>
                <button
                  onClick={() => onApplyDns(p)}
                  className={`nb-btn mt-2 px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 ml-auto ${
                    isSelected
                      ? 'bg-[#141414] text-[#C8FF2E]'
                      : 'bg-[#3B5BFF] text-white'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Actif
                    </>
                  ) : (
                    'Appliquer'
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
