# Ralfs TODO App („Ralfs To Do“) – Projektwissen für Claude

Eigener Nachfolger von Microsoft To Do: PWA auf GitHub Pages, Daten in Ralfs Dropbox, kein Server.
Adresse: https://ralpfwagner-creator.github.io/ralfs-todo/
Ausführlich: `README.md`, `docs/ANLEITUNG-Installation.md`, `docs/TECHNIK-Entwicklung.md`. Übersicht: `..\PROJEKTE.md`.

## Technik und Ablauf
- Vite + TypeScript (`src/`), Service Worker `sw.ts`, Dev-Server `npm run dev` → http://localhost:5173/.
- `git push` auf `main` veröffentlicht über GitHub Actions (`.github/`).
- Einkaufszettel bekommt Zutaten aus „Ralfs Rezepte“; feste Listen EINKAUFSZETTEL und EINKAUF BASICS.

## Regeln
- `export/` enthält die Microsoft-To-Do-Sicherung vom 30.11.2026 (privat, nicht im Git) – nicht löschen.

## Stand (18.12.2026)
- Sauber committet und gepusht; letzte Änderung: Notanzeige statt weißem Bildschirm, Selbstheilung der Offline-Kopie.
