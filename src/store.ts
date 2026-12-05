// Zentraler Datenspeicher: lokal (localStorage) + Abgleich mit Dropbox.
import { useSyncExternalStore } from 'react';
import { DROPBOX_EINKAUF, DROPBOX_FILE } from './config';
import { basicsInZettel, parseEinkauf, uebernehmeEinkauf } from './einkauf';
import * as dbx from './dropbox';
import {
  Data, Id, List, Task, INBOX_ID, emptyData, festeListe, mergeData, normalize, now, nextDue, parseData, today, uid,
} from './model';

export type SyncStatus = 'local' | 'syncing' | 'ok' | 'error' | 'offline';
export interface Snapshot {
  data: Data;
  status: SyncStatus;
  message?: string;
  lastSync?: string;
  account?: string;
}

const LS_DATA = 'rtodo.data';
const LS_REV = 'rtodo.rev';
const LS_DIRTY = 'rtodo.dirty';
const LS_LAST = 'rtodo.lastSync';
const LS_EINKAUF = 'rtodo.einkauf.erledigt'; // schon übernommene Dateien (falls Löschen scheitert)

function loadLocal(): Data {
  try {
    const t = localStorage.getItem(LS_DATA);
    if (t) return parseData(t);
  } catch { /* ignore */ }
  return normalize(emptyData());
}

class Store {
  private data = loadLocal();
  private rev = localStorage.getItem(LS_REV);
  private dirty = localStorage.getItem(LS_DIRTY) === '1';
  private listeners = new Set<() => void>();
  private timer?: number;
  private running = false;
  private again = false;
  private snap: Snapshot = {
    data: this.data,
    status: dbx.isConnected() ? 'ok' : 'local',
    account: dbx.accountName(),
    lastSync: localStorage.getItem(LS_LAST) ?? undefined,
  };

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  getSnapshot = () => this.snap;

  private emit(p: Partial<Snapshot> = {}) {
    this.snap = { ...this.snap, data: this.data, account: dbx.accountName(), ...p };
    this.listeners.forEach((l) => l());
  }

  private persist() {
    localStorage.setItem(LS_DATA, JSON.stringify(this.data));
    localStorage.setItem(LS_DIRTY, this.dirty ? '1' : '0');
    if (this.rev) localStorage.setItem(LS_REV, this.rev);
    else localStorage.removeItem(LS_REV);
  }

