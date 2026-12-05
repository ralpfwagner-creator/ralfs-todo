import { Data, INBOX_ID, List, Task, addDays, festeListe, today } from './model';

export type View =
  | { kind: 'myday' }
  | { kind: 'important' }
  | { kind: 'planned' }
  | { kind: 'list'; id: string }
  | { kind: 'search'; q: string };

export const viewKey = (v: View) => (v.kind === 'list' ? 'list:' + v.id : v.kind);

export function viewTitle(v: View, d: Data): string {
  switch (v.kind) {
    case 'myday': return 'Mein Tag';
    case 'important': return 'Wichtig';
    case 'planned': return 'Geplant';
    case 'search': return v.q ? `Suche nach „${v.q}“` : 'Suche';
    case 'list': return d.lists.find((l) => l.id === v.id)?.name ?? 'Liste';
  }
}

// Reihenfolge: Aufgaben, EINKAUFSZETTEL, EINKAUF BASICS, dann die übrigen Listen
const rang = (l: List) => (l.id === INBOX_ID ? 0 : festeListe(l) === 'zettel' ? 1 : festeListe(l) === 'basics' ? 2 : 3);
export const visibleLists = (d: Data) =>
  d.lists.filter((l) => !l.deleted).sort((a, b) => rang(a) - rang(b) || a.order - b.order);

export const liveTasks = (d: Data) => {
  const lists = new Set(visibleLists(d).map((l) => l.id));
  return d.tasks.filter((t) => !t.deleted && lists.has(t.listId));
};

export function matches(t: Task, v: View, ref = today()): boolean {
  switch (v.kind) {
    case 'myday': return t.myDay === ref;
    case 'important': return t.important;
    case 'planned': return !!t.due;
    case 'list': return t.listId === v.id;
    case 'search': {
      const q = v.q.trim().toLowerCase();
      if (!q) return false;
      return t.title.toLowerCase().includes(q) || t.note.toLowerCase().includes(q) ||
        t.steps.some((s) => s.title.toLowerCase().includes(q));
    }
  }
}

export function tasksFor(d: Data, v: View) {
  const ref = today();
  const all = liveTasks(d).filter((t) => matches(t, v, ref));
  const open = all.filter((t) => !t.done).sort((a, b) => a.order - b.order);
  const done = all.filter((t) => t.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
  return { open, done };
}

export function openCount(d: Data, v: View) {
  const ref = today();
  return liveTasks(d).filter((t) => !t.done && matches(t, v, ref)).length;
}

export const DEFAULT_VIEW: View = { kind: 'myday' };
export const INBOX_VIEW: View = { kind: 'list', id: INBOX_ID };

/** Gruppen für die Ansicht "Geplant" */
export function plannedGroups(tasks: Task[]) {
  const ref = today();
  const tomorrow = addDays(ref, 1);
  const week = addDays(ref, 7);
  const groups: { title: string; tasks: Task[] }[] = [
    { title: 'Überfällig', tasks: [] },
    { title: 'Heute', tasks: [] },
    { title: 'Morgen', tasks: [] },
    { title: 'Diese Woche', tasks: [] },
    { title: 'Später', tasks: [] },
  ];
  for (const t of [...tasks].sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))) {
    const d = t.due!;
    const i = d < ref ? 0 : d === ref ? 1 : d === tomorrow ? 2 : d <= week ? 3 : 4;
    groups[i].tasks.push(t);
  }
  return groups.filter((g) => g.tasks.length);
}
