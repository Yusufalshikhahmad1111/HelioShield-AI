# HelioShield AI — راصد الدرع الشمسي الذكي

> **Bilingual (Arabic RTL & English LTR) Space-Weather Operational Decision AI Agent** translating live **NOAA SWPC**, **NASA CCMC DONKI**, and **Open-Meteo** telemetry into deterministic, hallucination-free **GO / CAUTION / NO-GO** decisions across four critical sectors.

---

## نظرة عامة (Arabic Overview)

**HelioShield AI** هو وكيل ذكاء فضائي تشغيلي ثنائي اللغة (العربية والإنجليزية) يدمج بيانات الطقس الفضائي الحية مع محرك فيزيائي حتمي يعتمد على نموذج المجال المغناطيسي العالمي **IGRF-14** لإصدار قرارات تشغيلية دقيقة وموثّقة بدون هلوسة لأربعة قطاعات حيوية:

1. **طيران الدرون والمسح الجوي (Drone & Aerial Mapping):** فحص مؤشر $K_p$، والتحذير المبكر من اتجاه المجال المغناطيسي الجنوبي $B_z$ عند نقطة لاغرانج $L_1$، وهبات الرياح والهطول المحلي.
2. **الزراعة الدقيقة (Precision Agriculture RTK-GNSS):** رصد عواصف $G1\text{–}G5$ المتوقعة والانبعاثات الإكليلية المتجهة نحو الأرض (CMEs) لحماية جرارات RTK-GPS من الانحراف.
3. **اتصالات الراديو عالي التردد والطيران (HF Radio & Aviation):** تمييز انقطاعات الراديو النهارية ($R1\text{–}R5$) والعواصف الإشعاعية القطبية ($S1\text{–}S5$ PCA) مع تنبيه الترددات المنخفضة (D-RAP).
4. **رصد الشفق القطبي (Aurora Visibility):** حساب خط العرض المغناطيسي المحلي (IGRF-14)، واحتمالية OVATION-Prime، والظلام الفلكي، والغطاء السحابي.

---

## Key Features

- **100% Deterministic Physics Engine:** All GO / CAUTION / NO-GO verdicts are computed deterministically using IGRF-14 geomagnetic latitude, NOAA SWPC R/S/G scale thresholds, L1 southward $B_z$ precursors, OVATION grid lookup, solar elevation/twilight classification, and local Open-Meteo weather.
- **Live Scientific Telemetry:**
  - **NOAA SWPC:** Planetary $K_p$, DSCOVR/ACE $L_1$ plasma & magnetic field ($B_z$, speed, density), GOES X-ray flux, GOES proton flux, OVATION Aurora grid, and 3-day geomagnetic forecasts.
  - **NASA CCMC DONKI:** Post-Sept 30, 2026 CCMC DONKI API integration for solar flares (FLR), coronal mass ejections (CME), and geomagnetic storms (GST).
  - **Open-Meteo:** Geocoding + real-time wind gusts, cloud cover, and precipitation.
- **May 2024 G5 "Gannon Storm" Replay Mode:** One-click switch to replay the historic May 10–11, 2024 G5 storm ($K_p = 9.0$, $B_z = -38.4\text{ nT}$, X5.8 flare) across every chart, city, and sector.
- **Interactive 6-Stage Guided Tour:** Click-to-advance spotlight walkthrough guiding users step-by-step through G5 storm replay, Iowa RTK agriculture assessment, 4-sector switching, the Sun-to-Earth causal drawer, the IGRF-14 city matrix, and FastMCP developer setup.
- **FastMCP Ready:** Includes copy-ready Claude Desktop / Cursor MCP configuration and downloadable Markdown engineering specifications (`PRD`, `ARCHITECTURE`, `AGENT_SYSTEM_PROMPT`, `BUILD_PROMPTS`).
- **Solar Corona & Obsidian Void UI:** High-contrast dark scientific observatory theme designed with solar amber, burnt orange, obsidian charcoal, and strict zero-blue discipline, fully responsive on desktop and mobile.

---

## Screenshots

### Release 2 — Current UI

<table>
  <tr>
    <td align="center">
      <img src="./docs/screenshots/r2-en-charts.png" alt="HelioShield AI English telemetry and charts view" width="100%" />
      <br />
      <sub>English telemetry and decision dashboard</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/r2-g5-ar-drawer.png" alt="HelioShield AI Arabic G5 storm causal drawer" width="100%" />
      <br />
      <sub>Arabic G5 replay with Sun-to-Earth causal drawer</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="./docs/screenshots/r2-mobile.png" alt="HelioShield AI responsive mobile interface" width="100%" />
      <br />
      <sub>Responsive mobile experience</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/r1-g5-storm.png" alt="HelioShield AI G5 storm replay" width="100%" />
      <br />
      <sub>Historic G5 storm replay</sub>
    </td>
  </tr>
