# DYNAMO BOLOMETER — Final World Record Readiness & G1441 Compliance Audit

## 1. Game Overview
**DYNAMO BOLOMETER** (G1441 — Simulation | Hard) is a zero-dependency 2D industrial hydroelectric turbine simulation built in HTML5 Canvas, CSS, and JavaScript ES Modules (`1280 × 720` logical resolution, `16:9` aspect ratio, targeting `60 FPS`).

Players operate a bronze-and-steel flywheel-coil generator (`FW-MAIN`) inside dark underground turbine chambers, rotate an overhead spotlight cone to reveal hidden heat sources, aim dual radiant bolometer assemblies (`BOL-L` and `BOL-R`) to lock thermal signals, manage opposing hydrodynamic backspin torque spikes and sensor overheating, and progress seamlessly through a 5-level campaign.

## 2. G1441 Requirement-by-Requirement Compliance

| # | G1441 Requirement | Status | Verification & Evidence |
|---|---|---|---|
| 1 | Flywheel-coil bolometer simulation | **PASS** | `js/entities/turbine.js`, `js/simulation/grid.js`, `js/simulation/bolometer.js` |
| 2 | Aim-driven radiant sensor operation | **PASS** | `Bolometer.aimAt()` & `getAlignmentFactor()` wired to mouse & `ThermalSignalProcessor` |
| 3 | Hydroelectric turbine pit navigation | **PASS** | 5-level campaign (`level01.js`–`level05.js`), `LevelManager`, and `M` Campaign Map |
| 4 | Hidden heat-source mapping | **PASS** | `HiddenHeatSource` + `ThermalSignalProcessor` with cumulative `lockedSourceIds` |
| 5 | Genuinely dark underground chambers | **PASS** | `UndergroundLighting` reusable offscreen canvas mask (`0.85` → `0.97` darkness across Levels 1–5) |
| 6 | Visibility restricted to rotating spotlight cone | **PASS** | `destination-out` spotlight cutout, atmospheric dust motes, HUD rendered above darkness |
| 7 | Backspin torque spikes with gameplay consequences | **PASS** | Periodic opposing `activeSpikeTorque` kicks flywheel velocity + `[SPIKE!]` HUD alert |
| 8 | Five-level campaign without refresh | **PASS** | Seamless Level 1 → Level 5 → `VICTORY` progression with `localStorage` persistence |
| 9 | Complete keyboard & mouse controls | **PASS** | `W/S`, `A/D/J/L`, `T`, `U/O`, `SPACE`, `M`, `P/ESC`, `R`, `ENTER`, mouse aim & click-to-vent; overlay input guard prevents bleed-through |
| 10 | Balanced bolometer heating & cooling | **PASS** | Rebalanced `4.5×` thermal heating factor; gradual Level 1 heating; click / `U` / `O` vents `-18°C` |
| 11 | Stable 60 FPS & responsive 16:9 layout | **PASS** | Reusable offscreen lighting canvas, pre-allocated dust particles, DPR cap (`2×`), `1280 × 720` lock |

## 3. Five-Level Campaign Summary
1. **Level 1 — Introductory Turbine Chamber (`120s`, `0.85` darkness):** Reach `300 RPM` and discover 2 hidden heat sources.
2. **Level 2 — Flywheel Challenge (`105s`, `0.89` darkness):** Hold `600–1200 RPM` for `5s` and generate `0.005 kWh` coil energy under moderate backspin spikes.
3. **Level 3 — Thermal Detection (`95s`, `0.93` darkness):** Discover all 4 hidden heat sources and lock 1 thermal signal using spotlight illumination + bolometer alignment.
4. **Level 4 — Torque and Overheating (`90s`, `0.95` darkness, strict overheat):** Generate `0.012 kWh` and discover 3 high-intensity heat sources while countering strong backspin torque spikes.
5. **Level 5 — Final Turbine Chamber (`85s`, `0.97` darkness, strict overheat):** Generate `0.018 kWh`, discover all 5 heat sources, and lock 2 distinct thermal signals for Campaign Victory.

## 4. Verified Controls
- `W` / `ArrowUp`: Increase flywheel RPM (CW)
- `S` / `ArrowDown`: Decrease flywheel RPM
- `A` / `D` / `ArrowLeft` / `ArrowRight` / `J` / `L`: Rotate underground spotlight cone left / right
- `T`: Toggle automatic spotlight sweeping
- `U` / `O`: Emergency vent Left (`BOL-L`) / Right (`BOL-R`) bolometer (`-18°C`)
- `Space`: Emergency brake to stop flywheel
- `Mouse Move`: Aim `BOL-L`, `BOL-R`, and spotlight
- `Left Click`: Interact with machinery / manual bolometer vent
- `M`: Open / close interactive 5-level Campaign Map
- `P` / `Escape`: Pause / resume simulation
- `R`: Retry current level (when paused or failed)
- `Enter`: Start campaign, advance to next level, or restart

## 5. Test Suite Status
- `tests/g1441-compliance-runner.html`: **5/5 PASS** (browser-verified)
- `tests/final-qa-runner.html`: **5/5 PASS** (browser-verified)
- `tests/campaign-regression-runner.html`: **4/4 PASS** (browser-verified)
- `tests/performance-runner.html`: **2/2 PASS** (browser-verified)
- `tests/level03-runner.html`: **2/2 PASS** (browser-verified)
- All individual Milestone 03–39 browser test runners preserved under `tests/`.

## 6. Known Limitations
- Web Audio synthesis unlocks after the first player gesture (`pointerdown` or `keydown`) per standard browser autoplay policy.
- Campaign progress, high scores, achievements, and settings are stored locally in `localStorage`.

## 7. Final World Record Submission Checklist
- [x] Zero external dependencies (pure HTML5 Canvas, CSS, ES Modules)
- [x] 1280 × 720 logical resolution and 16:9 responsive viewport preserved
- [x] Genuine underground darkness & rotating spotlight cone implemented
- [x] Aim-driven thermal detection, backspin torque spikes, and balanced cooling verified
- [x] Full 5-level campaign playable Level 1 → Level 5 → `VICTORY` without refresh
- [x] Tutorial, Help, Settings, Audio, Save/Load, Achievements, Campaign Map, and Accessibility integrated
- [x] 40+ genuine milestone and compliance commits pushed cleanly to `origin/main`
- [x] `README.md` untouched and unstaged
