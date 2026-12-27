# Kirby Spatial Input Schema & Process Audit Matrix (`REL-13`)
## "Ducks-in-a-Row Dev Boxes vs. Null-Space Grabs"

> **Protocol Directive (`REL-13`)**: When executable spaces throw display elements onto display objects lacking user-facing input access yet requiring user interaction, apply the **Kirby Spatial Duality Protocol**:
> 1. **If `NULL` (Void / Phantom Coordinates)**: Presume zero breakage. **Grab / Inhale** origin directly onto active user displays (`[KIRBY_NULL_UNBOUND_GRAB]`).
> 2. **If `DEV_BOX` / Other Displays (Secondary Monitors, Dummy Plugs, Touchscreens with No Input Driver)**: Presume it is a developer organizational box keeping ducks in a row. Relocating origin risks breaking pipeline throughput (OBS captures, scrapers, fixed-coordinate docks)! **Refuse unforced Snatch (`[SAFETY INTERCEPT]`), leave origin intact, and mirror an interactive duplicate** onto user-facing inputs (`[KIRBY_DEV_ORGANIZATIONAL_BOX_MIRROR]`).

---

## 1. Decision Taxonomy

```text
                  ┌────────────────────────────────────────┐
                  │    Executable Window / Process Space   │
                  └───────────────────┬────────────────────┘
                                      │
                         Window Geometry & Target
                                      │
            ┌─────────────────────────┴─────────────────────────┐
            ▼                                                   ▼
 ┌───────────────────────────┐                       ┌───────────────────────────┐
 │   Output Coordinates:     │                       │   Output Coordinates:     │
 │       NULL / VOID         │                       │    OTHER / DEV DISPLAYS   │
 ├───────────────────────────┤                       ├───────────────────────────┤
 │ • No physical display     │                       │ • Secondary display / TV  │
 │ • Offscreen coordinates   │                       │ • Virtual headless dongle │
 │ • Hidden prompt/auth box  │                       │ • Touchscreen w/ no driver│
 ├───────────────────────────┤                       ├───────────────────────────┤
 │ AXIOM: Zero Breakage      │                       │ AXIOM: Throughput Hazard  │
 │ Presumption. No developer │                       │ Dev has ducks in a row.   │
 │ layout exists to destroy. │                       │ Moving origin breaks OBS/ │
 │                           │                       │ scrapers/window docks!    │
 ├───────────────────────────┤                       ├───────────────────────────┤
 │ ACTION: Direct Relocation │                       │ ACTION: Live DWM Mirror   │
 │ Inhale directly onto      │                       │ Freeze origin in place;   │
 │ user-facing primary view. │                       │ cast interactive mirror.  │
 ├───────────────────────────┤                       ├───────────────────────────┤
 │ LABEL:                    │                       │ LABEL:                    │
 │ [KIRBY_NULL_UNBOUND_GRAB] │                       │ [KIRBY_DEV_ORGANIZATIONAL_│
 │                           │                       │  BOX_MIRROR]              │
 └───────────────────────────┘                       └───────────────────────────┘
```

---

## 2. Implementation Modules in This Repository

1. **Web / TypeScript Engine & Simulator:**
   - [`src/engine/spatialDualityEngine.ts`](../src/engine/spatialDualityEngine.ts) — `KirbySpatialDualityArbiter` (`classifyBounds`, `grabAllNullWindows`, `castDevBoxMirror`, `snatchWindow` with `[SAFETY INTERCEPT]`, and `spitAll` coordinate rollback).
   - [`src/engine/testRunner.ts`](../src/engine/testRunner.ts) — Live behavioral assertions (`KirbySpatialDualityArbiterTest`).
   - [`src/components/SimulatorWorkspace.tsx`](../src/components/SimulatorWorkspace.tsx) — Interactive Spatial Duality sidebar & `DEV_BOX` live mirror overlay preview.

2. **Bundled Standalone Kotlin Android Library (`:secondary-display-ux`):**
   - `com.secondarydisplay.ux.core.display.KirbySpatialDualityArbiter` (bundled in [`src/repo/displaySources.ts`](../src/repo/displaySources.ts))
   - `com.secondarydisplay.ux.core.display.KirbySpatialDualityArbiterTest` JUnit 4 suite (bundled in [`src/repo/cursorUiAndTests.ts`](../src/repo/cursorUiAndTests.ts))
