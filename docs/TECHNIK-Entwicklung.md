# Ralfs To Do – Technik und Weiterentwicklung

## Überblick

```
 PC (Edge-App)      iPhone (Home-Bildschirm)      Android (Chrome-App)
        \                    |                          /
         \                   |                         /
          +---------- Dropbox-API (direkt) -----------+
                             |
          Dropbox/Apps/Ralfs TODO App/todo-data.json

 GitHub Pages  ->  liefert nur das Programm (HTML/JS/CSS), keine Daten
```

- **Programm:** React + TypeScript, gebaut mit Vite. Es ist eine PWA (Progressive Web App)
  mit Service Worker, deshalb installierbar und offline nutzbar.
- **Hosting:** GitHub Pages, Repository https://github.com/ralpfwagner-creator/ralfs-todo
  (öffentlich, enthält nur Code).
- **Daten:** eine JSON-Datei im Dropbox-App-Ordner. Es gibt keinen eigenen Server und keine
  laufenden Kosten.
- **Anmeldung bei Dropbox:** OAuth 2 mit PKCE direkt aus dem Browser. Der „App key“ ist
  öffentlich, ein „App secret“ wird nicht verwendet.

## Konfiguration und Zugänge

| Was | Wo |
|---|---|
| Dropbox-App „Ralfs TODO App“ | https://www.dropbox.com/developers/apps |
| Rechte der Dropbox-App | `files.metadata.read`, `files.content.read`, `files.content.write` (nur App-Ordner) |
| Redirect URIs der Dropbox-App | `https://ralpfwagner-creator.github.io/ralfs-todo/` und `http://localhost:5173/` |
| App key im Code | `src/config.ts` → `DROPBOX_APP_KEY` |
| Datendatei | `src/config.ts` → `DROPBOX_FILE` = `/todo-data.json` |
| GitHub-Repository | https://github.com/ralpfwagner-creator/ralfs-todo |
| Veröffentlichung | GitHub → Settings → Pages → Source: **GitHub Actions** |
| Veröffentlichungs-Läufe | https://github.com/ralpfwagner-creator/ralfs-todo/actions |

## Projektaufbau

| Pfad | Inhalt |
|---|---|
| `src/model.ts` | Datenmodell (Listen, Aufgaben, Schritte), Datumslogik, Wiederholungen, Zusammenführen |
| `src/store.ts` | Zentraler Speicher: lokal in `localStorage`, Abgleich mit Dropbox, alle Änderungsaktionen |
| `src/dropbox.ts` | Dropbox-Anmeldung, Token-Erneuerung, Lesen und Schreiben der Datei |
| `src/views.ts` | Ansichten (Mein Tag, Wichtig, Geplant, Listen, Suche) und Zähler |
| `src/importMs.ts` | Import der Microsoft-To-Do-Sicherung |
| `src/components/` | Oberfläche: `Sidebar`, `TaskView`, `TaskRow`, `TaskDetail`, `SettingsDialog`, `Background` |
| `src/styles.css` | Gestaltung inkl. Handy-Layout (unter 760 px Breite) |
| `src/main.tsx` | Start, Rückkehr von der Dropbox-Anmeldung, Abgleich-Zeitplan |
| `public/` | Icons und Favicon (erzeugt, nicht von Hand bearbeiten) |
| `design/icons/` | Icon-Entwürfe. **`app-icon.svg` ist die Vorlage** für alle Icons |
| `tools/export-mstodo.ps1` | Sicherung aus Microsoft To Do über die Microsoft-Graph-API |
| `tools/render-icons.ps1` | Erzeugt alle Icon-Größen aus `design/icons/app-icon.svg` |
| `.github/workflows/deploy.yml` | Baut und veröffentlicht bei jedem Push auf `main` |
| `export/` | Lokale Microsoft-Sicherungen (**nicht** im Git-Repository) |

## Datenformat (`todo-data.json`)

