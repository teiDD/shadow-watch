// Bundles src/gesture-lab.js into a standalone studio_make/gesture-lab.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const outPath = path.resolve(appDir, '..', 'gesture-lab.html');

const res = await esbuild.build({
  entryPoints: [path.join(appDir, 'src', 'gesture-lab.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
});

const safeJs = res.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Shadow Watch — 十種影法術・手印道場</title>
<style>
  :root {
    color-scheme: dark;
    --bg-ink: #070a0e;
    --surface-1: #0f151d;
    --surface-2: #151e29;
    --surface-3: #1c2836;
    --text-primary: #f4efe6;
    --text-secondary: #bcc3cd;
    --text-muted: #8b96a4;
    --gold: #f4be64;
    --gold-bright: #ffe19d;
    --jade: #58e2bf;
    --crimson: #ff6b7a;
    --border-hair: rgba(244, 214, 158, 0.16);
    --border-strong: rgba(244, 190, 100, 0.48);
    --active-accent: #f4be64;
    --altar-accent: #f4be64;
    --in-oklab: ;
    --font-serif: "Shippori Mincho", "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", Georgia, serif;
    --font-sans: "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", system-ui, -apple-system, sans-serif;
    --font-mono: ui-monospace, "Cascadia Code", Consolas, monospace;
    --shadow-card: 0 12px 32px -14px rgba(0, 0, 0, 0.78), 0 1px 0 rgba(255, 232, 184, 0.05) inset;
  }
  @supports (background: linear-gradient(in oklab, red, blue)) {
    :root { --in-oklab: in oklab; }
  }

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    min-height: 100dvh;
    background-color: var(--bg-ink);
    background-image:
      radial-gradient(ellipse 66% 44% at 15% -6%, rgba(244, 178, 86, 0.13), transparent 62%),
      radial-gradient(ellipse 56% 42% at 86% 6%, rgba(72, 224, 184, 0.09), transparent 58%),
      linear-gradient(var(--in-oklab) 180deg, #0a0f15 0%, #070a0e 55%, #05070a 100%);
    color: var(--text-primary);
    font-family: var(--font-sans);
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
  }

  .page-shell {
    max-width: 1420px;
    margin: 0 auto;
    padding: 14px 20px 26px;
    display: flex;
    flex-direction: column;
    gap: 13px;
  }

  /* =========================================================================
     MASTHEAD HEADER
     ========================================================================= */
  .dojo-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 18px;
    border-radius: 15px;
    background: linear-gradient(var(--in-oklab) 135deg, rgba(22, 30, 41, 0.92), rgba(13, 18, 25, 0.94));
    border: 1px solid var(--border-hair);
    box-shadow: var(--shadow-card);
    position: relative;
    isolation: isolate;
  }
  .dojo-header::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(244, 190, 100, 0.5), rgba(88, 226, 191, 0.34), transparent);
    pointer-events: none;
  }

  .brand-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .brand-seal {
    width: 38px;
    height: 38px;
    border-radius: 11px;
    display: grid;
    place-items: center;
    font-size: 19px;
    background: radial-gradient(circle at 30% 25%, rgba(244, 190, 100, 0.26), rgba(16, 24, 34, 0.94));
    border: 1px solid rgba(244, 190, 100, 0.42);
    flex-shrink: 0;
  }
  .brand-kicker {
    font-size: 10px;
    letter-spacing: 0.2em;
    color: var(--gold);
    font-weight: 700;
  }
  .dojo-header h1 {
    font-family: var(--font-serif);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: 0.08em;
    line-height: 1.2;
  }

  .header-right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 9px;
  }

  .mastery-pill {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(7, 10, 14, 0.72);
    border: 1px solid var(--border-hair);
  }
  .mastery-label { font-size: 11px; color: var(--text-secondary); }
  .mastery-count {
    font-family: var(--font-mono);
    font-size: 12.5px;
    font-weight: 800;
    color: var(--gold-bright);
  }
  .mastery-pips { display: flex; gap: 4px; }
  .mastery-pip {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.1);
    transition: background-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  }
  .mastery-pip.done {
    background: var(--jade);
    border-color: #b7ffea;
    box-shadow: 0 0 8px rgba(88, 226, 191, 0.78);
    transform: scale(1.15);
  }

  /* =========================================================================
     BUTTONS & CONTROLS
     ========================================================================= */
  button, select, a.nav-link {
    font-family: var(--font-sans);
    font-size: 12px;
    font-weight: 700;
    border-radius: 10px;
    padding: 7px 13px;
    cursor: pointer;
    transition: background-color 0.16s ease, border-color 0.16s ease, transform 0.12s ease, box-shadow 0.16s ease;
  }
  button, select {
    background: var(--surface-2);
    color: var(--text-primary);
    border: 1px solid rgba(226, 206, 170, 0.22);
  }
  button:hover, select:hover {
    background: var(--surface-3);
    border-color: rgba(244, 190, 100, 0.45);
  }
  button:focus-visible, select:focus-visible, a.nav-link:focus-visible, .score-card:focus-visible, summary:focus-visible, input[type="range"]:focus-visible {
    outline: 2px solid var(--gold-bright);
    outline-offset: 2px;
  }
  button.btn-gold {
    background: linear-gradient(var(--in-oklab) 135deg, #d89635, #f4c167);
    color: #120d05;
    border-color: #ffe2a4;
    box-shadow: 0 6px 18px -6px rgba(244, 184, 86, 0.6);
  }
  button.btn-gold:hover {
    background: linear-gradient(var(--in-oklab) 135deg, #e5a542, #ffd07a);
    transform: translateY(-1px);
  }
  button.btn-gold.is-live {
    background: linear-gradient(var(--in-oklab) 135deg, #217a65, #38b897);
    color: #041712;
    border-color: #9bfae0;
    box-shadow: 0 6px 18px -6px rgba(88, 226, 191, 0.55);
  }
  a.nav-link {
    display: inline-flex;
    align-items: center;
    text-decoration: none;
    color: var(--text-secondary);
    background: rgba(16, 22, 30, 0.72);
    border: 1px solid var(--border-hair);
  }
  a.nav-link:hover {
    color: var(--gold-bright);
    border-color: var(--border-strong);
  }

  .hidden { display: none !important; }

  /* =========================================================================
     TWIN HERO STAGES: LEFT = CAMERA MIRROR / RIGHT = EMBEDDED 3D ALTAR FRAME
     ========================================================================= */
  .twin-stages {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    align-items: stretch;
  }
  @media (max-width: 960px) {
    .twin-stages { grid-template-columns: 1fr; }
  }

  .stage-shell {
    background: var(--surface-1);
    border: 1px solid var(--border-hair);
    border-radius: 16px;
    padding: 10px;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .stage-viewport {
    position: relative;
    height: clamp(320px, 44dvh, 415px);
    border-radius: 12px;
    overflow: hidden;
    background: #06080b;
    border: 1px solid rgba(244, 190, 100, 0.22);
    isolation: isolate;
    transition: border-color 0.22s ease, box-shadow 0.25s ease;
  }
  .stage-viewport::before, .stage-viewport::after {
    content: "";
    position: absolute;
    width: 16px;
    height: 16px;
    border-color: rgba(244, 190, 100, 0.68);
    border-style: solid;
    pointer-events: none;
    z-index: 4;
  }
  .stage-viewport::before { top: 8px; left: 8px; border-width: 2px 0 0 2px; border-radius: 3px 0 0 0; }
  .stage-viewport::after { bottom: 8px; right: 8px; border-width: 0 2px 2px 0; border-radius: 0 0 3px 0; }

  /* Left: Camera Mirror */
  .cam-wrap.is-live {
    border-color: rgba(88, 226, 191, 0.44);
  }
  .cam-wrap.is-charging {
    border-color: var(--gold-bright);
    box-shadow: 0 0 28px -6px rgba(244, 190, 100, 0.58);
  }
  #labCanvas {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
  }

  .cam-hud-top {
    position: absolute;
    top: 12px;
    left: 28px;
    right: 12px;
    z-index: 3;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    pointer-events: none;
  }
  .cam-pill {
    font-size: 10.5px;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(7, 10, 14, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: var(--text-secondary);
    backdrop-filter: blur(6px);
  }
  .cam-pill.is-live {
    color: #b7ffec;
    border-color: rgba(88, 226, 191, 0.48);
  }
  .dot-left { color: var(--jade); margin-right: 6px; }
  .dot-right { color: var(--gold); }

  .countdown {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: grid;
    place-items: center;
    font-family: var(--font-serif);
    font-size: 86px;
    font-weight: 800;
    color: var(--gold-bright);
    background: rgba(5, 8, 12, 0.62);
    text-shadow: 0 0 36px rgba(244, 190, 100, 0.85);
  }

  /* Slim ambient charge bar below camera (zero text prompt clutter) */
  .charge-strip {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 10px;
    padding: 0 4px;
    font-size: 11px;
    color: var(--text-muted);
  }
  .hold-track {
    height: 6px;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 999px;
    overflow: hidden;
  }
  .hold-fill {
    height: 100%;
    width: 0%;
    background: linear-gradient(var(--in-oklab) 90deg, var(--jade), var(--gold-bright));
    box-shadow: 0 0 10px rgba(244, 190, 100, 0.55);
    transition: width 0.05s linear;
  }
  .hold-sign-label {
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: 11.5px;
    color: var(--gold-bright);
    min-width: 96px;
    text-align: right;
  }

  /* Right: Embedded Always-Present 3D Shikigami Altar Frame */
  .altar-frame {
    background:
      radial-gradient(circle at 50% 58%, color-mix(in srgb, var(--altar-accent) 16%, transparent), transparent 64%),
      radial-gradient(circle at 50% 100%, rgba(15, 23, 32, 0.92), #06080b 74%);
  }
  .altar-frame.is-manifested {
    border-color: color-mix(in srgb, var(--altar-accent) 62%, rgba(255, 255, 255, 0.14));
    box-shadow: 0 0 36px -14px color-mix(in srgb, var(--altar-accent) 52%, transparent) inset;
  }
  @keyframes summonSheen {
    0% { box-shadow: 0 0 0 2px color-mix(in srgb, var(--altar-accent) 92%, white), 0 0 42px -4px color-mix(in srgb, var(--altar-accent) 75%, transparent); }
    100% { box-shadow: 0 0 36px -14px color-mix(in srgb, var(--altar-accent) 52%, transparent) inset; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .altar-frame.pulse-summon {
      animation: summonSheen 0.65s ease-out;
    }
  }

  #altar3dCanvas {
    width: 100%;
    height: 100%;
    display: block;
    cursor: grab;
    touch-action: none;
  }
  #altar3dCanvas:active { cursor: grabbing; }

  .altar-empty {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    padding-bottom: 24px;
    gap: 3px;
  }
  .altar-empty-title {
    font-family: var(--font-serif);
    font-size: 14px;
    letter-spacing: 0.24em;
    color: rgba(244, 214, 158, 0.68);
  }
  .altar-empty-sub {
    font-size: 11px;
    color: var(--text-muted);
  }

  .altar-overlay-top {
    position: absolute;
    top: 12px;
    left: 26px;
    right: 14px;
    z-index: 3;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
    pointer-events: none;
  }
  .altar-title-block {
    display: flex;
    flex-direction: column;
    gap: 1px;
    text-shadow: 0 2px 14px rgba(0, 0, 0, 0.9);
  }
  .altar-chant {
    font-family: var(--font-serif);
    font-size: 11px;
    letter-spacing: 0.2em;
    color: var(--altar-accent);
    font-weight: 700;
  }
  .altar-title {
    font-family: var(--font-serif);
    font-size: 23px;
    font-weight: 800;
    letter-spacing: 0.06em;
    line-height: 1.18;
    color: var(--text-primary);
  }
  .altar-en {
    font-size: 10px;
    letter-spacing: 0.16em;
    color: var(--text-muted);
  }

  .altar-controls {
    display: flex;
    align-items: center;
    gap: 6px;
    pointer-events: auto;
  }
  .altar-chip {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 800;
    padding: 4px 9px;
    border-radius: 999px;
    background: rgba(8, 12, 17, 0.78);
    border: 1px solid rgba(244, 190, 100, 0.45);
    color: var(--gold-bright);
  }
  .altar-chip.is-live {
    border-color: rgba(88, 226, 191, 0.65);
    color: #c2ffef;
  }
  .altar-mini-btn {
    padding: 4px 9px;
    font-size: 11px;
    border-radius: 999px;
    background: rgba(11, 16, 22, 0.82);
    border: 1px solid rgba(255, 255, 255, 0.16);
    color: var(--text-primary);
  }
  .altar-mini-btn:hover {
    border-color: var(--gold-bright);
    color: var(--gold-bright);
  }

  .altar-overlay-bottom {
    position: absolute;
    left: 14px;
    right: 26px;
    bottom: 12px;
    z-index: 3;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    gap: 5px;
    background: linear-gradient(180deg, rgba(6, 9, 13, 0), rgba(6, 9, 13, 0.84) 45%);
    padding: 14px 10px 4px;
    border-radius: 10px;
  }
  .altar-stats-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .altar-stat {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 6px;
    background: rgba(14, 20, 28, 0.82);
    border: 1px solid rgba(244, 214, 158, 0.22);
    color: var(--gold-bright);
  }
  .altar-role-line {
    font-size: 11.5px;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .altar-footer-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 4px;
    font-size: 11px;
    color: var(--text-muted);
  }

  /* =========================================================================
     HORIZONTAL SHIKIGAMI SLIDER SELECTOR
     ========================================================================= */
  .slider-panel {
    background: var(--surface-1);
    border: 1px solid var(--border-hair);
    border-radius: 16px;
    padding: 12px 15px 13px;
    box-shadow: var(--shadow-card);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .slider-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .active-tip-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }
  .tip-target-name {
    font-family: var(--font-serif);
    font-size: 15px;
    font-weight: 700;
    color: var(--active-accent);
    white-space: nowrap;
  }
  .tip-short {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--text-primary);
  }
  .tip-detail {
    font-size: 11.5px;
    color: var(--text-muted);
  }

  .toggle-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    font-size: 11.5px;
    font-weight: 700;
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .toggle-label input {
    accent-color: var(--gold);
    width: 14px;
    height: 14px;
  }

  /* Horizontal Snap Carousel */
  .carousel-row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 9px;
  }
  .slide-nav-btn {
    width: 34px;
    height: 78px;
    padding: 0;
    border-radius: 11px;
    display: grid;
    place-items: center;
    font-size: 20px;
    line-height: 1;
    color: var(--gold-bright);
    background: rgba(19, 27, 38, 0.85);
    border: 1px solid var(--border-hair);
  }
  .slide-nav-btn:hover {
    background: var(--surface-3);
    border-color: var(--gold-bright);
  }

  .scores-slider {
    display: flex;
    gap: 10px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scroll-behavior: smooth;
    padding: 3px 2px 5px;
    scrollbar-width: none;
  }
  .scores-slider::-webkit-scrollbar { display: none; }

  .score-card {
    --card-accent: var(--gold);
    flex: 0 0 218px;
    scroll-snap-align: center;
    background: linear-gradient(170deg, rgba(22, 30, 41, 0.94), rgba(14, 20, 28, 0.96));
    border: 1px solid rgba(244, 214, 158, 0.14);
    border-radius: 12px;
    padding: 10px 11px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 7px;
    transition: border-color 0.16s ease, transform 0.16s ease, box-shadow 0.18s ease, background-color 0.18s ease;
  }
  .score-card:hover {
    border-color: color-mix(in srgb, var(--card-accent) 52%, transparent);
    transform: translateY(-2px);
  }
  .score-card.is-target {
    border-color: color-mix(in srgb, var(--card-accent) 85%, white 10%);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--card-accent) 42%, transparent), 0 10px 24px -12px color-mix(in srgb, var(--card-accent) 44%, transparent);
  }
  .score-card.is-manifested-card {
    background: linear-gradient(165deg, rgba(24, 42, 40, 0.92), rgba(14, 20, 28, 0.96));
  }
  .score-card.is-matched {
    border-color: var(--gold-bright);
    background: linear-gradient(160deg, rgba(66, 48, 18, 0.88), rgba(20, 26, 34, 0.96));
  }
  .score-card.is-mahoraga {
    border-color: rgba(255, 126, 98, 0.28);
  }

  .sc-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .sc-title-wrap {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .sc-key {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    width: 17px;
    height: 17px;
    border-radius: 5px;
    display: grid;
    place-items: center;
    background: rgba(255, 255, 255, 0.07);
    color: var(--text-muted);
    flex-shrink: 0;
  }
  .score-card.is-target .sc-key {
    background: var(--card-accent);
    color: #0e1013;
  }
  .sc-icon { font-size: 15px; flex-shrink: 0; }
  .sc-name {
    font-family: var(--font-serif);
    font-size: 13.5px;
    font-weight: 700;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sc-right {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  .sc-mastered {
    display: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    font-size: 10px;
    font-weight: 900;
    align-items: center;
    justify-content: center;
    background: rgba(88, 226, 191, 0.2);
    border: 1px solid var(--jade);
    color: #c2ffef;
  }
  .score-card.is-mastered .sc-mastered { display: inline-flex; }
  .sc-pct {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text-secondary);
  }
  .score-card.is-matched .sc-pct { color: var(--gold-bright); }

  .sc-bar {
    position: relative;
    height: 5px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.09);
    overflow: hidden;
  }
  .sc-fill {
    height: 100%;
    width: 0%;
    border-radius: 999px;
    background: linear-gradient(var(--in-oklab) 90deg, color-mix(in srgb, var(--card-accent) 70%, #3a8fd8), var(--card-accent));
    transition: width 0.06s linear;
  }
  .score-card.is-matched .sc-fill {
    background: linear-gradient(var(--in-oklab) 90deg, var(--jade), var(--gold-bright));
  }
  .sc-thresh {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: rgba(255, 107, 122, 0.92);
    left: 54%;
    z-index: 2;
  }

  .sc-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .sc-short {
    font-size: 10.5px;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sc-preview-btn {
    flex-shrink: 0;
    padding: 2px 8px;
    font-size: 10.5px;
    border-radius: 6px;
    background: rgba(244, 190, 100, 0.12);
    border: 1px solid rgba(244, 190, 100, 0.32);
    color: var(--gold-bright);
  }
  .sc-preview-btn:hover {
    background: rgba(244, 190, 100, 0.25);
    border-color: var(--gold-bright);
  }

  /* Tactile Scrub Range Slider Bar */
  .scrub-bar {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 2px 4px 0;
  }
  .scrub-label {
    font-size: 11px;
    color: var(--text-muted);
    letter-spacing: 0.06em;
  }
  .scrub-count {
    font-family: var(--font-mono);
    font-size: 11.5px;
    font-weight: 700;
    color: var(--gold-bright);
    min-width: 36px;
    text-align: right;
  }
  input.shikigami-range {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 6px;
    border-radius: 999px;
    background: linear-gradient(90deg, rgba(244, 190, 100, 0.34), rgba(88, 226, 191, 0.36), rgba(255, 130, 96, 0.42));
    cursor: pointer;
  }
  input.shikigami-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #fff4cf, var(--gold));
    border: 2px solid #161006;
    box-shadow: 0 0 12px rgba(244, 190, 100, 0.72);
    cursor: grab;
  }
  input.shikigami-range::-moz-range-thumb {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--gold);
    border: 2px solid #161006;
    box-shadow: 0 0 12px rgba(244, 190, 100, 0.72);
    cursor: grab;
  }

  /* =========================================================================
     COLLAPSIBLE CALIBRATION & TELEMETRY LAB DRAWER
     ========================================================================= */
  .lab-drawer {
    background: var(--surface-1);
    border: 1px solid var(--border-hair);
    border-radius: 14px;
    box-shadow: var(--shadow-card);
    overflow: hidden;
  }
  .lab-drawer summary {
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 16px;
    cursor: pointer;
    font-weight: 700;
    font-size: 12.5px;
    color: var(--text-secondary);
    background: linear-gradient(90deg, rgba(20, 27, 37, 0.72), rgba(13, 18, 26, 0.72));
  }
  .lab-drawer summary::-webkit-details-marker { display: none; }
  .lab-drawer summary::after {
    content: "展開 ▾";
    font-size: 11px;
    color: var(--gold);
    padding: 2px 9px;
    border-radius: 999px;
    border: 1px solid var(--border-hair);
  }
  .lab-drawer[open] summary::after { content: "閉じる ▴"; }

  .lab-body {
    padding: 14px 16px 16px;
    border-top: 1px solid var(--border-hair);
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  @media (max-width: 960px) { .lab-body { grid-template-columns: 1fr; } }
  .lab-subbox {
    background: rgba(9, 13, 18, 0.76);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 11px;
    padding: 12px 13px;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .lab-subbox.is-wide { grid-column: 1 / -1; }
  .lab-subbox h3 { font-size: 12px; color: var(--gold-bright); }
  .sliders {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    font-size: 11.5px;
    color: var(--text-secondary);
  }
  .sliders input[type="range"] { width: 100%; accent-color: var(--gold); margin-top: 4px; }
  pre.telemetry {
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.55;
    color: #bfe8dc;
    white-space: pre-wrap;
  }
  .cap-controls { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
  .cap-log {
    font-size: 11.5px;
    color: var(--text-secondary);
    display: flex;
    flex-direction: column;
    gap: 5px;
    max-height: 140px;
    overflow-y: auto;
  }
  .cap-row {
    padding: 5px 9px;
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.04);
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .cap-row.ok { border-left: 3px solid var(--jade); }
  .cap-row.ng { border-left: 3px solid var(--crimson); }
  .cap-badge {
    font-weight: 800;
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.08);
  }

  @media (forced-colors: active) {
    .stage-shell, .slider-panel, .score-card, .dojo-header, .lab-drawer { border: 2px solid CanvasText; }
    .sc-fill, .hold-fill { background: Highlight; }
  }
</style>
</head>
<body>
  <div class="page-shell">
    <header class="dojo-header">
      <div class="brand-group">
        <div class="brand-seal" aria-hidden="true">⛩️</div>
        <div>
          <div class="brand-kicker">SHADOW WATCH · TEN SHADOWS GESTURE DOJO</div>
          <h1>十種影法術・手印道場</h1>
        </div>
      </div>

      <div class="header-right">
        <div class="mastery-pill" aria-label="習得進捗">
          <span class="mastery-label">習得</span>
          <strong id="masteryCount" class="mastery-count">0 / 9</strong>
          <div id="masteryPips" class="mastery-pips" aria-hidden="true"></div>
        </div>
        <button id="btnSound" type="button" aria-pressed="true">🔊 音 ON</button>
        <button id="btnStart" class="btn-gold" type="button">📷 カメラ起動</button>
        <a class="nav-link" href="./shadow-watch.html">← ゲーム本編</a>
      </div>
    </header>

    <!-- Twin Side-by-Side Stages: Camera Mirror (Left) + Pre-allocated 3D Shikigami Altar (Right) -->
    <main class="twin-stages">
      <section class="stage-shell" aria-label="手印カメラ">
        <div id="camWrap" class="stage-viewport cam-wrap">
          <div class="cam-hud-top">
            <span id="camStatusPill" class="cam-pill">● 待機中</span>
            <span class="cam-pill"><span class="dot-left">● 左手</span><span class="dot-right">● 右手</span></span>
          </div>
          <video id="camVideo" autoplay playsinline muted class="hidden"></video>
          <canvas id="labCanvas" width="640" height="480"></canvas>
          <div id="countdownOverlay" class="countdown hidden">3</div>
        </div>

        <div class="charge-strip">
          <span>顕現チャージ</span>
          <div class="hold-track" aria-hidden="true"><div id="holdBarFill" class="hold-fill"></div></div>
          <span id="holdSignLabel" class="hold-sign-label">—</span>
        </div>
      </section>

      <section class="stage-shell" aria-label="式神3D顕現枠">
        <div id="altarFrame" class="stage-viewport altar-frame">
          <canvas id="altar3dCanvas" aria-label="式神3D顕現祭壇（ドラッグで360度回転）"></canvas>

          <div id="altarEmptyState" class="altar-empty">
            <span class="altar-empty-title">式神顕現枠</span>
            <span class="altar-empty-sub">手印認識成功でここに対応式神が顕現</span>
          </div>

          <div id="altarOverlayTop" class="altar-overlay-top hidden">
            <div class="altar-title-block">
              <span id="altarChant" class="altar-chant"></span>
              <h2 id="altarTitle" class="altar-title"></h2>
              <span id="altarEn" class="altar-en"></span>
            </div>
            <div class="altar-controls">
              <span id="altarConfChip" class="altar-chip"></span>
              <button id="btnAltarAttack" class="altar-mini-btn" type="button" title="技モーション再生">⚡ 技</button>
              <button id="btnAltarClear" class="altar-mini-btn" type="button" title="祭壇を空にする" aria-label="祭壇を空にする">✕</button>
            </div>
          </div>

          <div id="altarOverlayBottom" class="altar-overlay-bottom hidden">
            <div id="altarStatsRow" class="altar-stats-row"></div>
            <div id="altarRoleLine" class="altar-role-line"></div>
          </div>
        </div>

        <div class="altar-footer-bar">
          <span>🖱️ 祭壇ドラッグで360°回転</span>
          <span>連続認識対応（中断なし）</span>
        </div>
      </section>
    </main>

    <!-- Horizontal Shikigami Slider Selector -->
    <section class="slider-panel" aria-label="式神手印スライダー">
      <div class="slider-header">
        <div class="active-tip-bar">
          <strong id="tipTargetName" class="tip-target-name">🐺 玉犬・渾</strong>
          <span id="tipShort" class="tip-short">両手で犬横顔・親指2本立て</span>
          <span id="tipDetail" class="tip-detail"></span>
        </div>
        <label class="toggle-label">
          <input id="strictTargetToggle" type="checkbox" />
          <span>選択中の手印のみ顕現</span>
        </label>
      </div>

      <div class="carousel-row">
        <button id="btnSlidePrev" class="slide-nav-btn" type="button" aria-label="前の式神">‹</button>
        <div id="scoresGrid" class="scores-slider" role="region" aria-label="全9式神手印スライダー"></div>
        <button id="btnSlideNext" class="slide-nav-btn" type="button" aria-label="次の式神">›</button>
      </div>

      <div class="scrub-bar">
        <span class="scrub-label">式神スライド選択（キー 1〜9 / ←→）</span>
        <input id="shikigamiRange" class="shikigami-range" type="range" min="0" max="8" step="1" value="0" aria-label="式神選択スライダー" />
        <span id="sliderIndexLabel" class="scrub-count">1 / 9</span>
      </div>
    </section>

    <!-- Collapsible Calibration & Telemetry Lab -->
    <details class="lab-drawer">
      <summary>🛠 調整・診断ラボ（採用しきい値・キープ時間・幾何テレメトリ・実機ポーズ記録JSON）</summary>
      <div class="lab-body">
        <div class="lab-subbox">
          <h3>🎚️ 認識感度・キープ時間</h3>
          <div class="sliders">
            <label>採用しきい値：<strong id="thresholdVal">54%</strong>
              <input id="thresholdSlider" type="range" min="35" max="80" value="54" />
            </label>
            <label>顕現キープ時間：<strong id="holdVal">0.42s</strong>
              <input id="holdSlider" type="range" min="0.15" max="0.80" step="0.05" value="0.42" />
            </label>
          </div>
        </div>

        <div class="lab-subbox">
          <h3>📐 リアルタイム幾何テレメトリ</h3>
          <pre id="telemetryBox" class="telemetry">カメラ待機中…</pre>
        </div>

        <div class="lab-subbox is-wide">
          <h3>📸 実機ポーズ記録（JSON出力）</h3>
          <div class="cap-controls">
            <select id="targetSelect" aria-label="記録する意図手印"></select>
            <button id="btnCapture3s" class="btn-gold" type="button">⏱ 3秒後に記録</button>
            <button id="btnCaptureNow" type="button">📸 今すぐ記録 (Space)</button>
            <button id="btnCopyJson" type="button">📋 記録データをコピー (0件)</button>
            <button id="btnClearCaptures" type="button">🗑️ クリア</button>
          </div>
          <div id="captureLog" class="cap-log"></div>
        </div>
      </div>
    </details>
  </div>

  <script>${safeJs}</script>
</body>
</html>`;

fs.writeFileSync(outPath, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built gesture lab: ${outPath} (${kb} KB)`);
