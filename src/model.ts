// Datenmodell, Datums-Helfer und Zusammenführen (Merge) von Ständen.

export type Id = string;

export interface List {
  id: Id;
  name: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface Step {
  id: Id;
  title: string;
  done: boolean;
}

export type RecurrenceType = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';
export interface Recurrence {
  type: RecurrenceType;
  interval: number;
}

export interface Task {
  id: Id;
  listId: Id;
  title: string;
  note: string;
  done: boolean;
  doneAt?: string;
  important: boolean;
  /** Datum (YYYY-MM-DD), an dem die Aufgabe zu "Mein Tag" hinzugefügt wurde */
  myDay?: string;
  /** Fälligkeitsdatum (YYYY-MM-DD) */
  due?: string;
  /** Erinnerung (ISO-Zeitpunkt) */
  remindAt?: string;
  recurrence?: Recurrence;
  steps: Step[];
  /** Artikel aus der Rezepte-App (Menge zum Zusammenzählen gleicher Artikel) */
  einkauf?: { name: string; menge: number | null; einheit: string | null };
  /** Abteilung im Einkaufszettel (siehe einkauf.ts); leer = aus dem Titel erraten */
  kategorie?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface Data {
  version: 1;
  lists: List[];
  tasks: Task[];
}

export const INBOX_ID = 'inbox';
const EPOCH = '1970-01-01T00:00:00.000Z';

export const uid = (): Id => crypto.randomUUID();
export const now = () => new Date().toISOString();

export function emptyData(): Data {
  return {
    version: 1,
    lists: [{ id: INBOX_ID, name: 'Aufgaben', order: 0, createdAt: EPOCH, updatedAt: EPOCH }],
    tasks: [],
  };
}

// ---------- Datum ----------

const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dateKey(new Date());
export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export function addDays(k: string, n: number) {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
function addMonths(k: string, n: number) {
  const d = parseKey(k);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return dateKey(d);
}

export function nextDue(due: string, r: Recurrence): string {
  const n = Math.max(1, r.interval || 1);
  switch (r.type) {
    case 'daily': return addDays(due, n);
    case 'weekly': return addDays(due, 7 * n);
    case 'monthly': return addMonths(due, n);
    case 'yearly': return addMonths(due, 12 * n);
    case 'weekdays': {
      let k = addDays(due, 1);
      while ([0, 6].includes(parseKey(k).getDay())) k = addDays(k, 1);
      return k;
    }
  }
}

export function fmtDue(due: string, ref = today()): string {
  if (due === ref) return 'Heute';
  if (due === addDays(ref, 1)) return 'Morgen';
  if (due === addDays(ref, -1)) return 'Gestern';
  const d = parseKey(due);
  const sameYear = d.getFullYear() === parseKey(ref).getFullYear();
  return d.toLocaleDateString('de-DE', {
    weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export const fmtLongDate = (d = new Date()) =>
  d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

export const RECURRENCE_LABEL: Record<RecurrenceType, string> = {
  daily: 'Täglich',
  weekdays: 'Wochentags',
  weekly: 'Wöchentlich',
  monthly: 'Monatlich',
  yearly: 'Jährlich',
};

// ---------- Merge ----------

const TOMBSTONE_DAYS = 60;

/** Sortiert deterministisch und entfernt alte Lösch-Markierungen. */
export function normalize(d: Data): Data {
  const cutoff = new Date(Date.now() - TOMBSTONE_DAYS * 864e5).toISOString();
  const keep = <T extends { deleted?: boolean; updatedAt: string }>(x: T) => !x.deleted || x.updatedAt > cutoff;
  const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const lists = d.lists.filter(keep).sort(byId);
  if (!lists.some((l) => l.id === INBOX_ID)) lists.unshift(emptyData().lists[0]);
  return { version: 1, lists, tasks: d.tasks.filter(keep).sort(byId) };
}

/** Führt zwei Stände zusammen: pro Liste/Aufgabe gewinnt die zuletzt geänderte Fassung. */
export function mergeData(a: Data, b: Data): Data {
  const pick = <T extends { id: string; updatedAt: string }>(xs: T[], ys: T[]) => {
    const m = new Map<string, T>();
    for (const x of xs) m.set(x.id, x);
    for (const y of ys) {
      const x = m.get(y.id);
      if (!x || y.updatedAt >= x.updatedAt) m.set(y.id, y);
    }
    return [...m.values()];
  };
  return normalize({ version: 1, lists: pick(a.lists, b.lists), tasks: pick(a.tasks, b.tasks) });
}

export function parseData(text: string): Data {
  const d = JSON.parse(text);
  if (!d || !Array.isArray(d.lists) || !Array.isArray(d.tasks)) throw new Error('Ungültige Datendatei');
  return normalize({ version: 1, lists: d.lists, tasks: d.tasks.map((t: Task) => ({ ...t, steps: t.steps ?? [] })) });
}
