<p align="center">
  <img src="assets/icon.png" width="120" alt="Logo opti-Muse" />
</p>

<h1 align="center">⚡ opti-Muse</h1>

<p align="center">
  <b>Votre réseau, enfin stable.</b><br>
  Réparez votre Wi-Fi · boostez votre connexion · économisez vos données.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-10%2F11-0078D6?style=flat-square&logo=windows11&logoColor=white" alt="Windows 10/11" />
  <img src="https://img.shields.io/badge/version-1.0.0-C8F751?style=flat-square&labelColor=0D0D12" alt="Version 1.0.0" />
  <img src="https://img.shields.io/badge/t%C3%A9l%C3%A9chargement-56%20Mo-FF6B57?style=flat-square&labelColor=0D0D12" alt="56 Mo" />
  <img src="https://img.shields.io/badge/licence-MIT-9B8CFF?style=flat-square&labelColor=0D0D12" alt="MIT" />
</p>

<p align="center">
  <a href="releases/opti-Muse-Setup-1.0.0.zip?raw=true">
    <img src="https://img.shields.io/badge/%E2%AC%85%EF%B8%8F_T%C3%A9l%C3%A9charger_pour_Windows-C8F751?style=for-the-badge&labelColor=0D0D12&color=C8F751" alt="Télécharger opti-Muse" />
  </a>
</p>

<p align="center">
  <sub><code>releases/opti-Muse-Setup-1.0.0.zip</code> → extraire → double-clic sur <b>opti-Muse-Setup.exe</b></sub>
</p>

---

<p align="center">
  <img src="assets/setup-hero.png" width="100%" alt="opti-Muse — diagnostic, boost, surveillance" />
</p>

---

## 📥 Installation (30 secondes)

1. **Télécharge** le zip via le bouton ci-dessus *(56 Mo)*
2. **Extrais** le fichier `opti-Muse-Setup.exe` *(il est déjà l'installateur ET l'application)*
3. **Double-clic** → écran d'installation → **Installer** → **Lancer** 🎉

> **SmartScreen** ? Windows affiche « L'éditeur est inconnu » → *Plus d'informations* → **Exécuter quand même**.
> (l'application n'est pas signée — un certificat coûterait ~100 €/an)
>
> **Prérequis** : Windows 10/11 avec WebView2 — déjà présent sur Windows 11 et partout où Edge est installé.
> Installation **sans droits admin** dans `%LOCALAPPDATA%\Programs\opti-Muse`.
> Désinstallation : *Paramètres Windows → Applications → opti-Muse*.

---

## 🩹 Si ça ne marche pas

