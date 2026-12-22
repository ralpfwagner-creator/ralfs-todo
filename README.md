# Ralfs To Do

Eigener Nachfolger von Microsoft To Do: eine installierbare Web-App (PWA) für Windows,
iPhone und Android. Die Aufgaben liegen in der eigenen Dropbox und werden zwischen allen
Geräten abgeglichen. Es gibt keinen eigenen Server und keine laufenden Kosten.

**App öffnen:** https://ralpfwagner-creator.github.io/ralfs-todo/

## Dokumentation

| Dokument | Für wen / wofür |
|---|---|
| [docs/ANLEITUNG-Installation.md](docs/ANLEITUNG-Installation.md) | **App auf neuem PC, iPhone oder Android einrichten**, Bedienung und Hilfe bei Problemen |
| [docs/TECHNIK-Entwicklung.md](docs/TECHNIK-Entwicklung.md) | Aufbau, Datenformat, Abgleich, Weiterentwickeln auf neuem PC, Veröffentlichen, Icons |

## Funktionen

- Ansichten **Mein Tag**, **Wichtig**, **Geplant** (gruppiert nach Überfällig, Heute, Morgen, Diese Woche, Später), **Aufgaben** und eigene Listen
- Aufgaben mit Schritten, Notiz, Fälligkeit, Erinnerung, Wiederholung, Stern und Verschieben in andere Listen
- Listen anlegen, umbenennen (Doppelklick auf den Titel) und löschen
- Suche über Titel, Notizen und Schritte
- **Einkaufszettel** nach Abteilungen sortiert; Zutaten kommen per Warenkorb-Knopf direkt aus „Ralfs Rezepte“
- Feste Listen **EINKAUFSZETTEL** und **EINKAUF BASICS** ganz oben; Knopf **„Leerer Kühlschrank“** übernimmt alle Basics in den Einkaufszettel
- Einkaufszettel **exportieren und weiterleiten**: Teilen, Kopieren, E-Mail, WhatsApp oder Textdatei, der **Mülleimer** daneben leert den Einkaufszettel komplett (auch Erledigtes, mit Sicherheitsabfrage)
- Offline nutzbar, Abgleich über Dropbox, Handy-Ansicht
- Import der Microsoft-To-Do-Sicherung, Sicherung als Datei herunterladen

## Schnellstart für Entwicklung

```powershell
npm install
```
```powershell
npm run dev
```

Danach http://localhost:5173/ öffnen. Jeder `git push` auf `main` veröffentlicht automatisch
über GitHub Pages. Details stehen in [docs/TECHNIK-Entwicklung.md](docs/TECHNIK-Entwicklung.md).

## Stand

| Datum | Meilenstein |
|---|---|
| 30.11.2026 | Microsoft To Do gesichert (19 Listen, 330 Aufgaben), erste Version mit Dropbox-Sync, veröffentlicht auf GitHub Pages, App-Symbol „Notizblock“ |
