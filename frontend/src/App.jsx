import { useCallback, useEffect, useState } from 'react';
import {
  AudioLines,
  LogOut,
  Moon,
  Sun,
  Plus,
  ArrowRight,
  X,
  Settings2,
} from 'lucide-react';
import { useAuth, useTheme } from './context/hooks';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import AuthScreen from './components/AuthScreen';
import Workspace from './components/Workspace';
import Meeting from './components/Meeting';
import Tasks from './components/Tasks';
import Library from './components/Library';
import { sample } from './sample';
import './workspace.css';

function AppContent() {
  const { token, authFetch, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [demo, setDemo] = useState(!token && location.hash === '#demo');
  const [mode, setMode] = useState('');
  const [page, go] = useState(demo ? 'review' : 'library');
  const [selected, setSelected] = useState(demo ? sample.id : null);
  const [meetings, setMeetings] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [status, setStatus] = useState(null);
  const [provider, setProvider] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!token);
  const [busy, setBusy] = useState('');
  const [agenda, plan] = useState(null);
  const [recording, setRecording] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [settings, showSettings] = useState(false);
  const [source, setSource] = useState(null);
  const meeting = demo ? sample : meetings.find((m) => m.id === selected);

  const api = useCallback(
    async (url, body, method = body ? 'POST' : 'GET') => {
      if (demo || !token) throw Error('Sign in to use your own workspace.');
      const audio = body instanceof Blob;
      const res = await authFetch('/api/' + url, {
        method,
        headers: audio ? { 'Content-Type': 'application/octet-stream' } : {},
        body: audio ? body : JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data)
        throw Error(
          typeof data?.detail === 'string'
            ? data.detail
            : 'Could not complete this request. Check the input and try again.',
        );
      return data;
    },
    [authFetch, token, demo],
  );
  useEffect(() => {
    let active = true;
    fetch('/api/status')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setStatus(data);
        setProvider(
          data.providers.includes(data.default_provider)
            ? data.default_provider
            : data.providers[0] || '',
        );
      })
      .catch(() => {
        if (active) setStatus({ offline: true });
      });
    if (token)
      Promise.all([api('meetings'), api('tasks')])
        .then(([m, t]) => {
          if (active) {
            setMeetings(m);
            setTasks(t);
          }
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    return () => {
      active = false;
    };
  }, [token, api]);
  async function run(message, work) {
    if (busy) return;
    setError('');
    setBusy(message);
    try {
      await work();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }
  function navigate(next) {
    setError('');
    showSettings(false);
    go(next);
    window.scrollTo(0, 0);
  }
  function open(id, line = null) {
    setSelected(id);
    setSource(line);
    navigate('review');
  }
  function enterDemo() {
    setTasks([]);
    setDemo(true);
    open(sample.id);
    history.replaceState(null, '', '#demo');
  }
  function exit(login = false) {
    if (
      dirty &&
      !window.confirm('Discard your unsaved meeting draft and any recording?')
    )
      return;
    if (demo) {
      history.replaceState(null, '', location.pathname);
      setDemo(false);
      setTasks([]);
      setMode(login ? 'login' : '');
    } else logout();
    navigate('library');
  }
  async function changeTask(task, method = 'POST') {
    let result;
    if (demo) {
      result = {
        ...task,
        id: task.id ?? crypto.randomUUID(),
        original: task.original ?? task.description,
      };
    } else {
      result = await api(
        'tasks' + (task.id ? '/' + task.id : ''),
        method === 'DELETE' ? undefined : task,
        method,
      );
    }
    setTasks((old) =>
      method === 'DELETE'
        ? old.filter((t) => t.id !== task.id)
        : old.some((t) => t.id === result.id)
          ? old.map((t) => (t.id === result.id ? result : t))
          : [result, ...old],
    );
  }
  async function generate(id) {
    const minutes = await api('meetings/' + id + '/minutes', { provider });
    setMeetings((old) => old.map((m) => (m.id === id ? { ...m, minutes } : m)));
  }
  async function save(title, text, analyze, clear) {
    const { id } = await api('meetings', { title, transcript_text: text });
    setMeetings((old) => [
      { id, title, text, created_at: new Date().toISOString().slice(0, -1) },
      ...old,
    ]);
    clear();
    open(id);
    if (analyze) {
      setBusy('Checking the recap against your transcript');
      await generate(id);
    }
  }
  if (!token && !demo)
    return (
      <AuthScreen
        {...{ mode, setMode }}
        invite={status?.invite}
        offline={status?.offline}
        onDemo={enterDemo}
      />
    );
  const props = {
    tasks,
    open,
    changeTask,
    api,
    run,
    busy,
    demo,
    provider,
    meetings: demo ? [sample] : meetings,
  };
  const locked = !!busy || recording;
  return (
    <>
      <header className="appbar">
        <div className="wrap bar">
          <button
            className="brand"
            disabled={locked}
            onClick={() => navigate(demo ? 'review' : 'library')}
          >
            <AudioLines />
            MeetingMind
          </button>
          <nav className="row">
            <button
              disabled={locked}
              aria-current={
                ['library', 'review'].includes(page) ? 'page' : undefined
              }
              onClick={() => navigate(demo ? 'review' : 'library')}
            >
              {demo ? 'Sample meeting' : 'Meetings'}
            </button>
            <button
              disabled={locked}
              aria-current={page === 'tasks' ? 'page' : undefined}
              onClick={() => navigate('tasks')}
            >
              Tasks{' '}
              <span className="count">
                {tasks.filter((t) => !t.done).length}
              </span>
            </button>
          </nav>
          <div className="row controls">
            {!demo && page !== 'new' && (
              <button
                className="primary"
                disabled={locked}
                onClick={() => navigate('new')}
              >
                <Plus />
                {recording
                  ? 'Recording'
                  : dirty
                    ? 'Resume draft'
                    : 'New meeting'}
              </button>
            )}
            <button
              className="icon"
              aria-label="Toggle theme"
              onClick={toggleTheme}
            >
              {isDark ? <Sun /> : <Moon />}
            </button>
            {demo ? (
              <button className="outline" onClick={() => exit()}>
                <X />
                Exit demo
              </button>
            ) : (
              <button
                className="icon"
                aria-label="Settings"
                onClick={() => showSettings(!settings)}
              >
                <Settings2 />
              </button>
            )}
          </div>
          {settings && (
            <div className="card settings stack">
              <div className="row spread">
                <h3>Workspace settings</h3>
                <button
                  className="icon"
                  aria-label="Close settings"
                  onClick={() => showSettings(false)}
                >
                  <X />
                </button>
              </div>
              <label>
                AI provider
                <select
                  value={provider}
                  disabled={locked}
                  onChange={(e) => setProvider(e.target.value)}
                >
                  {status?.providers?.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <p>
                Analysis sends meeting text to your chosen provider.
                Transcription uses Groq. Ollama requires a local model.
              </p>
              <button
                className="outline"
                onClick={() => exit()}
                disabled={locked}
              >
                <LogOut />
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="wrap space">
        {demo && (
          <div className="demo row spread">
            <span>
              <b>Interactive demo</b> · Fictional meeting with prepared answers.
              Changes reset on exit.
            </span>
            <button className="quiet" onClick={() => exit(true)}>
              Sign in <ArrowRight />
            </button>
          </div>
        )}
        {(busy || loading) && (
          <div className="notice" role="status">
            {busy || 'Loading meetings'}…
          </div>
        )}
        {error && (
          <div role="alert">
            {error}{' '}
            <button className="quiet" onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}
        {!loading && page === 'library' && (
          <Library {...props} create={() => navigate('new')} dirty={dirty} />
        )}
        {page === 'tasks' && <Tasks {...props} />}
        {!demo && (
          <div hidden={page !== 'new'}>
            <Workspace
              key={agenda ? 'prepared' : 'blank'}
              {...{
                api,
                run,
                busy,
                status,
                provider,
                save,
                recording,
                setRecording,
                setDirty,
                agenda,
                plan,
                tasks,
                setError,
              }}
            />
          </div>
        )}
        {page === 'review' && meeting && (
          <Meeting
            key={meeting.id}
            {...props}
            {...{ meeting, generate, source, dirty }}
            back={() => navigate('library')}
            follow={(draft) => {
              plan(draft);
              navigate('new');
            }}
            remove={async () => {
              await api('meetings/' + meeting.id, undefined, 'DELETE');
              setMeetings((old) => old.filter((m) => m.id !== meeting.id));
              setTasks((old) =>
                old.map((t) =>
                  t.meeting_id === meeting.id ? { ...t, meeting_id: null } : t,
                ),
              );
              navigate('library');
            }}
            rename={async (title) => {
              await api('meetings/' + meeting.id, { title }, 'PATCH');
              setMeetings((old) =>
                old.map((m) => (m.id === meeting.id ? { ...m, title } : m)),
              );
            }}
          />
        )}
      </main>
    </>
  );
}

function Session() {
  const { token } = useAuth();
  return <AppContent key={token || 'guest'} />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Session />
      </AuthProvider>
    </ThemeProvider>
  );
}