1. **SmartScreen** (« L'éditeur est inconnu ») → *Plus d'informations* → **Exécuter quand même**.
2. Ouvre `win+R` → tape **`%APPDATA%\opti-Muse`** → envoie le fichier **`startup.log`** :
   chaque étape y est tracée (mode, WebView2, fenêtre, erreurs).
3. Réessaie de télécharger le zip si l'archive est corrompue (voir sha256 ci-dessous).

<details>
<summary>sha256 de l'archive (vérification)</summary>

```
7780dd958c952a6d24f6… (vérifie avec : certutil -hashfile opti-Muse-Setup-1.0.0.zip SHA256)
```

</details>

---

## 🎯 Ce que fait opti-Muse

| Page | Ce qu'elle fait |
|:--|:--|
| 🏠 **Accueil** | Score réseau /100, état live, raccourcis, journal des événements |
| 🩺 **Diagnostic** | **13 vérifications** (lien, DHCP, DNS, gateway, latence, jitter, perte, MTU, adaptateur, pilotage, énergie, autotune…) + **correction cliquable item par item** |
| 🚀 **Boost** | Optimisations Windows en un clic : veille adaptateur désactivée, plan d'alimentation haute performance, autotuning TCP, RSS, LLMNR, NetBIOS, cache DNS, winsock… (avec mode sans admin + relance UAC) |
| ⚡ **Vitesse** | Test de débit réel (latence Cloudflare, débits ↓↑, gigue) + historique graphes |
| 📶 **Wi-Fi** | Scan des réseaux voisins, détection de congestion de canal, recommandations (canal/5 GHz/roaming), reconnexion |
| 💾 **Données** | Économiseur de données (limite fond, report des gros téléchargements, coupure arrière-plan) + coûts estimés + astuces |
| 📈 **Surveillance** | Ping temps réel (5 s), détection de coupures, **auto-réparation escaladée** : flush DNS → DHCP → réarmement adaptateur, avec cooldown |
| ⚙️ **Réglages** | Thème (acid/violet/sombre/clair), démarrage auto, intervalle de surveillance, export de rapport support |

---

## 🧠 X10 — les pistes poussées

<details>
<summary><b>Voir les 10 idées en détail (+ bonus)</b></summary>

1. **Tueur de veille réseau** — le premier coupable des déconnexions : `PnPCapabilities`, GUID d'alimentation (`19caa947…` / `12bbebe6…`) + plan actif.
2. **DNS Bench UDP** — interroger 10 résolveurs en parallèle, garder le top 3, bascule `netsh` en un clic (avec retour d'original).
3. **Chasseur de MTU** — ping en fragmentant (1472→1200) pour trouver le MTU réel de la ligne (VPN/PPPoE cassent tout).
4. **Voisinage Wi-Fi** — cartographie des canaux voisins → recommander 1/6/11 en 20 MHz ou le 5 GHz dégagé (côté routeur, l'app ne peut pas changer le canal).
5. **Auto-réparateur à escalade** — déjà en place : flush → DHCP → réarmement, cooldown120 s, jamais boucle infinie.
6. **Réinitialisations ciblées** — `netsh winsock reset` / `int ip reset` en dernier recours avec **relance propre** (et pas en boucle).
7. **Mode Économie** — déjà en place : limite de fond, report des gros transferts, coupure arrière-plan, estimation des coûts à l'Go.
8. **Chasseur de proxy** — lire les clés `ProxyEnable/ProxyServer/ProxyOverride` (et WinHTTP), couper un proxy parasite.
9. **Score /100 + rapport** — déjà en place : note pondérée (ok=1 / warn=0,55 / fail=0,15) + export `.txt`/`.json` pour le support.
10. **Rapport support en1 clic** — journal + diagnostic + version + pilotes → fichier à joindre au ticket SAV.

**Bonus** : WebSocket local de télémétrie, mode « pire Wi-Fi du monde » (auto-heal agressif), watchdog hors-application, multilingue FR/EN sur les sorties `netsh`.

</details>

---

## 🛠️ Développement

```bash
npm install
npm run build      # bundle renderer + embeds (UI + binaires embarqués)
npm run preview    # aperçu UI en navigateur (mode démo) → http://localhost:4173
npm run smoke      # tests : 7 vues + diagnostic + flux installateur
npm run dist:win   # → dist/opti-Muse-Setup.exe (cross-compile + icône PE)
```

<details>
<summary><b>Architecture & notes Windows</b></summary>

```
src/main/        cœur réseau (netsh/PowerShell/ping/DNS UDP) + entrypoint Bun
                 (modes application / installateur / --uninstall) + routeur IPC
src/renderer/    UI vanilla + design system neo-brutalist (esbuild) + bridge WebView2
installer/ui/    écrans de l'installateur (servis par le même exe)
assets/          icône (.png/.ico) & visuels de marque
scripts/         build, embeds, branding PE, serveur d'aperçu, smoke tests
releases/        archive téléchargeable
```

- **Stack** : Bun 1.4 + [bun-webview2](https://www.npmjs.com/package/bun-webview2) (fenêtres WebView2 natives, IPC `bwv2.call`) — aucun Electron, aucun NSIS.
- Les commandes système passent par `powershell.exe -NoProfile` (objets JSON → **non localisés**) et `cmd /c` pour netsh/ping avec **parsing multilingue FR/EN**.
- Instance unique : verrou `%APPDATA%\opti-Muse\instance.lock` ; élévation UAC via `Start-Process -Verb RunAs`.
- L'icône + les métadonnées de version sont écrites dans le PE en pur JS (`scripts/pe-brand.mjs`, `.rsrc` calé octet à octet).

</details>

---

<p align="center">
  <sub><b>opti-Muse</b> — MIT · fait avec ⚡ pour tous les gens dont le Wi-Fi casse les couilles.</sub>
</p>
