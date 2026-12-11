import { Ban, Database, Leaf, Shield, Sliders, Wifi } from 'lucide-react';
import type { DataSaverConfig } from '../types/network';

interface DataSaverTabProps {
  config: DataSaverConfig;
  savedMb: number;
  dataCapGb: number;
  onChangeDataCap: (gb: number) => void;
  onUpdateConfig: (next: DataSaverConfig) => void;
}

export function DataSaverTab({
  config,
  savedMb,
  dataCapGb,
  onChangeDataCap,
  onUpdateConfig,
}: DataSaverTabProps) {
  const activeCount = [config.metered, config.adblockDns, config.pauseBackgroundHogs].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="nb-card p-6 bg-[#FFD84D] flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-xl">
          <span className="nb-pill px-3 py-1 text-xs font-bold bg-[#141414] text-[#FFD84D] uppercase inline-flex items-center gap-1.5">
            <Leaf className="w-3.5 h-3.5" />
            Économiseur de Données 4G/5G & Wi-Fi
          </span>
          <h2 className="text-2xl font-bold mt-2.5">
            Stop au gaspillage silencieux de tes gigas !
          </h2>
          <p className="text-sm font-medium text-[#141414]/85 mt-1">
            Idéal en partage de connexion 4G/5G ou sur une petite connexion : bloque Windows Update, OneDrive, pubs et télémétrie en arrière-plan.
          </p>
        </div>

        <div className="nb-card-sm bg-white px-5 py-3.5 text-center">
          <div className="text-[11px] font-bold uppercase text-[#141414]/70">
            Économisés cette session
          </div>
          <div className="font-mono-tech text-3xl font-extrabold text-[#3B5BFF] mt-0.5">
            {savedMb.toFixed(1)} <span className="text-base">Mo</span>
          </div>
          <div className="text-[11px] font-bold text-[#141414]/70">
            {activeCount}/3 boucliers actifs
          </div>
        </div>
      </div>

      {/* 3 Core Data Saver Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`nb-card-sm p-5 flex flex-col justify-between ${config.metered ? 'bg-[#C8FF2E]' : 'bg-white'}`}>
          <div>
            <Wifi className="w-6 h-6 stroke-[2.5] mb-2" />
            <h3 className="font-bold text-base">Connexion Limitée Windows</h3>
            <p className="text-xs font-medium text-[#141414]/80 mt-1">
              Active le mode « Metered Connection » : empêche Windows Update, Microsoft Store et OneDrive de télécharger des Go en douce.
            </p>
          </div>
          <button
            onClick={() => onUpdateConfig({ ...config, metered: !config.metered })}
            className={`nb-btn mt-4 py-2.5 px-4 text-xs font-bold ${
              config.metered ? 'bg-[#141414] text-[#C8FF2E]' : 'bg-[#FFFBF0]'
            }`}
          >
            {config.metered ? '✓ Activé (Gigas protégés)' : 'Activer Mode Limité'}
          </button>
        </div>

        <div className={`nb-card-sm p-5 flex flex-col justify-between ${config.adblockDns ? 'bg-[#C8FF2E]' : 'bg-white'}`}>
          <div>
            <Shield className="w-6 h-6 stroke-[2.5] mb-2" />
            <h3 className="font-bold text-base">DNS Anti-Pub & Trackers</h3>
            <p className="text-xs font-medium text-[#141414]/80 mt-1">
              Bascule sur AdGuard DNS (94.140.14.14) pour couper jusqu'à 30% de données gaspillées par les pubs vidéo et trackers web.
            </p>
          </div>
          <button
            onClick={() => onUpdateConfig({ ...config, adblockDns: !config.adblockDns })}
            className={`nb-btn mt-4 py-2.5 px-4 text-xs font-bold ${
              config.adblockDns ? 'bg-[#141414] text-[#C8FF2E]' : 'bg-[#FFFBF0]'
            }`}
          >
            {config.adblockDns ? '✓ Anti-Pub DNS Actif' : 'Activer Anti-Pub DNS'}
          </button>
        </div>

        <div className={`nb-card-sm p-5 flex flex-col justify-between ${config.pauseBackgroundHogs ? 'bg-[#C8FF2E]' : 'bg-white'}`}>
          <div>
            <Ban className="w-6 h-6 stroke-[2.5] mb-2" />
            <h3 className="font-bold text-base">Coupe-Gourmands Windows</h3>
            <p className="text-xs font-medium text-[#141414]/80 mt-1">
              Met en pause les services gourmands en arrière-plan : Delivery Optimization (DoSvc), BITS et Télémétrie (DiagTrack).
            </p>
          </div>
          <button
            onClick={() =>
              onUpdateConfig({ ...config, pauseBackgroundHogs: !config.pauseBackgroundHogs })
            }
            className={`nb-btn mt-4 py-2.5 px-4 text-xs font-bold ${
              config.pauseBackgroundHogs ? 'bg-[#141414] text-[#C8FF2E]' : 'bg-[#FFFBF0]'
            }`}
          >
            {config.pauseBackgroundHogs ? '✓ Services en pause' : 'Mettre en pause'}
          </button>
        </div>
      </div>

      {/* Data Cap Alert Slider */}
      <div className="nb-card p-5 bg-white">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 font-bold text-base">
            <Sliders className="w-5 h-5 text-[#3B5BFF]" />
            Alerte Plafond Data (Partage de connexion)
          </div>
          <span className="nb-pill px-3 py-1 bg-[#FFD84D] font-mono-tech text-xs font-bold flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5" />
            Limite : {dataCapGb} Go / mois
          </span>
        </div>
        <input
          type="range"
          min={2}
          max={100}
          step={2}
          value={dataCapGb}
          onChange={(e) => onChangeDataCap(Number(e.target.value))}
          className="w-full mt-4 accent-[#3B5BFF] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] font-mono-tech font-bold text-[#141414]/60 mt-1">
          <span>2 Go</span>
          <span>25 Go</span>
          <span>50 Go</span>
          <span>100 Go</span>
        </div>
      </div>
    </div>
  );
}
