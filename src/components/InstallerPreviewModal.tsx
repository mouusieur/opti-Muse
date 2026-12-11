import { useEffect, useState } from 'react';
import { CheckCircle2, Download, FolderOpen, Rocket, ShieldCheck, X, Zap } from 'lucide-react';

interface InstallerPreviewModalProps {
  open: boolean;
  onClose: () => void;
}

export function InstallerPreviewModal({ open, onClose }: InstallerPreviewModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [progress, setProgress] = useState(0);
  const [optStartup, setOptStartup] = useState(true);
  const [optDesktop, setOptDesktop] = useState(true);
  const [optDriverTweaks, setOptDriverTweaks] = useState(true);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setProgress(0);
    }
  }, [open]);

  useEffect(() => {
    if (step !== 3) return;
    setProgress(8);
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => setStep(4), 300);
          return 100;
        }
        return Math.min(100, prev + Math.floor(10 + Math.random() * 18));
      });
    }, 260);
    return () => clearInterval(timer);
  }, [step]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#141414]/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="nb-card bg-[#FFFBF0] w-full max-w-2xl overflow-hidden">
        {/* Installer Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#141414] text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-xl bg-[#C8FF2E] text-[#141414] flex items-center justify-center">
              <Zap className="w-4 h-4 fill-[#141414]" />
            </div>
            <span className="font-mono-tech text-xs font-bold">
              opti-Muse-Setup-1.0.0.exe — Installateur Windows x64
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-[#FF5D5D] text-white flex items-center justify-center hover:opacity-90"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 sm:grid-cols-12">
          {/* Left Neo-Brutalist Sidebar */}
          <div className="sm:col-span-4 bg-[#3B5BFF] text-white p-5 border-b-[2.5px] sm:border-b-0 sm:border-r-[2.5px] border-[#141414] flex flex-col justify-between">
            <div>
              <span className="nb-pill px-2.5 py-0.5 bg-[#C8FF2E] text-[#141414] text-[10px] font-bold uppercase">
                NSIS Custom
              </span>
              <h3 className="text-2xl font-bold mt-3 leading-tight">opti-Muse</h3>
              <p className="text-xs text-white/85 mt-1.5 font-medium">
                Assistant d'installation rapide, propre et sans bloatware.
              </p>
            </div>

            <div className="mt-6 space-y-2 text-xs font-bold">
              {[
                { n: 1, label: 'Bienvenue' },
                { n: 2, label: 'Options' },
                { n: 3, label: 'Installation' },
                { n: 4, label: 'Prêt !' },
              ].map((s) => (
                <div
                  key={s.n}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border-2 border-[#141414] ${
                    step === s.n
                      ? 'bg-[#C8FF2E] text-[#141414]'
                      : step > s.n
                      ? 'bg-white/20 text-white'
                      : 'bg-transparent text-white/60 border-white/25'
                  }`}
                >
                  <span className="font-mono-tech">{s.n}.</span>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Content */}
          <div className="sm:col-span-8 p-6 flex flex-col justify-between min-h-[340px]">
            {step === 1 && (
              <div>
                <h4 className="text-2xl font-bold">Bienvenue dans opti-Muse !</h4>
                <p className="text-sm font-medium text-[#141414]/80 mt-2">
                  Prêt à dire adieu aux bugs Wi-Fi, aux cartes réseau qui décrochent et aux gigas gaspillés ?
                </p>
                <div className="mt-4 space-y-2.5 text-xs font-bold">
                  <div className="p-3 rounded-xl border-2 border-[#141414] bg-white flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-[#3B5BFF] shrink-0" />
                    Privilèges Administrateur Windows pour les optimisations netsh & PowerShell
                  </div>
                  <div className="p-3 rounded-xl border-2 border-[#141414] bg-white flex items-center gap-2.5">
                    <Download className="w-4 h-4 text-[#3B5BFF] shrink-0" />
                    Poids léger • 100% réversible • Zéro pub
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h4 className="text-xl font-bold">Options d'installation</h4>
                <div className="mt-3 p-3 rounded-xl border-2 border-[#141414] bg-white flex items-center justify-between text-xs font-mono-tech font-bold">
                  <span className="flex items-center gap-2 truncate">
                    <FolderOpen className="w-4 h-4 text-[#3B5BFF]" />
                    C:\Program Files\opti-Muse
                  </span>
                </div>

                <div className="mt-4 space-y-2.5 text-xs font-bold">
                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border-2 border-[#141414] bg-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={optStartup}
                      onChange={(e) => setOptStartup(e.target.checked)}
                      className="w-4 h-4 accent-[#3B5BFF]"
                    />
                    Lancer le Watchdog Anti-Déconnexion au démarrage de Windows
                  </label>
                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border-2 border-[#141414] bg-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={optDesktop}
                      onChange={(e) => setOptDesktop(e.target.checked)}
                      className="w-4 h-4 accent-[#3B5BFF]"
                    />
                    Créer un raccourci sur le Bureau
                  </label>
                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl border-2 border-[#141414] bg-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={optDriverTweaks}
                      onChange={(e) => setOptDriverTweaks(e.target.checked)}
                      className="w-4 h-4 accent-[#3B5BFF]"
                    />
                    Vider le cache DNS immédiatement après l'installation
                  </label>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="my-auto">
                <h4 className="text-xl font-bold">Installation de opti-Muse...</h4>
                <p className="text-xs font-medium text-[#141414]/75 mt-1">
                  Extraction du moteur réseau, configuration du Watchdog et création des raccourcis.
                </p>

                <div className="mt-5 h-7 rounded-2xl border-[2.5px] border-[#141414] bg-white overflow-hidden p-1">
                  <div
                    className="h-full rounded-xl bg-[#C8FF2E] border-r-2 border-[#141414] transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono-tech text-xs font-bold mt-2">
                  <span>
                    {progress < 40
                      ? 'Copie des fichiers...'
                      : progress < 80
                      ? 'Configuration service Watchdog...'
                      : 'Finalisation & Flush DNS...'}
                  </span>
                  <span>{progress}%</span>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="my-auto text-center">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-[#C8FF2E] border-[2.5px] border-[#141414] shadow-[4px_4px_0px_#141414] flex items-center justify-center">
                  <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
                </div>
                <h4 className="text-2xl font-bold mt-4">Installation réussie !</h4>
                <p className="text-sm font-medium text-[#141414]/80 mt-1">
                  opti-Muse est prêt à booster ton Wi-Fi et protéger ta connexion.
                </p>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="mt-6 flex items-center justify-end gap-2.5">
              {step === 1 && (
                <button
                  onClick={() => setStep(2)}
                  className="nb-btn px-5 py-2.5 bg-[#C8FF2E] font-bold text-sm"
                >
                  Suivant →
                </button>
              )}
              {step === 2 && (
                <>
                  <button
                    onClick={() => setStep(1)}
                    className="nb-btn px-4 py-2.5 bg-white font-bold text-sm"
                  >
                    Retour
                  </button>
                  <button
                    onClick={() => setStep(3)}
                    className="nb-btn px-5 py-2.5 bg-[#3B5BFF] text-white font-bold text-sm"
                  >
                    Installer maintenant
                  </button>
                </>
              )}
              {step === 4 && (
                <button
                  onClick={onClose}
                  className="nb-btn px-6 py-2.5 bg-[#C8FF2E] font-bold text-sm flex items-center gap-2"
                >
                  <Rocket className="w-4 h-4" />
                  Lancer opti-Muse
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
