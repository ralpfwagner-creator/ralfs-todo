import { useCallback, useEffect, useState } from 'react';
import { useStore } from './store';
import { DEFAULT_VIEW, View, liveTasks, visibleLists } from './views';
import { Background } from './components/Background';
import { Sidebar } from './components/Sidebar';
import { TaskView } from './components/TaskView';
import { TaskDetail } from './components/TaskDetail';
import { SettingsDialog } from './components/SettingsDialog';

const VIEW_KEY = 'rtodo.view';

function loadView(): View {
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null');
    if (v && v.kind && v.kind !== 'search') return v;
  } catch { /* ignore */ }
  return DEFAULT_VIEW;
}

export function App({ startupError }: { startupError?: string }) {
  const snap = useStore();
  const [view, setView] = useState<View>(loadView);
  const [selected, setSelected] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [settings, setSettings] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [toast, setToast] = useState(startupError ?? null);

  // Gelöschte Liste angezeigt? -> zurück zu "Mein Tag"
  const lists = visibleLists(snap.data);
  const effView: View = view.kind === 'list' && !lists.some((l) => l.id === view.id) ? DEFAULT_VIEW : view;
  const task = selected ? liveTasks(snap.data).find((t) => t.id === selected) : undefined;

  const changeView = useCallback((v: View) => {
    setView(v);
    if (v.kind !== 'search') { localStorage.setItem(VIEW_KEY, JSON.stringify(v)); setDrawer(false); }
    setSelected(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className={'app' + (task ? ' with-detail' : '') + (drawer ? ' drawer-open' : '')}>
      <Background />
      <Sidebar snap={snap} view={effView} onView={changeView} onSettings={() => setSettings(true)} onRenameRequest={setRenameId} />
      <div className="scrim" onClick={() => setDrawer(false)} />
      <TaskView
        data={snap.data} view={effView} selectedId={selected} onSelect={setSelected}
        onMenu={() => setDrawer(true)} renameId={renameId} onRenameDone={() => setRenameId(null)}
      />
      {task && <TaskDetail key={task.id} task={task} data={snap.data} onClose={() => setSelected(null)} />}
      {settings && <SettingsDialog snap={snap} onClose={() => setSettings(false)} />}
      {toast && <div className="toast" onClick={() => setToast(null)}>{toast}</div>}
    </div>
  );
}