</table>

### Telemetry & Responsive Views

<table>
  <tr>
    <td align="center">
      <img src="./docs/screenshots/r1-en-charts.png" alt="HelioShield AI English charts and telemetry" width="100%" />
      <br />
      <sub>Charts and live telemetry</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/r1-mobile.png" alt="HelioShield AI mobile dashboard" width="100%" />
      <br />
      <sub>Mobile dashboard</sub>
    </td>
  </tr>
</table>

> The repository also contains additional raw captures in `docs/screenshots/`; the gallery above keeps the README focused on the clearest product views.


---

## Architecture

```text
├── server.ts                       # Express + Vite dev/prod server entry point
├── server/
│   ├── cache.ts                    # In-memory TTL cache for external APIs
│   ├── clients/
│   │   ├── noaaSwpc.ts             # NOAA SWPC live telemetry client
│   │   ├── nasaDonki.ts            # NASA CCMC DONKI FLR / CME / GST client
│   │   └── openMeteo.ts            # Geocoding + local atmospheric weather client
│   └── agent/
│       ├── orchestrator.ts         # Query intent parser + deterministic decision + Gemini synthesis
│       └── orchestrator.test.ts    # Unit tests for Arabic & English query intent parsing
└── src/
    ├── lib/
    │   ├── types.ts                # Shared telemetry & verdict types
    │   ├── i18n.ts                 # Arabic (RTL) & English (LTR) localization
    │   ├── tour.ts / tour.test.ts  # 6-stage interactive tour state machine & layout tests
    │   └── physics/
    │       ├── geomagnetic.ts      # IGRF-14 dipole latitude, NOAA R/S/G scales, solar elevation, OVATION
    │       ├── riskEngines.ts      # 4-sector deterministic GO / CAUTION / NO-GO engines
    │       ├── fixtures.ts         # 7 IGRF-14 reference cities & May 2024 G5 storm replay fixture
    │       └── *.test.ts           # Deterministic physics unit test suite
    └── components/
        ├── TopBar.tsx              # Scroll-spy navigation + AR/EN switcher
        ├── HeliosphereDiagram.tsx  # Live Sun -> L1 -> Magnetosphere schematic
        ├── DecisionCard.tsx        # Verdict banner, 4-sector tabs, Sun-to-Earth causal drawer
        ├── TelemetryCharts.tsx     # Interactive Kp timeline, L1 IMF Bz, DONKI event feed
        ├── CityMatrix.tsx          # 7-city IGRF-14 geomagnetic comparison table
        ├── McpSpecsSection.tsx     # FastMCP config & downloadable engineering specs
        └── GuidedTour.tsx          # Non-blocking SVG-mask spotlight interactive walkthrough
```

---

## Quick Start

### Prerequisites
- **Node.js 20+** (recommended: Node.js 22+)
- **npm 10+**

### 1. Clone & Install
```bash
git clone https://github.com/Yusufalshikhahmad1111/HelioShield-AI.git
cd HelioShield-AI
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
```
Edit `.env` and set your `GEMINI_API_KEY` (optional — the deterministic physics engine and all live telemetry work even without an API key):
```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
HELIOSHIELD_MODEL="gemini-4-hydrogen"
PORT="3000"
```

### 3. Run Locally
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

### 4. Test, Lint & Build
```bash
npm test          # Runs all 21 deterministic physics, orchestrator, and tour tests
npm run lint      # Runs TypeScript type checking (tsc --noEmit)
npm run build     # Builds the production frontend bundle into dist/
```

---

## License

Licensed under the [Apache License 2.0](./LICENSE).

---

## Copyright & Attribution

Copyright © 2026 **Yusuf Al Shikhahmad**.

This repository is licensed under the **Apache License 2.0**. See [LICENSE](./LICENSE) for the complete terms governing use, reproduction, modification, and redistribution of the original project.

HelioShield AI integrates third-party scientific services and data sources, including **NOAA SWPC**, **NASA CCMC DONKI**, and **Open-Meteo**. Their names, trademarks, APIs, datasets, and related materials remain subject to their respective owners' terms and policies.

Third-party dependencies remain subject to their own licenses. Where external material is referenced or adapted, the applicable attribution and license requirements should be respected.

