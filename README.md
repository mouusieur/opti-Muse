<div align="center">

# ⚡ opti-Muse

### L'optimiseur Wi-Fi, Anti-Déconnexion & Économiseur de Données pour Windows

[![Build Windows .exe](https://github.com/mouusieur/opti-Muse/actions/workflows/build-windows.yml/badge.svg)](https://github.com/mouusieur/opti-Muse/actions/workflows/build-windows.yml)
![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011%20(x64)-3B5BFF?style=for-the-badge&logo=windows)
![Style](https://img.shields.io/badge/Design-N%C3%A9o--Brutaliste%20Arrondi-C8FF2E?style=for-the-badge)
![License](https://img.shields.io/badge/Licence-MIT-FFD84D?style=for-the-badge)

**Fini le Wi-Fi qui coupe sans raison, les cartes réseau qui plantent et les gigas aspirés en arrière-plan.**  
Un design tactile **Néo-Brutaliste Arrondi**, des réglages Windows natifs, **100% réversibles** et sans pub.

---

### ⬇️ Téléchargement direct en 1 clic (Windows 10/11 x64)

[![Télécharger opti-Muse-Setup.exe](https://img.shields.io/badge/%E2%AC%87%EF%B8%8F_T%C3%89L%C3%89CHARGER_opti--Muse--Setup.exe-C8FF2E?style=for-the-badge&logo=windows&logoColor=141414)](https://github.com/mouusieur/opti-Muse/releases/latest/download/opti-Muse-Setup.exe)

*Un seul clic lance le téléchargement direct de l'installateur `.exe` • [Voir toutes les releases](https://github.com/mouusieur/opti-Muse/releases)*

</div>

---

## 🚀 Pourquoi opti-Muse ?

| Problème fréquent sur PC Windows | Solution **opti-Muse** |
| :--- | :--- |
| 😤 Le Wi-Fi décroche aléatoirement | **Watchdog Anti-Déconnexion** + désactivation de la mise en veille de la carte Wi-Fi (`Disable-NetAdapterPowerManagement`) |
| 💥 La carte réseau « pète un plomb » | **Bouton SOS « Réparer mon Wi-Fi »** : Flush DNS → Renouvellement DHCP → Redémarrage carte (`Restart-NetAdapter`) → Reconnexion SSID |
| 🐢 Connexion lente / ping instable | **Turbo Boost 1-clic** : optimisation TCP/IP (`netsh int tcp`), suppression du bridage (`NetworkThrottlingIndex`) & **Smart DNS Benchmark** |
| 📱 Forfait 4G/5G vidé en 10 minutes | **Économiseur de Données** : mode Connexion Limitée Windows, **AdGuard DNS Anti-Pub** (`94.140.14.14`) et pause des services gourmands (`DoSvc`, `BITS`, `DiagTrack`) |
| 😰 Peur de casser son PC | **Rollback 100% réversible** en 1 clic pour restaurer les paramètres réseau Windows d'origine |

---

## ✨ Aperçu des fonctionnalités

- **⚡ Tableau de bord & Turbo Boost** : interrupteur géant, radar de latence/ping en direct, force du signal, bande (2.4 / 5 GHz) et débit lien RX/TX.
- **🛡️ Anti-Déconnexion (Watchdog)** : surveillance continue, tueur de mise en veille NIC et journal d'activité en temps réel.
- **🌐 Smart DNS** : benchmark en direct vers **Cloudflare**, **AdGuard DNS**, **Google DNS**, **Quad9** et **OpenDNS** + application instantanée.
- **🍃 Éco Données** : protection spéciale partage de connexion 4G/5G avec compteur de Mo économisés et curseur de plafond mensuel.
- **📦 Installateur Windows `.exe` sur mesure** : installeur NSIS (`opti-Muse-Setup-1.0.0.exe`) en français/anglais avec élévation Administrateur, raccourci Bureau et démarrage auto du Watchdog.

---

## 🛠️ Développement & Build local

```bash
# 1. Cloner le dépôt
git clone https://github.com/mouusieur/opti-Muse.git
cd opti-Muse

# 2. Installer les dépendances
npm install

# 3. Lancer l'aperçu interactif
npm run dev

# 4. Compiler l'installateur Windows (.exe) sur Windows
npm install --no-save electron electron-builder
npm run build:win
```

Le fichier final est généré dans `release/opti-Muse-Setup-1.0.0.exe`.

---

## 📄 Licence

Distribué sous licence **MIT**. Libre, transparent et 100% open-source.
