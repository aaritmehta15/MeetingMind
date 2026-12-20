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
import Trial from './components/Trial';
import Workspace from './components/Workspace';
import Meeting from './components/Meeting';
import Tasks from './components/Tasks';
import Library from './components/Library';
import { sample } from './sample';
import './workspace.css';
import { Explorer } from './components/Demos';
import { scenarios } from './scenarios';

function AppContent() {
  const { token, authFetch, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [demo, setDemo] = useState(
    ['#demo', '#try', '#demos', '#meetings', '#new'].includes(location.hash),
  );
  const [mode, setMode] = useState('');
  const [page, go] = useState(
    demo
      ? ['#demos', '#meetings'].includes(location.hash)
        ? 'library'
        : ['#try', '#new'].includes(location.hash)
          ? 'trial'
          : 'review'
      : 'library',
  );
  const [selected, setSelected] = useState(demo ? sample.id : null);
  const [meetings, setMeetings] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [status, setStatus] = useState(null);
  const [provider, setProvider] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!token && !demo);
  const [busy, setBusy] = useState('');
  const [agenda, plan] = useState(null);
  const [recording, setRecording] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [settings, showSettings] = useState(false);
  const [source, setSource] = useState(null);
  const [initialTab, startAt] = useState('recap');
  const all = demo ? [...meetings, sample, ...scenarios] : meetings;
  const meeting = all.find((m) => m.id === selected);

  const api = useCallback(
    async (url, body, method = body ? 'POST' : 'GET') => {
      if (demo ? !url.startsWith('guest/') : !token)
        throw Error('Sign in to use your own workspace.');
      const audio = body instanceof Blob;
      const res = await (demo ? fetch : authFetch)('/api/' + url, {
        method,
        headers: {
          'Content-Type': audio
            ? 'application/octet-stream'
            : 'application/json',
        },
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
    if (token && !demo)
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
  }, [token, api, demo]);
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
  function enterDemos() {
    setDemo(true);
    navigate('library');
    history.replaceState(null, '', '#meetings');
  }
  function open(id, line = null, tab = 'recap') {
    startAt(tab);
    setSelected(id);
    setSource(line);
    navigate('review');
  }
  function enterTrial() {
    setDemo(true);
    navigate('trial');
    history.replaceState(null, '', '#new');
  }
  async function analyze(text, title = '', withAI = true) {
    const minutes = withAI
      ? await api('guest/minutes', { transcript: text })
      : null;
    const id = crypto.randomUUID();
    setMeetings((old) => [
      {
        id,
        text,
        minutes,
        title: title.trim() || 'Meeting ' + (old.length + 1),
        created_at: new Date().toISOString().slice(0, -1),
      },
      ...old,
    ]);
    open(id);
  }
  function enterDemo() {
    setTasks([]);
    setDemo(true);
    open(sample.id);
    history.replaceState(null, '', '#demo');
  }
  function exit(login = false) {
    if (
      demo &&
      login &&
      (meetings.length || tasks.length) &&
      !window.confirm(
        'Your guest meetings and tasks will be cleared when you leave. Download any notes you need first. Continue?',
      )
    )
      return;
    if (
      dirty &&
      !window.confirm('Discard your unsaved meeting draft and any recording?')
    )
      return;
    if (demo) {
      history.replaceState(null, '', location.pathname);
      setDemo(false);
      setMeetings([]);
      setSelected(null);
      setDirty(false);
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
    const minutes = demo
      ? await api('guest/minutes', { transcript: meeting.text })
      : await api('meetings/' + id + '/minutes', { provider });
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
        onTrial={enterTrial}
        onDemos={enterDemos}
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
    meetings: all,
    analyze,
    initialTab,
  };
  const locked = !!busy || recording;
  return (
    <>
      <header className="appbar">
        <div className="wrap bar">
          <button
            className="brand"
            disabled={locked}
            onClick={() => (demo ? enterDemos() : navigate('library'))}
          >
            <AudioLines />
            MeetingMind
          </button>
          <nav className="row">
            <button
              disabled={locked}
              aria-current={
                ['library', 'review', 'compare'].includes(page)
                  ? 'page'
                  : undefined
              }
              onClick={() => (demo ? enterDemos() : navigate('library'))}
            >
              Meetings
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
            {!['new', 'trial'].includes(page) && (
              <button
                className="primary"
                disabled={locked}
                onClick={() => (demo ? enterTrial() : navigate('new'))}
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
              <button
                className="outline"
                disabled={locked}
                onClick={() => exit()}
              >
                <X />
                Exit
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
              <a
                className="link"
                target="_blank"
                rel="noreferrer"
                href="/#meetings"
              >
                Browse sample meetings
              </a>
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
              {page === 'review' &&
              (meeting?.id === sample.id || meeting?.query) ? (
                <>
                  <b>Sample meeting</b> &middot; Prepared recap from a fictional
                  transcript.
                </>
              ) : (
                <>
                  Guest workspace &middot; Changes last until you refresh or
                  exit.
                </>
              )}
            </span>
            <button
              className="quiet"
              disabled={locked}
              onClick={() => exit(true)}
            >
              {token ? 'Return to workspace' : 'Sign in'} <ArrowRight />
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
        {demo && (
          <div hidden={page !== 'trial'}>
            <Trial
              {...{
                api,
                run,
                busy,
                recording,
                setRecording,
                setDirty,
                setError,
                analyze,
              }}
              enabled={status?.audio}
            />
          </div>
        )}
        {demo && page === 'compare' && (
          <section className="card stack">
            <div className="row spread">
              <h2>Compare meetings</h2>
              <button
                className="outline"
                disabled={locked}
                onClick={enterDemos}
              >
                All meetings
              </button>
            </div>
            <Explorer {...props} compare />
          </section>
        )}
        {!loading && page === 'library' && (
          <Library
            {...props}
            compare={() => navigate('compare')}
            viewTasks={() => navigate('tasks')}
            create={() => (demo ? enterTrial() : navigate('new'))}
            dirty={dirty}
          />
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
            key={meeting.id + '-' + initialTab + '-' + source}
            {...props}
            {...{ meeting, generate, source, dirty }}
            back={demo ? enterDemos : () => navigate('library')}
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
