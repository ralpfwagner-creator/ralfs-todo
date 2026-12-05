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

// Feste Einkaufslisten: stehen immer oben, lassen sich weder löschen noch umbenennen.
// Erkannt am Namen (die vorhandene EINKAUFSZETTEL-Liste stammt aus Microsoft To Do und hat eine ms:-ID).
export const FESTE_LISTEN = [
  { art: 'zettel', id: 'einkaufszettel', name: 'EINKAUFSZETTEL', namen: ['einkaufszettel'] },
  { art: 'basics', id: 'einkauf-basics', name: 'EINKAUF BASICS', namen: ['einkaufbasics', 'einkaufsbasics'] },
] as const;
export type FesteListe = (typeof FESTE_LISTEN)[number]['art'];
const listenName = (n: string) => n.toLowerCase().replace(/[\s_-]+/g, '');
/** 'zettel' | 'basics' für die festen Einkaufslisten, sonst undefined */
export const festeListe = (l: Pick<List, 'name'>): FesteListe | undefined =>
  FESTE_LISTEN.find((f) => (f.namen as readonly string[]).includes(listenName(l.name)))?.art;
export const findeFesteListe = (d: Data, art: FesteListe) =>
  d.lists.find((l) => !l.deleted && festeListe(l) === art);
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
  let lists = d.lists.filter(keep).sort(byId);
  let tasks = d.tasks.filter(keep).sort(byId);
  if (!lists.some((l) => l.id === INBOX_ID)) lists.unshift(emptyData().lists[0]);
  for (const f of FESTE_LISTEN) {
    const kandidaten = lists.filter((l) => !l.deleted && festeListe(l) === f.art);
    if (kandidaten.length > 1) {
      // Doppelte feste Liste (z. B. Platzhalter eines Geräts + echte Liste vom PC):
      // die echte, älteste behalten, die übrigen entfernen und deren Einträge dorthin umhängen.
      // Rein aus den Daten abgeleitet, daher kommen alle Geräte zum selben Ergebnis.
      const platzhalter = (l: List) => (l.updatedAt === EPOCH ? 1 : 0);
      const [haupt, ...doppelt] = [...kandidaten].sort((a, b) =>
        platzhalter(a) - platzhalter(b) || a.createdAt.localeCompare(b.createdAt) || byId(a, b));
      const weg = new Set(doppelt.map((l) => l.id));
      lists = lists.filter((l) => !weg.has(l.id));
      tasks = tasks.map((t) => (weg.has(t.listId) ? { ...t, listId: haupt.id } : t));
      continue;
    }
    if (kandidaten.length === 1) continue;
    const i = lists.findIndex((l) => l.id === f.id);
    const l = { id: f.id, name: f.name, order: 0, createdAt: EPOCH, updatedAt: EPOCH };
    if (i >= 0) lists[i] = l; else lists.push(l);
  }
  return { version: 1, lists, tasks };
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
