import { useRef, useState } from 'react';
import * as dbx from '../dropbox';
import { importMsExport } from '../importMs';
import { Snapshot, store } from '../store';
import * as I from '../icons';

export function SettingsDialog({ snap, onClose }: { snap: Snapshot; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const connected = dbx.isConnected();

  const onImport = async (f: File) => {
    try {
      const r = importMsExport(JSON.parse(await f.text()));
      store.importData(r.data);
      setMsg(`Importiert: ${r.lists} Listen, ${r.tasks} Aufgaben.`);
    } catch (e) {
      setMsg('Import fehlgeschlagen: ' + (e as Error).message);
    }
  };

  const backup = () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ralfs-todo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-head">
          <h2>Einstellungen</h2>
          <button className="icon-btn" onClick={onClose}><I.Close /></button>
        </div>

        <section>
          <h3>Dropbox-Synchronisierung</h3>
          {!dbx.isConfigured() ? (
            <p className="hint">Noch kein Dropbox-App-Key eingetragen (src/config.ts). Die Daten bleiben bis dahin nur auf diesem Gerät.</p>
          ) : connected ? (
            <>
              <p>Verbunden{snap.account ? ` als ${snap.account}` : ''}. Daten liegen in <code>Dropbox/Apps/…/todo-data.json</code>.</p>
              <p className="hint">
                Letzter Abgleich: {snap.lastSync ? new Date(snap.lastSync).toLocaleString('de-DE') : '–'}
                {snap.message && <><br /><span className="overdue">{snap.message}</span></>}
              </p>
              <div className="btn-row">
                <button className="btn primary" onClick={() => store.sync()}><I.Sync size={16} /> Jetzt synchronisieren</button>
                <button className="btn" onClick={() => confirm('Dropbox-Verbindung auf diesem Gerät trennen? Die Daten bleiben in Dropbox erhalten.') && store.disconnect()}>Trennen</button>
              </div>
            </>
          ) : (
            <>
              <p className="hint">Verbinde die App mit deiner Dropbox, damit alle Geräte dieselben Aufgaben sehen.</p>
              <div className="btn-row">
                <button className="btn primary" onClick={() => dbx.startLogin()}><I.Cloud size={16} /> Mit Dropbox verbinden</button>
              </div>
            </>
          )}
        </section>

        <section>
          <h3>Daten</h3>
          <div className="btn-row">
            <button className="btn" onClick={() => fileRef.current?.click()}>Aus Microsoft To Do importieren …</button>
            <button className="btn" onClick={backup}>Sicherung herunterladen</button>
          </div>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ''; }} />
          {msg && <p className="hint">{msg}</p>}
          <p className="hint">Den Import kannst du beliebig oft wiederholen – bereits importierte Aufgaben werden nur aktualisiert, nicht doppelt angelegt.</p>
        </section>
      </div>
    </div>
  );
}
