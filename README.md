# ⚡ opti-Muse

**Votre réseau, enfin stable.**
opti-Muse est une application Windows (.exe) qui **répare votre Wi-Fi**, **booste votre connexion** et **économise vos données** — dans une interface neo-brutalist arrondi inspirée d'Hermes Agent & Cursor.

> Wi-Fi qui bug, déconnexions sans raison, « la carte qui pète un plomb », sites qui ne chargent plus… opti-Muse diagnostique, explique et corrige.

---

## 🎯 Ce que fait opti-Muse

| Module | Détails |
| --- | --- |
| **🏠 Accueil** | Score de santé réseau /100, latence en direct (sparkline), débit, IP publique, journal temps réel, actions rapides. |
| **🩺 Diagnostic** | **13 vérifications** : liaison, DHCP (169.254), passerelle, Internet, DNS, signal, congestion de canal, économie d'énergie Wi-Fi, pilote, profil réseau, MTU, proxy parasite, auto-étalage TCP. Chaque défaut = une correction en 1 clic. |
| **🚀 Boost** | Optimisations séquentielles avec console live : cache DNS, DNS le plus rapide (test réel de 5 résolveurs), tuning TCP (auto-étalage + CTCP + RSS), coupure de l'économie d'énergie Wi-Fi (**cause n°1 des déconnexions**), MTU optimal (recherche binaire PMTU), profil privé, proxies parasites, LLMNR, renouvellement DHCP, réassociation Wi-Fi, service WlanSvc, carte réseau, **réparation profonde Winsock/TCP-IP** (avec confirmation + reboot). |
| **📶 Wi-Fi** | Scan des réseaux voisins (parsing multilingue FR/EN), **recommandation de canal** (2.4 : 1/6/11 · 5 GHz : 36→161) avec score d'interférence, réassociation en 1 clic, conseils bande/largeur. |
| **📉 Données** | Conso ↑↓ en direct (intégration des compteurs Windows), totaux de session, **Mode Économie** (Wi-Fi en *cost=fixed*, transfert P2P des mises à jour coupé, apps d'arrière-plan suspendues), 6 gestes d'économie avec liens directs `ms-settings:`. |
| **⚙️ Surveillance** | Ping passerelle + Internet en continu, détection online/offline, **auto-réparation en escalade** (DNS → réassociation Wi-Fi → redémarrage de carte), historique exportable. |
| **🧰 Réglages** | Thème Encre/Papier, surveillance paramétrable, démarrage Windows, mode admin (UAC), restauration DNS d'origine, **export de rapport** (.txt/.json). |

**Promesses techniques**
- 100 % **local** : aucune donnée envoyée, aucun compte, aucun traqueur.
- Installation **par utilisateur** (pas d'admin requis), désinstallation en un clic (Apps & Windows).
- Chaque écriture système est **journalisée**, annoncée, et la plupart sont réversibles.
- Mode **démo intégré** : l'UI fonctionne aussi hors Windows (simulation) — idéal pour l'aperçu.

---

## 📦 Installateur

`dist/opti-Muse-Setup.exe` — **un seul fichier .exe** (≈ 117 Mo) qui *est* à la fois
l'installateur et l'application : premier lancement sans `native/` à côté → mode
installation ; une fois installé, le même exécutable détecte son moteur → mode application.

Écran d'accueil avec visuel de marque, options (dossier, raccourcis, démarrage Windows),
progression par étapes avec confettis de succès, détection de mise à jour, gestion d'erreur
« opti-Muse est peut-être encore ouvert ».

- Copie par utilisateur dans `%LOCALAPPDATA%\Programs\opti-Muse` (sans UAC)
- Raccourcis bureau + menu Démarrer (+ option « lancer avec Windows »)
- Inscription **Apps & fonctionnalités** (UninstallString → `opti-Muse.exe --uninstall`)
- Icône + métadonnées de version appliquées à l'exe (`scripts/pe-brand.mjs`, pur JS)

**Désinstallation** : Paramètres Windows → opti-Muse → Désinstaller (ou `opti-Muse.exe --uninstall`).

---

## 🧠 X10 — les 10 pistes / idées poussées (recherche incluse)

1. **Anti-déconnexion « power-save killer »** — désactive `PnPCapabilities` + `powercfg` sous-groupe *Wireless Adapter Settings → Power Saving Mode = Maximum Performance* (AC & DC) + `DeviceSleepOnDisconnect`. *Recherche confirmée : c'est la cause n°1 des déconnexions aléatoires Win10/11.*
2. **DNS Bench intégré** — probe UDP réelle (pas ICMP) de Cloudflare/Google/Quad9/AdGuard/OpenDNS, applique le gagnant + backup/restore du DNS d'origine. Les sites « qui ne chargent plus » sont souvent juste un DNS mort.
3. **MTU hunter** — recherche binaire du plus gros paquet non fragmenté (`ping -f -l`), corrige l'interface : moins de fragmentation, de « pages blanches » et de tunnels TLS qui échouent.
4. **Canal & voisinage** — scan BSSID, score d'interférence pondulé par le signal, recommandation canal 1/6/11 (2.4) ou 36-161 (5 GHz) *pour le routeur* (le client ne peut pas choisir le canal de l'AP — on donne donc la bonne consigne + le meilleur choix).
5. **Auto-réparateur en escalade** — 3 pings ratés → flush DNS → réassociation Wi-Fi → redémarrage de carte, avec cooldown et journal. Le Wi-Fi se répare tout seul pendant que vous travaillez.
6. **TCP/Winsock tuning** — auto-étalage `normal`, congestion `CTCP`, RSS, + réparation profonde `winsock reset` / `int ip reset` (avec confirmation rouge + reboot différé).
7. **Mode Économie** — `cost=fixed` sur le profil Wi-Fi (données limitées côté Windows), politique `DeliveryOptimization DODownloadMode=0` (stop P2P updates), `GlobalUserDisabled` pour les apps d'arrière-plan, + liens `ms-settings:datausage` pour chasser les applications gourmandes.
8. **Proxy parasite hunter** — `netsh winhttp show proxy` + clé WinINET : un proxy oublié est la cause silencieuse de « tout est bloqué ».
9. **Score de santé /100** — agrège les13 checks en un score compréhensible (gamification douce : vert → ambre → rouge + badge de pannes dans la sidebar).
10. **Rapport de support en1 clic** — export .txt/.json avec score, config, journal : à coller dans un ticket ou à envoyer à un pro.

*Bonus :* thème Encre/Papier, tray avec surveillance, élévation UAC en un clic, mode démo complet.

---

## 🛠️ Développement

Stack : **Bun + WebView2** (bun-webview2) côté native, renderer vanilla bundlé par esbuild.
Aucun Electron, aucun NSIS, aucune dépendance hors npm/pypi.

```bash
npm install
npm run build        # bundle renderer + génère src/main/embeds.js (UI + binaires embarqués)
npm run preview      # aperçu UI en navigateur (mode démo) → http://localhost:4173
npm start            # lance l'app (Windows : fenêtre WebView2 ; ailleurs : mode headless)
npm run smoke        # tests jsdom : 7 vues + diagnostic + flux installateur

# Packaging Windows (cross-compile depuis Linux/macOS/Windows)
npm run dist:win     # → dist/opti-Muse-Setup.exe (bun build --compile + branding PE)
```

Le build de la cible Windows utilise le runtime Bun téléchargé une fois puis mis en cache
(`~/.bun/install/cache/bun-windows-x64-*`) — **pas de connexion GitHub requise** après le
premier téléchargement (provenant du registre npm).

### Structure
```
src/main/        cœur applicatif (réseau Windows : netsh/PowerShell/ping/DNS UDP) +
                 entrypoint Bun (modes app / installateur / --uninstall) + routeur IPC
src/renderer/    UI vanilla + design system neo-brutalist (esbuild) + bridge bun-webview2
installer/ui/    écrans de l'installateur (servis par le même exe en mode setup)
assets/          icône (.png/.ico) & visuel de marque
scripts/         build, embeds, branding PE, serveur d'aperçu, smoke tests
dist/            artefacts (renderer + opti-Muse-Setup.exe)
```

### Notes Windows
- **Prérequis** : Windows 10/11 avec le runtime **WebView2** (préinstallé sous Win11 et
  partout où Edge est présent). Sinon, opti-Muse affiche un message et ouvre le lien
  d'installation officiel.
- Les commandes système passent par `powershell.exe -NoProfile` (objets JSON → **non localisés**) et `cmd /c` pour netsh/ping avec **parsing multilingue FR/EN**.
- L'élévation admin relance l'app via UAC (`Start-Process -Verb RunAs`) puis libère le verrou d'instance unique.
- SmartScreen : l'app n'est pas signée (coût de certificat) — au premier lancement Windows affichera « Informateur de l'application inconnue » → *Plus d'informations → Exécuter quand même*.
- Instance unique via verrou `%APPDATA%\opti-Muse\instance.lock` (pid) ; le second
  lancement de la fenêtre échouerait de toute façon (partage du profil WebView2).

**License : MIT** — fait avec ⚡ pour tous les gens dont le Wi-Fi casse les couilles.