  private commit(next: Data) {
    this.data = next;
    this.dirty = true;
    this.persist();
    this.emit();
    if (dbx.isConnected()) {
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.sync(), 1200);
    }
  }

  // ---------- Abgleich ----------

  async sync(): Promise<void> {
    if (!dbx.isConnected()) return this.emit({ status: 'local' });
    if (this.running) { this.again = true; return; }
    this.running = true;
    this.emit({ status: 'syncing' });
    try {
      await this.holeEinkauf();
      for (let attempt = 0; ; attempt++) {
        const remoteRev = await dbx.getRev(DROPBOX_FILE);
        if (remoteRev && remoteRev === this.rev && !this.dirty) break; // nichts zu tun
        const base = this.data;
        let remote: Data | null = null;
        if (remoteRev && remoteRev !== this.rev) {
          const txt = await dbx.download(DROPBOX_FILE);
          remote = txt ? parseData(txt) : null;
        }
        const merged = remote ? mergeData(base, remote) : normalize(base);
        const mergedJson = JSON.stringify(merged);
        let newRev = remoteRev;
        const needUpload = this.dirty || !remoteRev || (remote !== null && mergedJson !== JSON.stringify(remote));
        if (needUpload) {
          try {
            newRev = await dbx.upload(DROPBOX_FILE, mergedJson, remoteRev);
          } catch (e) {
            if (e instanceof dbx.ConflictError && attempt < 3) continue;
            throw e;
          }
        }
        const changedMeanwhile = this.data !== base;
        this.data = changedMeanwhile ? mergeData(merged, this.data) : merged;
        this.rev = newRev;
        this.dirty = changedMeanwhile;
        this.persist();
        break;
      }
      const last = new Date().toISOString();
      localStorage.setItem(LS_LAST, last);
      this.emit({ status: 'ok', lastSync: last, message: undefined });
    } catch (e) {
      const offline = e instanceof TypeError || !navigator.onLine;
      this.emit({
        status: dbx.isConnected() ? (offline ? 'offline' : 'error') : 'local',
        message: offline ? 'Keine Verbindung – Änderungen werden später übertragen.' : (e as Error).message,
      });
    } finally {
      this.running = false;
      if (this.again) { this.again = false; void this.sync(); }
    }
  }

  /** „Leerer Kühlschrank“: offene Artikel aus EINKAUF BASICS in den Einkaufszettel. Gibt die Anzahl zurück. */
  basicsUebernehmen(): number {
    const { data, anzahl } = basicsInZettel(this.data);
    if (anzahl) this.commit(data);
    return anzahl;
  }

  /** Holt Zutaten aus der Rezepte-App ab und sortiert sie in den Einkaufszettel ein. */
  private async holeEinkauf() {
    const dateien = (await dbx.listFolder(DROPBOX_EINKAUF)).filter((n) => n.endsWith('.json')).sort();
    if (!dateien.length) return;
    const erledigt: string[] = JSON.parse(localStorage.getItem(LS_EINKAUF) ?? '[]');
    for (const name of dateien) {
      const pfad = `${DROPBOX_EINKAUF}/${name}`;
      if (!erledigt.includes(name)) {
        const text = await dbx.download(pfad);
        if (text) {
          try {
            this.commitOhneSync(uebernehmeEinkauf(this.data, name.replace(/\.json$/, ''), parseEinkauf(text)));
          } catch (e) {
            console.warn('Einkaufsdatei übersprungen:', name, e);
          }
        }
        erledigt.push(name);
        localStorage.setItem(LS_EINKAUF, JSON.stringify(erledigt.slice(-200)));
      }
      await dbx.deleteFile(pfad);
    }
  }

  private commitOhneSync(next: Data) {
    this.data = next;
    this.dirty = true;
    this.persist();
    this.emit();
  }

  async disconnect() {
    await dbx.logout();
    this.rev = null;
    this.dirty = true;
    this.persist();
    this.emit({ status: 'local', message: undefined });
  }

  // ---------- Aufgaben ----------

  private setTasks(fn: (ts: Task[]) => Task[]) {
    this.commit({ ...this.data, tasks: fn(this.data.tasks) });
  }

  addTask(p: Partial<Task> & { title: string }): Id {
    const t: Task = {
      id: uid(), listId: INBOX_ID, note: '', done: false, important: false, steps: [],
      order: -Date.now(), createdAt: now(), updatedAt: now(), ...p,
    };
    this.setTasks((ts) => [...ts, t]);
    return t.id;
  }

  updateTask(id: Id, patch: Partial<Task>) {
    this.setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now() } : t)));
  }

  toggleDone(id: Id) {
    const t = this.data.tasks.find((x) => x.id === id);
    if (!t) return;
    if (t.done) return this.updateTask(id, { done: false, doneAt: undefined });
    const ts = now();
    this.setTasks((all) => {
      const out = all.map((x) => (x.id === id ? { ...x, done: true, doneAt: ts, updatedAt: ts, recurrence: undefined } : x));
      if (t.recurrence) {
        // Wiederkehrende Aufgabe: nächstes Vorkommen anlegen
        out.push({
          ...t, id: uid(), done: false, doneAt: undefined, myDay: undefined,
          due: nextDue(t.due ?? today(), t.recurrence),
          steps: t.steps.map((s) => ({ ...s, id: uid(), done: false })),
          createdAt: ts, updatedAt: ts,
        });
      }
      return out;
    });
  }

  deleteTask(id: Id) {
    this.updateTask(id, { deleted: true });
  }

  /** Löscht alle Einträge einer Liste – offene und erledigte. Gibt die Anzahl zurück. */
  clearList(listId: Id): number {
    const ts = now();
    let n = 0;
    const tasks = this.data.tasks.map((t) => {
      if (t.listId !== listId || t.deleted) return t;
      n++;
      return { ...t, deleted: true, updatedAt: ts };
    });
    if (n) this.commit({ ...this.data, tasks });
    return n;
  }

  // ---------- Listen ----------

  addList(name: string): Id {
    const order = Math.max(0, ...this.data.lists.map((l) => l.order)) + 1;
    const l: List = { id: uid(), name, order, createdAt: now(), updatedAt: now() };
    this.commit({ ...this.data, lists: [...this.data.lists, l] });
    return l.id;
  }

  updateList(id: Id, patch: Partial<List>) {
    this.commit({
      ...this.data,
      lists: this.data.lists.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: now() } : l)),
    });
  }

  deleteList(id: Id) {
    const l = this.data.lists.find((x) => x.id === id);
    if (id === INBOX_ID || (l && festeListe(l))) return;
    const ts = now();
    this.commit({
      ...this.data,
      lists: this.data.lists.map((l) => (l.id === id ? { ...l, deleted: true, updatedAt: ts } : l)),
      tasks: this.data.tasks.map((t) => (t.listId === id ? { ...t, deleted: true, updatedAt: ts } : t)),
    });
  }

  /** Übernimmt importierte Daten (gleiche IDs werden aktualisiert). */
  importData(d: Data) {
    this.commit(mergeData(this.data, d));
  }

  exportJson() {
    return JSON.stringify(normalize(this.data), null, 2);
  }
}

export const store = new Store();
export const useStore = () => useSyncExternalStore(store.subscribe, store.getSnapshot);
