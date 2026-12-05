import { useState, type ReactNode } from 'react';
import { Data, INBOX_ID, festeListe } from '../model';
import { Snapshot, store } from '../store';
import { View, openCount, viewKey, visibleLists } from '../views';
import * as I from '../icons';

interface Props {
  snap: Snapshot;
  view: View;
  onView: (v: View) => void;
  onSettings: () => void;
  onRenameRequest: (listId: string) => void;
}

function SyncBadge({ snap }: { snap: Snapshot }) {
  const map = {
    local: { icon: <I.CloudOff size={14} />, text: 'Nur auf diesem Gerät', cls: 'warn' },
    syncing: { icon: <I.Sync size={14} className="spin" />, text: 'Synchronisiere …', cls: '' },
    ok: { icon: <I.Cloud size={14} />, text: 'Mit Dropbox synchron', cls: 'ok' },
    offline: { icon: <I.CloudOff size={14} />, text: 'Offline', cls: 'warn' },
    error: { icon: <I.CloudOff size={14} />, text: 'Sync-Fehler', cls: 'err' },
  }[snap.status];
  return <span className={'sync ' + map.cls} title={snap.message ?? ''}>{map.icon}{map.text}</span>;
}

export function Sidebar({ snap, view, onView, onSettings, onRenameRequest }: Props) {
  const d: Data = snap.data;
  const [q, setQ] = useState(view.kind === 'search' ? view.q : '');
  const active = viewKey(view);

  const smart: { v: View; label: string; icon: ReactNode; cls: string }[] = [
    { v: { kind: 'myday' }, label: 'Mein Tag', icon: <I.Sun />, cls: 'c-myday' },
    { v: { kind: 'important' }, label: 'Wichtig', icon: <I.Star />, cls: 'c-important' },
    { v: { kind: 'planned' }, label: 'Geplant', icon: <I.Calendar />, cls: 'c-planned' },
    { v: { kind: 'list', id: INBOX_ID }, label: 'Aufgaben', icon: <I.Home />, cls: 'c-inbox' },
  ];
  const lists = visibleLists(d).filter((l) => l.id !== INBOX_ID);

  const Item = ({ v, label, icon, cls }: { v: View; label: string; icon: ReactNode; cls: string }) => {
    const n = openCount(d, v);
    return (
      <button className={'nav-item ' + cls + (active === viewKey(v) ? ' active' : '')} onClick={() => onView(v)}>
        <span className="nav-icon">{icon}</span>
        <span className="nav-label">{label}</span>
        {n > 0 && <span className="nav-count">{n}</span>}
      </button>
    );
  };

  return (
    <aside className="sidebar">
      <div className="profile">
        <img className="avatar" src={import.meta.env.BASE_URL + 'icon-192.png'} alt="" />
        <div className="profile-text">
          <div className="profile-name">Ralfs To Do</div>
          <SyncBadge snap={snap} />
        </div>
        <button className="icon-btn" title="Einstellungen" onClick={onSettings}><I.Settings /></button>
      </div>

      <form className="search" onSubmit={(e) => e.preventDefault()}>
        <input
          placeholder="Suchen"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            onView(e.target.value ? { kind: 'search', q: e.target.value } : { kind: 'myday' });
          }}
        />
        {q ? (
          <button type="button" className="icon-btn" onClick={() => { setQ(''); onView({ kind: 'myday' }); }}><I.Close size={16} /></button>
        ) : <I.Search size={16} className="search-icon" />}
      </form>

      <nav className="nav">
        {smart.map((s) => <Item key={s.label} {...s} />)}
        <div className="nav-sep" />
        {lists.map((l) => (
          <Item key={l.id} v={{ kind: 'list', id: l.id }} label={l.name} icon={festeListe(l) ? <I.Cart /> : <I.ListIcon />} cls="c-list" />
        ))}
      </nav>

      <button
        className="new-list"
        onClick={() => {
          const id = store.addList('Unbenannte Liste');
          onView({ kind: 'list', id });
          onRenameRequest(id);
        }}
      >
        <I.Plus /> <span>Neue Liste</span>
      </button>
    </aside>
  );
}
