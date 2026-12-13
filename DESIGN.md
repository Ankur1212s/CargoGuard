---
version: 1.0
name: CargoGuard-Enterprise-Fleet
description: >
  Samsara-inspired enterprise fleet operations and cargo telemetry workspace built
  on Cursor's warm-cream editorial token architecture (#f7f7f4 canvas, #ffffff cards,
  #26251e ink, 1px #e6e5e0 hairlines, zero drop shadows, Inter + JetBrains Mono).
---

## Color Tokens

- `--bg-canvas`: `#f7f7f4` (Warm cream workspace floor)
- `--bg-soft`: `#fafaf7` (Subtle inset / secondary rail)
- `--surface-card`: `#ffffff` (Cards, map toolbar, panels)
- `--surface-strong`: `#e6e5e0` (Selected nav pills, neutral badges)
- `--hairline`: `#e6e5e0` (1px dividers & card outlines)
- `--hairline-strong`: `#cfcdc4` (Control borders & input outlines)
- `--ink`: `#26251e` (Primary headings & emphasized labels)
- `--body`: `#5a5852` (Running UI text & secondary labels)
- `--muted`: `#6b685e` (Metadata & captions — >= 4.5:1 on white/cream)
- `--primary`: `#d04200` (High-contrast primary CTA fill — >= 4.5:1 with white text; `#f54e00` brand mark)
- `--on-primary`: `#ffffff`
- `--status-live-bg`: `#dcfce7` / `--status-live-fg`: `#166534` (Healthy / Live / GPS)
- `--status-warn-bg`: `#fef3c7` / `--status-warn-fg`: `#92400e` (Cellular / Standby / Stale)
- `--status-danger-bg`: `#fee2e2` / `--status-danger-fg`: `#991b1b` (Tamper Breach / Error)

## Typography

- **Sans**: `Inter`, system-ui, sans-serif (weights 400 display, 500 UI controls, 600 section labels)
- **Mono**: `JetBrains Mono`, monospace (coordinates, timestamps, unit IDs, raw sensor numbers)

## Anti-Slop & Integrity Rules

1. Zero drop shadows, neon glows, corner brackets, or dark-mode military HUD decorations.
2. Zero emojis as UI icons; use 1.75px-stroke monoline SVG icons (`lucide-react`).
3. Every displayed metric originates from `/api/readings` or `/api/alerts`; unavailable hardware signals (`battery_mv`, `signal_rssi`, `speed`, `heading`, `door_state`, `gas` when unmeasured) display `Unavailable` explicitly.
4. Distinguish `GPS`, `4G-LBS` / `CELL_TOWER`, `STALE`, and `FALLBACK / UNAVAILABLE` positioning clearly.
5. Safe DOM rendering inside Leaflet popups (no raw HTML interpolation of telemetry strings).
