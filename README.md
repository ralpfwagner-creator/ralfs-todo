# Ralfs To Do

Nachbau von Microsoft To Do als installierbare Web-App (PWA). Die Daten liegen als
`todo-data.json` im Dropbox-App-Ordner und werden zwischen allen Geräten abgeglichen.

## Starten (Entwicklung)

```powershell
npm install
npm run dev
```

Dann http://localhost:5173/ öffnen.

## Aufbau

| Datei | Inhalt |
|---|---|
| `src/model.ts` | Datenmodell, Datumslogik, Zusammenführen zweier Stände |
| `src/store.ts` | Lokaler Speicher + Abgleich mit Dropbox (alle 30 s, beim Öffnen, nach Änderungen) |
| `src/dropbox.ts` | Dropbox-Anmeldung (OAuth PKCE, ohne Server) und Datei-Zugriff |
| `src/importMs.ts` | Import der Microsoft-To-Do-Sicherung |
| `src/components/` | Oberfläche |
| `src/config.ts` | **Dropbox App key** eintragen |
| `tools/export-mstodo.ps1` | Sicherung aus Microsoft To Do ziehen |
| `tools/make-icons.mjs` | App-Icons erzeugen (`npm run icons`) |

## Abgleich

Jede Liste und Aufgabe trägt einen Änderungszeitstempel. Ändern zwei Geräte gleichzeitig,
werden die Stände pro Aufgabe zusammengeführt (neueste Änderung gewinnt). Gelöschtes wird
60 Tage lang als Lösch-Markierung aufbewahrt, damit es nicht von einem alten Gerät
zurückkommt.
