import type { ReactNode } from 'react';
import { Data, Task, fmtDue, today } from '../model';
import { store } from '../store';
import * as I from '../icons';

interface Props {
  task: Task;
  data: Data;
  showList: boolean;
  hideMyDay?: boolean;
  selected: boolean;
  onOpen: () => void;
}

export function Circle({ done, onClick }: { done: boolean; onClick: () => void }) {
  return (
    <button
      className={'circle' + (done ? ' done' : '')}
      title={done ? 'Als nicht erledigt markieren' : 'Als erledigt markieren'}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      <I.Check size={14} />
    </button>
  );
}

export function TaskRow({ task: t, data, showList, hideMyDay, selected, onOpen }: Props) {
  const ref = today();
  const meta: ReactNode[] = [];
  if (showList) meta.push(<span key="l">{data.lists.find((l) => l.id === t.listId)?.name}</span>);
  if (t.myDay === ref && !hideMyDay) meta.push(<span key="m" className="meta-ic"><I.Sun size={13} /> Mein Tag</span>);
  if (t.steps.length) meta.push(<span key="s">{t.steps.filter((s) => s.done).length} von {t.steps.length}</span>);
  if (t.due) {
    const overdue = !t.done && t.due < ref;
    meta.push(
      <span key="d" className={'meta-ic' + (overdue ? ' overdue' : t.due === ref ? ' today' : '')}>
        <I.Calendar size={13} /> {fmtDue(t.due, ref)}
      </span>,
    );
  }
  if (t.recurrence) meta.push(<span key="r" className="meta-ic"><I.Repeat size={13} /></span>);
  if (t.remindAt) meta.push(<span key="b" className="meta-ic"><I.Bell size={13} /></span>);
  if (t.einkauf && t.note.trim()) meta.push(<span key="n">{t.note.trim().split(/\s*\n\s*/).join(' · ')}</span>);
  else if (t.note.trim()) meta.push(<span key="n" className="meta-ic"><I.Note size={13} /> Notiz</span>);

  return (
    <div className={'task' + (t.done ? ' is-done' : '') + (selected ? ' selected' : '')} onClick={onOpen}>
      <Circle done={t.done} onClick={() => store.toggleDone(t.id)} />
      <div className="task-body">
        <div className="task-title">{t.title}</div>
        {meta.length > 0 && (
          <div className="task-meta">
            {meta.map((m, i) => <span key={i} className="meta-part">{i > 0 && <span className="dot">•</span>}{m}</span>)}
          </div>
        )}
      </div>
      <button
        className={'star' + (t.important ? ' on' : '')}
        title={t.important ? 'Wichtig entfernen' : 'Als wichtig markieren'}
        onClick={(e) => { e.stopPropagation(); store.updateTask(t.id, { important: !t.important }); }}
      >
        {t.important ? <I.StarFilled /> : <I.Star />}
      </button>
    </div>
  );
}
