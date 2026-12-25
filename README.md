<div align="center">

# 🦴 Vesalio

**Gratis 3D-atlas van de menselijke anatomie om mee te studeren**

Skelet · gewrichten · ligamenten · spieren · vaten · zenuwen · organen

[![Website](https://img.shields.io/badge/Website-openen-2ea44f?style=for-the-badge)](https://pwndatomic.github.io/Vesalio-Old/)
[![Release](https://img.shields.io/badge/Downloads-releases-0366d6?style=for-the-badge)](https://github.com/PwndAtomic/Vesalio/releases/latest)

![Windows](https://img.shields.io/badge/Windows-0078D6?logo=windows&logoColor=white)
![Android](https://img.shields.io/badge/Android-3DDC84?logo=android&logoColor=white)
![iOS](https://img.shields.io/badge/iPhone-000000?logo=apple&logoColor=white)
![Web](https://img.shields.io/badge/Web-4285F4?logo=googlechrome&logoColor=white)

</div>

> ⚠️ **Alleen voor onderwijs.** Niet bedoeld voor diagnose of klinische beslissingen.

Vesalio is genoemd naar Andreas Vesalius, grondlegger van de moderne anatomie.

---

## ✨ Functies

- 🧍 Volledig 3D-lichaam met lagen: skelet, gewrichten, ligamenten, spieren, vaten, zenuwen en organen
- 🏷️ Latijnse en Nederlandse namen (Nederlands standaard, Engels optioneel)
- 📝 Quiz, flashcards, atlas en cursus
- 🔒 Geen account, geen reclame, voortgang blijft op je toestel

---

## 📥 Installeren

Alle bestanden staan onder **[Releases](https://github.com/PwndAtomic/Vesalio/releases/latest)**.

| Platform | Bestand | Installatie |
|---|---|---|
| 🌐 Website | - | [Openen in de browser](https://pwndatomic.github.io/Vesalio-Old/) |
| 🪟 Windows (installer) | `...-Setup-<versie>.exe` | Dubbelklik en volg de wizard |
| 🪟 Windows (portable) | `...-Portable-<versie>.exe` | Dubbelklik, geen installatie nodig |
| 🤖 Android | `.apk` | Zie hieronder |
| 🍎 iPhone / iPad | `.ipa` | Zie hieronder (iloader) |

### 🌐 Website

Open **<https://pwndatomic.github.io/Vesalio-Old/>** in een moderne browser. Er is niets te installeren.

### 🪟 Windows: installeerbaar

1. Download het `Setup`-bestand van de [laatste release](https://github.com/PwndAtomic/Vesalio/releases/latest).
2. Start het bestand en kies de gewenste map.
3. Open Vesalio via het Startmenu.

> Krijg je *"Windows heeft uw pc beschermd"*? Klik op **Meer info → Toch uitvoeren**. De app is niet digitaal ondertekend.

### 🪟 Windows: portable

1. Download het `Portable`-bestand.
2. Zet het in een map naar keuze (of op een USB-stick).
3. Dubbelklik om te starten.

### 🤖 Android (APK)

1. Download het `.apk`-bestand op je telefoon.
2. Open het bestand en sta **Installeren van onbekende apps** toe voor je browser of bestandsbeheer.
3. Tik op **Installeren**.

### 🍎 iPhone / iPad (IPA via iloader)

De IPA is niet ondertekend en staat niet in de App Store. Installeer hem met [iloader](https://github.com/nab138/iloader) via een Apple ID.

1. **Windows:** installeer iTunes (nodig voor `usbmuxd`). **macOS:** al aanwezig.
2. Download iloader van de [officiële releases](https://github.com/nab138/iloader/releases) en installeer het.
3. Download het `.ipa`-bestand van de [Vesalio-release](https://github.com/PwndAtomic/Vesalio/releases/latest).
4. Sluit je iPhone met een kabel aan en ontgrendel hem. Kies **Vertrouw** op het toestel.
5. Open iloader en meld je aan met je Apple ID.
6. Kies **Import IPA** en selecteer het Vesalio-`.ipa`-bestand.
7. Op de iPhone: **Instellingen → Algemeen → VPN en apparaatbeheer** → vertrouw je Apple ID-profiel.
8. Zet indien gevraagd **Ontwikkelaarsmodus** aan (**Instellingen → Privacy en beveiliging**) en herstart.

> Met een gratis Apple ID verloopt de app na 7 dagen en moet je hem opnieuw installeren.

---

## 🔄 Updates

Er is geen automatische update. De app meldt wanneer een nieuwe versie beschikbaar is. Download die dan via [Releases](https://github.com/PwndAtomic/Vesalio/releases/latest).

## 🔐 Privacy

- Geen account en geen advertenties.
- Anonieme gebruikerstelling (alleen grove klassen, geen naam of adres). Uit te zetten in **Instellingen**.
- De app controleert op een nieuwere versie.

---

## 📜 Licenties en bronnen

**Programmacode:** MIT. De modellen, data, teksten en afbeeldingen hieronder behouden hun eigen licentie.

### 3D-modellen en data

| Bron | Gebruikt voor | Licentie |
|---|---|---|
| [Z-Anatomy](https://www.z-anatomy.com/) (Lluis Vinent Juanico en medewerkers) | 3D-modellen, Latijnse namen | CC BY-SA 4.0 |
| [BodyParts3D](https://lifesciencedb.jp/bp3d/) (DBCLS) | Botten, spieren, vaten, organen in Z-Anatomy | CC BY 4.0 (oudere bestanden CC BY-SA 2.1 JP) |
| Wikipedia | Korte beschrijvingen | CC BY-SA 3.0 |
| [Anatomy Standard](https://www.anatomystandard.com/) (J. Šavlovskis, K. Raits) | Termen, pagina's, afbeeldingen | CC BY-NC 4.0 (**niet-commercieel**) |

### Overgenomen uit andere projecten

| Project | Gebruikt voor | Licentie |
|---|---|---|
| [Anatomy Studio](https://github.com/anaba5is/anatomy-studio) | Cursus, CT-beelden, oormodel | Code MIT; modellen o.a. CC BY 4.0, CC BY-SA 4.0, CC BY-SA 2.1 JP; CT: 3D Slicer (BSD-stijl) en Visible Human (NLM-voorwaarden) |
| [Live Anatomy Atlas](https://github.com/musi27/live-anatomy-atlas) | Notities en zenuwkaarten (alleen data en teksten) | Code GPL-3.0+ of CC BY-SA 4.0; modellen o.a. OpenEar CC BY 4.0, Brain for Blender CC BY-SA 3.0 |

### Software in de apps

| Pakket | Licentie |
|---|---|
| three.js | MIT |
| React / React DOM | MIT |
| Electron (Windows) | MIT + Chromium-licenties |
| Capacitor (iPhone, Android) | MIT |
| Inter-lettertype | SIL OFL 1.1 |

### Let op

- Elke build met het Z-Anatomy-model moet die modelonderdelen aanbieden onder **CC BY-SA 4.0**.
- Anatomy Standard-materiaal is **uitsluitend niet-commercieel** te gebruiken.
- Twee onderdelen van Z-Anatomy (nier, binnenoor) worden door derden als niet-commercieel gemeld; dit is niet geverifieerd.
- De cursus en notities uit de bronprojecten zijn niet door een docent of instelling nagekeken.

Volledige details: [`NOTICE.md`](https://github.com/PwndAtomic/Vesalio-Old/blob/main/NOTICE.md) · [`CREDITS.md`](https://github.com/PwndAtomic/Vesalio-Old/blob/main/CREDITS.md) · [`THIRD_PARTY_LICENSES.txt`](https://github.com/PwndAtomic/Vesalio-Old/blob/main/THIRD_PARTY_LICENSES.txt)

---

<div align="center">

Gemaakt door [PwndAtomic](https://github.com/PwndAtomic) · Alleen voor onderwijs

</div>
