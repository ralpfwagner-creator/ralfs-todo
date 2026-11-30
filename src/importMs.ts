// Import der Sicherung aus Microsoft To Do (tools/export-mstodo.ps1).
import { Data, INBOX_ID, List, Recurrence, Task, dateKey, emptyData } from './model';

interface MsDate { dateTime: string; timeZone: string }

function msDate(d?: MsDate): Date | undefined {
  if (!d?.dateTime) return undefined;
  let s = d.dateTime.replace(/(\.\d{3})\d*/, '$1');
  if (!/[zZ]|[+-]\d\d:\d\d$/.test(s) && (d.timeZone ?? 'UTC').toUpperCase() === 'UTC') s += 'Z';
  const date = new Date(s);
  return isNaN(+date) ? undefined : date;
}

function msRecurrence(r: any): Recurrence | undefined {
  const p = r?.pattern;
  if (!p?.type) return undefined;
  const interval = p.interval || 1;
  switch (p.type) {
    case 'daily': return { type: 'daily', interval };
    case 'weekly': {
      const days: string[] = p.daysOfWeek ?? [];
      const wd = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
      if (days.length === 5 && wd.every((d) => days.includes(d))) return { type: 'weekdays', interval: 1 };
      return { type: 'weekly', interval };
    }
    case 'absoluteMonthly':
    case 'relativeMonthly': return { type: 'monthly', interval };
    case 'absoluteYearly':
    case 'relativeYearly': return { type: 'yearly', interval };
  }
  return undefined;
}

function htmlToText(html: string) {
  return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? '';
}

export function importMsExport(json: any): { data: Data; lists: number; tasks: number } {
  if (!json || !Array.isArray(json.lists)) throw new Error('Das ist keine Microsoft-To-Do-Sicherung.');
  const data = emptyData();
  data.lists = [];
  let order = 1, taskCount = 0;
  for (const l of json.lists) {
    if (l.wellknownListName === 'flaggedEmails') continue;
    const listId = l.wellknownListName === 'defaultList' ? INBOX_ID : 'ms:' + l.id;
    const list: List = {
      id: listId,
      name: listId === INBOX_ID ? 'Aufgaben' : l.displayName,
      order: listId === INBOX_ID ? 0 : order++,
      createdAt: new Date().toISOString(),
      updatedAt: listId === INBOX_ID ? '1970-01-01T00:00:00.000Z' : new Date().toISOString(),
    };
    data.lists.push(list);
    for (const t of l.tasks ?? []) {
      const created = msDate({ dateTime: t.createdDateTime, timeZone: 'UTC' }) ?? new Date();
      const due = msDate(t.dueDateTime);
      const task: Task = {
        id: 'ms:' + t.id,
        listId,
        title: t.title ?? '',
        note: t.body?.contentType === 'html' ? htmlToText(t.body.content ?? '') : (t.body?.content ?? '').trim(),
        done: t.status === 'completed',
        doneAt: msDate(t.completedDateTime)?.toISOString(),
        important: t.importance === 'high',
        due: due ? dateKey(due) : undefined,
        remindAt: t.isReminderOn ? msDate(t.reminderDateTime)?.toISOString() : undefined,
        recurrence: msRecurrence(t.recurrence),
        steps: (t.checklistItems ?? []).map((c: any) => ({ id: 'ms:' + c.id, title: c.displayName ?? '', done: !!c.isChecked })),
        order: -created.getTime(),
        createdAt: created.toISOString(),
        updatedAt: msDate({ dateTime: t.lastModifiedDateTime, timeZone: 'UTC' })?.toISOString() ?? created.toISOString(),
      };
      data.tasks.push(task);
      taskCount++;
    }
  }
  return { data, lists: data.lists.length, tasks: taskCount };
}