```jsonc
{
  "version": 1,
  "lists": [
    { "id": "inbox", "name": "Aufgaben", "order": 0, "createdAt": "…", "updatedAt": "…" }
  ],
  "tasks": [
    {
      "id": "…", "listId": "inbox", "title": "Rechnungen November", "note": "",
      "done": false, "doneAt": null, "important": false,
      "myDay": "2026-11-30",          // Datum, an dem sie zu "Mein Tag" kam
      "due": "2026-12-01",            // Fälligkeit (Tag, ohne Uhrzeit)
      "remindAt": "…ISO…",            // Erinnerung (noch ohne Benachrichtigung)
      "recurrence": { "type": "weekly", "interval": 1 },  // daily | weekdays | weekly | monthly | yearly
      "steps": [ { "id": "…", "title": "…", "done": false } ],
      "order": -1764487291000,        // kleiner = weiter oben
      "createdAt": "…", "updatedAt": "…",
      "deleted": true                 // nur bei gelöschten Einträgen (Lösch-Markierung)
    }
  ]
}
```

- Artikel im Einkaufszettel haben zusätzlich `kategorie` (Abteilung, z. B. „Gemüse & Kräuter“) und,
  wenn sie aus der Rezepte-App kommen, `einkauf: { name, menge, einheit }` zum Zusammenzählen.
- Die Liste `inbox` („Aufgaben“) gibt es immer, sie kann nicht gelöscht werden.
- Aus Microsoft importierte Einträge haben IDs mit `ms:`-Präfix. Ein erneuter Import
  aktualisiert sie, statt sie zu verdoppeln.

## Abgleich (Sync)

1. Jede Änderung wird sofort lokal gespeichert und als „noch nicht übertragen“ markiert.
2. Etwa 1,2 Sekunden nach der letzten Änderung, beim Öffnen, alle 30 Sekunden und wenn das
   Gerät wieder online ist, läuft der Abgleich:
   - Die Revision der Datei in Dropbox wird abgefragt. Ist sie unverändert und gibt es keine
     lokalen Änderungen, passiert nichts weiter.
   - Sonst wird die Datei geladen und **pro Liste und Aufgabe zusammengeführt**: Es gewinnt
     die Fassung mit dem neueren `updatedAt`.
   - Das Ergebnis wird hochgeladen, und zwar **nur, wenn die Datei seit dem Lesen nicht
     verändert wurde** (Dropbox-Modus `update` mit Revision). Hat ein anderes Gerät
     dazwischen geschrieben, beginnt der Ablauf von vorn (bis zu 3 Versuche).
3. Gelöschtes bleibt 60 Tage als Lösch-Markierung (`deleted: true`) in der Datei, damit ein
   Gerät, das länger offline war, die Einträge nicht wiederbelebt.

## Einkaufszettel und Rezepte-App (`src/einkauf.ts`)

- Jede Liste mit „einkauf“ im Namen (z. B. **EINKAUFSZETTEL**) wird nach Abteilungen gruppiert
  angezeigt: Obst, Gemüse & Kräuter, Brot, Fleisch, Fisch, Milchprodukte & Eier, Tiefkühl, Nudeln/Reis,
  Backen, Nüsse, Konserven, Öl/Saucen, Gewürze, Getränke, Haushalt, Sonstiges. Die Abteilung wird über
  Stichwörter aus dem Namen erraten und lässt sich im Detailbereich (🛒-Auswahl) ändern.
- **Feste Listen:** `EINKAUFSZETTEL` und `EINKAUF BASICS` stehen immer direkt unter „Aufgaben“,
  haben ein Warenkorb-Symbol und lassen sich weder löschen noch umbenennen. Sie werden am Namen
  erkannt (`FESTE_LISTEN` in `src/model.ts`) und beim Laden angelegt, falls es sie nicht gibt.
- **„Leerer Kühlschrank“** (Knopf im EINKAUFSZETTEL) kopiert alle offenen Artikel aus EINKAUF BASICS in
  den Einkaufszettel und sortiert sie ein. Was dort schon offen steht, wird nicht doppelt angelegt;
  die Basics bleiben als Vorlage stehen.
- **Exportieren** (Teilen-Knopf im EINKAUFSZETTEL): offene Artikel als Text nach Abteilungen
  (`einkaufText`). Teilen-Menü des Geräts (wo der Browser es kann, z. B. iPhone/Android), Kopieren,
  E-Mail, WhatsApp oder als `.txt`-Datei.
