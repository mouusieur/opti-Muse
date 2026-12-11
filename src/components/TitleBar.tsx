import { Download, Minus, Square, Wifi, WifiOff, X, Zap } from 'lucide-react';
import { bridge } from '../services/bridge';
import type { NetworkStatus } from '../types/network';

interface TitleBarProps {
  status: NetworkStatus | null;
  turboActive: boolean;
  onOpenInstaller: () => void;
}

export function TitleBar({ status, turboActive, onOpenInstaller }: TitleBarProps) {
  const isOnline = status?.online ?? true;

  return (
    <header className="drag-region flex items-center justify-between gap-3 px-4 py-3 bg-[#FFFBF0] border-b-[2.5px] border-[#141414]">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[#C8FF2E] border-[2.5px] border-[#141414] shadow-[3px_3px_0px_#141414] flex items-center justify-center">
          <Zap className="w-5 h-5 stroke-[2.6] text-[#141414] fill-[#141414]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight leading-none">opti-Muse</h1>
            <span className="nb-pill px-2 py-0.5 text-[11px] font-bold bg-[#FFD84D] uppercase tracking-wider">
              v1.0 .EXE
            </span>
            {turboActive && (
              <span className="nb-pill px-2 py-0.5 text-[11px] font-bold bg-[#C8FF2E] uppercase tracking-wider">
                TURBO ON
              </span>
            )}
          </div>
          <p className="text-xs font-medium text-[#141414]/70 mt-0.5">
            Anti-Bug Wi-Fi • Boost Connexion • Éco Data
          </p>
        </div>
      </div>

      <div className="no-drag flex items-center gap-2.5">
        <div
          className={`nb-pill px-3 py-1.5 flex items-center gap-2 text-xs font-bold ${
            isOnline ? 'bg-[#C8FF2E]' : 'bg-[#FF5D5D] text-white'
          }`}
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5 stroke-[2.5]" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{status?.ssid || 'Wi-Fi'}</span>
          <span className="font-mono-tech">{status ? `${status.pingMs}ms` : '--'}</span>
        </div>

        <button
          onClick={onOpenInstaller}
          className="nb-btn px-3 py-1.5 bg-[#3B5BFF] text-white text-xs font-bold flex items-center gap-1.5"
          title="Aperçu de l'installateur Windows .exe"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span className="hidden md:inline">Installateur .exe</span>
        </button>

        {bridge.isDesktopApp() && (
          <div className="flex items-center gap-1.5 ml-1">
            <button
              onClick={() => bridge.windowControl('minimize')}
              className="w-8 h-8 rounded-xl border-2 border-[#141414] bg-white hover:bg-[#FFD84D] flex items-center justify-center"
              aria-label="Réduire"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={() => bridge.windowControl('maximize')}
              className="w-8 h-8 rounded-xl border-2 border-[#141414] bg-white hover:bg-[#C8FF2E] flex items-center justify-center"
              aria-label="Agrandir"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => bridge.windowControl('close')}
              className="w-8 h-8 rounded-xl border-2 border-[#141414] bg-[#FF5D5D] text-white hover:bg-[#ff3f3f] flex items-center justify-center"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
