import { useEffect, useRef, useState } from 'react';
import { Data, INBOX_ID, festeListe, fmtLongDate, today } from '../model';
import { store } from '../store';
import { View, plannedGroups, tasksFor, viewKey, viewTitle } from '../views';
import { TaskRow } from './TaskRow';
import { einkaufGruppen, einkaufText, istEinkaufsliste } from '../einkauf';
import * as I from '../icons';

interface Props {
  data: Data;
  view: View;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMenu: () => void;
  renameId: string | null;
  onRenameDone: () => void;
}

const DONE_KEY = 'rtodo.doneOpen';

/** In die Zwischenablage; ältere Browser und eingebettete Ansichten über ein unsichtbares Textfeld. */
async function kopiere(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

export function TaskView({ data, view, selectedId, onSelect, onMenu, renameId, onRenameDone }: Props) {
  const { open, done } = tasksFor(data, view);
  const [doneOpen, setDoneOpen] = useState<Record<string, boolean>>(() => JSON.parse(localStorage.getItem(DONE_KEY) ?? '{}'));
  const [title, setTitle] = useState('');
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const key = viewKey(view);
  const isList = view.kind === 'list';
  const fest = isList ? festeListe(data.lists.find((l) => l.id === view.id) ?? { name: '' }) : undefined;
  const isCustomList = isList && view.id !== INBOX_ID && !fest;
  const [kuehlschrank, setKuehlschrank] = useState<string | null>(null);
  const leererKuehlschrank = () => {
    const n = store.basicsUebernehmen();
    setKuehlschrank(n ? `✓ ${n} Artikel übernommen` : 'Alles schon auf dem Zettel');
    setTimeout(() => setKuehlschrank(null), 2500);
  };
  const [teilen, setTeilen] = useState(false);
  const [teilenMeldung, setTeilenMeldung] = useState<string | null>(null);
  const melde = (t: string) => { setTeilenMeldung(t); setTimeout(() => setTeilenMeldung(null), 2500); };
  const showList = !isList;
  const einkauf = isList && data.lists.some((l) => l.id === view.id && istEinkaufsliste(l));
  const showDone = doneOpen[key] ?? true;

  useEffect(() => { setMenu(false); setRenaming(false); }, [key]);
  useEffect(() => { if (renameId && isList && renameId === view.id) setRenaming(true); }, [renameId, key]);

  const toggleDone = () => {
    const next = { ...doneOpen, [key]: !showDone };
    setDoneOpen(next);
    localStorage.setItem(DONE_KEY, JSON.stringify(next));
  };

  const add = () => {
    const t = title.trim();
    if (!t) return;
    store.addTask({
      title: t,
      listId: isList ? view.id : INBOX_ID,
      myDay: view.kind === 'myday' ? today() : undefined,
      important: view.kind === 'important',
      due: view.kind === 'planned' ? today() : undefined,
    });
    setTitle('');
  };

  const row = (t: (typeof open)[number]) => (
    <TaskRow key={t.id} task={t} data={data} showList={showList} hideMyDay={view.kind === 'myday'} selected={t.id === selectedId}
      onOpen={() => onSelect(t.id === selectedId ? null : t.id)} />
  );

  const heading = viewTitle(view, data);
  const cls = { myday: 'c-myday', important: 'c-important', planned: 'c-planned', search: 'c-search', list: isCustomList ? 'c-list' : 'c-inbox' }[view.kind];

  return (
    <main className="main">
      <header className={'main-head ' + cls}>
        <button className="icon-btn burger" onClick={onMenu} title="Listen"><I.Menu /></button>
        <div className="main-title">
          {renaming && isList ? (
            <input
              className="rename" autoFocus defaultValue={heading}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => { store.updateList(view.id, { name: e.target.value.trim() || heading }); setRenaming(false); onRenameDone(); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur(); }}
            />
          ) : (
            <h1 onDoubleClick={() => isCustomList && setRenaming(true)}>{heading}</h1>
          )}
          {view.kind === 'myday' && <div className="subtitle">{fmtLongDate()}</div>}
        </div>
        {fest === 'zettel' && (
          <button className="kuehlschrank" onClick={leererKuehlschrank} title="Alle Artikel aus EINKAUF BASICS auf den Einkaufszettel">
            {kuehlschrank ?? <><I.Fridge size={18} /> Leerer Kühlschrank</>}
          </button>
        )}
        {fest === 'zettel' && (
          <div className="menu-wrap">
            <button className="leeren teilen" title="Einkaufszettel exportieren und weiterleiten"
              disabled={open.length === 0} onClick={() => setTeilen(!teilen)}>
              <I.Share size={20} />
            </button>
            {teilenMeldung && <div className="teilen-meldung">{teilenMeldung}</div>}
            {teilen && (() => {
              const text = einkaufText(open, heading);
              const zu = () => setTeilen(false);
              return (
                <div className="menu" onMouseLeave={zu}>
                  {'share' in navigator && (
                    <button onClick={() => { zu(); void navigator.share({ title: heading, text }).catch(() => {}); }}>
                      <I.Share size={16} /> Teilen …
                    </button>
                  )}
                  <button onClick={() => { zu(); void kopiere(text).then((ok) => melde(ok ? 'Kopiert – jetzt einfügen' : 'Kopieren nicht möglich')); }}>
                    <I.Copy size={16} /> Als Text kopieren
                  </button>
                  <button onClick={() => { zu(); location.href = `mailto:?subject=${encodeURIComponent(heading)}&body=${encodeURIComponent(text)}`; }}>
                    <I.Mail size={16} /> Per E-Mail
                  </button>
                  <button onClick={() => { zu(); window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); }}>
                    <I.Chat size={16} /> Per WhatsApp
                  </button>
                  <button onClick={() => {
                    zu();
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
                    a.download = `Einkaufszettel ${new Date().toISOString().slice(0, 10)}.txt`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                  }}>
                    <I.Download size={16} /> Als Textdatei speichern
                  </button>
                </div>
              );
            })()}
          </div>
        )}
        {fest === 'zettel' && view.kind === 'list' && (
          <button
            className="leeren" title="Einkaufszettel leeren (alle Einträge löschen, auch erledigte)"
            disabled={open.length + done.length === 0}
            onClick={() => {
              const n = open.length + done.length;
              if (confirm(`Alle ${n} Einträge vom Einkaufszettel löschen – auch die erledigten?`)) {
                store.clearList(view.id);
                onSelect(null);
              }
            }}
          >
            <I.Trash size={20} />
          </button>
        )}
        {isCustomList && (
          <div className="menu-wrap">
            <button className="icon-btn" onClick={() => setMenu(!menu)} title="Listenoptionen"><I.More /></button>
            {menu && (
              <div className="menu" onMouseLeave={() => setMenu(false)}>
                <button onClick={() => { setRenaming(true); setMenu(false); }}><I.Edit size={16} /> Liste umbenennen</button>
                <button className="danger" onClick={() => {
                  if (confirm(`Liste „${heading}“ mit allen Aufgaben löschen?`)) {
                    store.deleteList(view.id);
                    onSelect(null);
                  }
                  setMenu(false);
                }}><I.Trash size={16} /> Liste löschen</button>
              </div>
            )}
          </div>
        )}
      </header>

      <div className="tasks">
        {view.kind === 'planned'
          ? plannedGroups(open).map((g) => (
            <section key={g.title}>
              <div className="group-title">{g.title} <span>{g.tasks.length}</span></div>
              {g.tasks.map(row)}
            </section>
          ))
          : einkauf
          ? einkaufGruppen(open).map((g) => (
            <section key={g.title}>
              <div className="group-title">{g.title} <span>{g.tasks.length}</span></div>
              {g.tasks.map(row)}
            </section>
          ))
          : open.map(row)}

        {open.length === 0 && (done.length === 0 || view.kind === 'planned') && (
          <div className="empty">
            {view.kind === 'myday' && <><I.Sun size={48} /><p>Konzentrier dich auf deinen Tag.<br />Füge unten Aufgaben hinzu oder hol dir welche aus deinen Listen (Sonne im Detailbereich).</p></>}
            {view.kind === 'important' && <><I.Star size={48} /><p>Markiere Aufgaben mit dem Stern, dann erscheinen sie hier.</p></>}
            {view.kind === 'planned' && <><I.Calendar size={48} /><p>Aufgaben mit Fälligkeitsdatum erscheinen hier.</p></>}
            {view.kind === 'search' && <><I.Search size={48} /><p>Keine Treffer.</p></>}
          </div>
        )}

        {done.length > 0 && view.kind !== 'planned' && (
          <>
            <button className="done-toggle" onClick={toggleDone}>
              {showDone ? <I.ChevronDown size={16} /> : <I.Chevron size={16} />} Erledigt <span>{done.length}</span>
            </button>
            {showDone && done.map(row)}
          </>
        )}
      </div>

      {view.kind !== 'search' && (
        <form className="add" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <button type="submit" className="add-icon" title="Hinzufügen" onClick={() => !title && inputRef.current?.focus()}>
            {title ? <span className="circle-ghost" /> : <I.Plus />}
          </button>
          <input ref={inputRef} placeholder={einkauf ? 'Artikel hinzufügen' : 'Aufgabe hinzufügen'} value={title} onChange={(e) => setTitle(e.target.value)} />
        </form>
      )}
    </main>
  );
}
