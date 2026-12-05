import { useEffect, useState } from 'react';
import { Data, RECURRENCE_LABEL, RecurrenceType, Task, addDays, fmtDue, today, uid } from '../model';
import { store } from '../store';
import { visibleLists } from '../views';
import { Circle } from './TaskRow';
import { KATEGORIEN, istEinkaufsliste, kategorieVon } from '../einkauf';
import * as I from '../icons';

interface Props {
  task: Task;
  data: Data;
  onClose: () => void;
}

/** ISO -> Wert für <input type="datetime-local"> */
const toLocalInput = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};

export function TaskDetail({ task: t, data, onClose }: Props) {
  const [title, setTitle] = useState(t.title);
  const [note, setNote] = useState(t.note);
  const [step, setStep] = useState('');
  const ref = today();

  useEffect(() => { setTitle(t.title); setNote(t.note); }, [t.id]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const up = (p: Partial<Task>) => store.updateTask(t.id, p);
  const saveTitle = () => { const v = title.trim(); if (v && v !== t.title) up({ title: v }); else setTitle(t.title); };
  const saveNote = () => { if (note !== t.note) up({ note }); };
  const addStep = () => {
    const v = step.trim();
    if (!v) return;
    up({ steps: [...t.steps, { id: uid(), title: v, done: false }] });
    setStep('');
  };
  const inMyDay = t.myDay === ref;

  return (
    <aside className="detail">
      <div className="detail-top">
        <button className="icon-btn" onClick={onClose} title="Schließen"><I.Close /></button>
      </div>
      <div className="detail-scroll">
        <div className="card">
          <div className="detail-title">
            <Circle done={t.done} onClick={() => store.toggleDone(t.id)} />
            <textarea
              className={'title-input' + (t.done ? ' is-done' : '')} value={title} rows={1}
              onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
            />
            <button className={'star' + (t.important ? ' on' : '')} onClick={() => up({ important: !t.important })}>
              {t.important ? <I.StarFilled /> : <I.Star />}
            </button>
          </div>
          {t.steps.map((s) => (
            <div key={s.id} className={'step' + (s.done ? ' is-done' : '')}>
              <Circle done={s.done} onClick={() => up({ steps: t.steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />
              <input
                defaultValue={s.title}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v !== s.title) up({ steps: v ? t.steps.map((x) => (x.id === s.id ? { ...x, title: v } : x)) : t.steps.filter((x) => x.id !== s.id) });
                }}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
              <button className="icon-btn small" title="Schritt löschen" onClick={() => up({ steps: t.steps.filter((x) => x.id !== s.id) })}><I.Close size={14} /></button>
            </div>
          ))}
          <form className="step add-step" onSubmit={(e) => { e.preventDefault(); addStep(); }}>
            <span className="step-plus"><I.Plus size={16} /></span>
            <input placeholder={t.steps.length ? 'Nächster Schritt' : 'Schritt hinzufügen'} value={step} onChange={(e) => setStep(e.target.value)} onBlur={addStep} />
          </form>
        </div>

        <div className="card">
          <button className={'row-btn' + (inMyDay ? ' accent' : '')} onClick={() => up({ myDay: inMyDay ? undefined : ref })}>
            <I.Sun /> <span>{inMyDay ? 'Zu „Mein Tag“ hinzugefügt' : 'Zu „Mein Tag“ hinzufügen'}</span>
            {inMyDay && <I.Close size={14} className="row-x" />}
          </button>
        </div>

        <div className="card">
          <div className="row-field">
            <I.Calendar />
            <div className="field-main">
              <span className={t.due ? (t.due < ref && !t.done ? 'overdue' : 'accent-text') : ''}>
                {t.due ? `Fällig ${fmtDue(t.due, ref)}` : 'Fälligkeitsdatum hinzufügen'}
              </span>
              <div className="chips">
                <button onClick={() => up({ due: ref })}>Heute</button>
                <button onClick={() => up({ due: addDays(ref, 1) })}>Morgen</button>
                <button onClick={() => up({ due: addDays(ref, 7) })}>Nächste Woche</button>
                <input type="date" value={t.due ?? ''} onChange={(e) => up({ due: e.target.value || undefined })} />
              </div>
            </div>
            {t.due && <button className="icon-btn small" title="Entfernen" onClick={() => up({ due: undefined, recurrence: undefined })}><I.Close size={14} /></button>}
          </div>
          <div className="row-field">
            <I.Bell />
            <div className="field-main">
              <span className={t.remindAt ? 'accent-text' : ''}>
                {t.remindAt ? 'Erinnerung: ' + new Date(t.remindAt).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Erinnerung'}
              </span>
              <input type="datetime-local" value={toLocalInput(t.remindAt)}
                onChange={(e) => up({ remindAt: e.target.value ? new Date(e.target.value).toISOString() : undefined })} />
            </div>
            {t.remindAt && <button className="icon-btn small" title="Entfernen" onClick={() => up({ remindAt: undefined })}><I.Close size={14} /></button>}
          </div>
          <div className="row-field">
            <I.Repeat />
            <div className="field-main">
              <select
                value={t.recurrence?.type ?? ''}
                onChange={(e) => {
                  const v = e.target.value as RecurrenceType | '';
                  up(v ? { recurrence: { type: v, interval: 1 }, due: t.due ?? ref } : { recurrence: undefined });
                }}
              >
                <option value="">Nicht wiederholen</option>
                {Object.entries(RECURRENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="row-field">
            <I.MoveIcon />
            <div className="field-main">
              <select value={t.listId} onChange={(e) => up({ listId: e.target.value })}>
                {visibleLists(data).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
          </div>
          {data.lists.some((l) => l.id === t.listId && istEinkaufsliste(l)) && (
            <div className="row-field">
              <I.Cart />
              <div className="field-main">
                <select value={kategorieVon(t)} onChange={(e) => up({ kategorie: e.target.value })} title="Abteilung">
                  {KATEGORIEN.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <textarea className="note" placeholder="Notiz hinzufügen" value={note} rows={5}
            onChange={(e) => setNote(e.target.value)} onBlur={saveNote} />
        </div>
      </div>
      <footer className="detail-foot">
        <span>Erstellt {new Date(t.createdAt).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <button className="icon-btn" title="Aufgabe löschen" onClick={() => {
          if (confirm(`„${t.title}“ wird endgültig gelöscht.`)) { store.deleteTask(t.id); onClose(); }
        }}><I.Trash /></button>
      </footer>
    </aside>
  );
}