- **Warenkorb der Rezepte-App:** Sie legt je Klick eine Datei in `Apps/Ralfs TODO App/einkauf/` ab
  (`{ version, erstellt, rezept: { id, titel, portionen }, zutaten: [{ name, menge, einheit }] }`).
  Beim Abgleich (`store.holeEinkauf`) wird jede Zutat ein eigener Eintrag im Einkaufszettel; gleiche
  offene Artikel (Name + Einheit) werden zusammengezählt. Danach wird die Datei gelöscht.
- Dafür meldet sich die Rezepte-App mit dem App key dieser Dropbox-App an. In der Dropbox-App
  „Ralfs TODO App“ müssen deshalb auch `https://ralpfwagner-creator.github.io/ralfs-rezepte/` und
  `http://localhost:5180/` als Redirect URIs eingetragen sein.

## Weiterentwickeln auf einem neuen PC

### Einmalig einrichten
1. Installieren:
   - **Git für Windows:** https://git-scm.com
   - **Node.js LTS** (Version 22 oder neuer): https://nodejs.org
2. Projekt holen:
   ```powershell
   git clone https://github.com/ralpfwagner-creator/ralfs-todo.git "Ralfs TODO App"
   ```
   ```powershell
   cd "Ralfs TODO App"
   ```
   ```powershell
   npm install
   ```
3. Für Commits die anonyme GitHub-Adresse eintragen, damit die echte E-Mail nicht öffentlich wird:
   ```powershell
   git config user.name "Ralf Wagner"
   ```
   ```powershell
   git config user.email "363139620+ralpfwagner-creator@users.noreply.github.com"
   ```

### Entwickeln und testen
```powershell
npm run dev
```
Dann http://localhost:5173/ öffnen. Die Entwicklungsfassung kann sich ebenfalls mit Dropbox
verbinden und arbeitet dann **mit denselben echten Daten**.

Prüfen, ob alles fehlerfrei baut:
```powershell
npm run build
```

### Veröffentlichen
```powershell
git add -A
```
```powershell
git commit -m "Beschreibung der Änderung"
```
```powershell
git push
```
GitHub baut und veröffentlicht automatisch in 1–2 Minuten. Den Fortschritt siehst du unter
„Actions“ im Repository. Installierte Apps laden die neue Version beim nächsten Öffnen.
Beim ersten `git push` auf einem neuen PC öffnet sich das GitHub-Anmeldefenster
(„Authorize Git Credential Manager“). Dort auf **Authorize** klicken.

### App-Symbol ändern
1. `design/icons/app-icon.svg` bearbeiten (Vorlage 512 × 512, Farben: Dunkelblau `#121a2e`,
   Gelb `#f2b21b`, Dunkelgelb `#d18d10`, Weiß).
2. Icons neu erzeugen (dafür muss Microsoft Edge installiert sein):
   ```powershell
   npm run icons
   ```
3. Committen und pushen.

### Microsoft-To-Do-Sicherung erneut ziehen
Das geht nur, solange Microsoft To Do noch läuft:
```powershell
powershell -ExecutionPolicy Bypass -File .\tools\export-mstodo.ps1
```
Die Datei landet in `export/`. In der App über ⚙ → „Aus Microsoft To Do importieren …“
einlesen. Das lässt sich beliebig oft wiederholen, ohne dass Aufgaben doppelt angelegt werden.

Was der Export **nicht** enthält, weil Microsoft es nicht herausgibt: die Liste „Erste
Schritte“, die Zuordnung zu „Mein Tag“ und Dateianhänge.

## Bekannte Grenzen und Ideen für später

- **Erinnerungen ohne Benachrichtigung:** Ohne eigenen Server kann keine Push-Nachricht
  verschickt werden. Mögliche Lösungen: ein Kalender-Abo (`.ics`-Datei in Dropbox) oder ein
  kostenloser Cloudflare Worker für Web-Push.
- **Eingabe in normaler Sprache**, z. B. „Rechnungen morgen 9 Uhr !wichtig #MONEY“.
- **Listen teilen** (z. B. Einkaufsliste mit Petra) und **Listengruppen/Ordner**.
- **Reihenfolge per Ziehen** (Drag & Drop) für Aufgaben und Listen.
- **Kalenderansicht** für geplante Aufgaben.
