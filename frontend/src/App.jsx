import { useCallback, useEffect, useState } from 'react';
import {
  House,
  FolderClosed,
  ListChecks,
  LogOut,
  Moon,
  Sun,
  Plus,
  X,
  Settings2,
} from 'lucide-react';
import { useAuth, useTheme } from './context/hooks';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import AuthScreen, { Entrance } from './components/AuthScreen';
import Home from './components/Home';
import { Journey } from './components/Journey';
import '@fontsource-variable/dm-sans/index.css';
import Workspace from './components/Workspace';
import Meeting from './components/Meeting';
import Tasks from './components/Tasks';
import Library from './components/Library';
import { sample } from './sample';
import './workspace.css';
import './journey.css';
import './entrance.css';
import { Explorer } from './components/Demos';
import { scenarios } from './scenarios';

function AppContent() {
  const { token, authFetch, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [demo, setDemo] = useState(
    !token || ['#demo', '#try', '#demos', '#meetings'].includes(location.hash),
  );
  const [mode, setMode] = useState('');
  const [page, go] = useState(
    {
      '#demos': 'library',
      '#meetings': 'library',
      '#try': 'new',
      '#new': 'new',
      '#demo': 'review',
      '#guest': 'home',
    }[location.hash] || (token ? 'home' : 'welcome'),
  );
  useEffect(() => {
    if (!history.state)
      history.replaceState(
        {
          next: page,
          id: location.hash === '#demo' ? sample.id : null,
          tab: 'recap',
          demo,
        },
        '',
        location.href,
      );
  }, [page, demo]);
  const [selected, setSelected] = useState(
    location.hash === '#demo' ? sample.id : null,
  );
  const [capture, setCapture] = useState('notes');
  const [drafts, setDrafts] = useState({});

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
  const navigate = useCallback(
    function navigate(
      next,
      id = null,
      line = null,
      tab = 'recap',
      remember = true,
    ) {
      setError('');
      showSettings(false);
      setMode('');
      if (next === 'review' || next === 'done') {
        setSelected(id);
        setSource(line);
        startAt(tab);
      }
      go(next);
      if (remember) {
        const hash = demo
          ? {
              home: '#guest',
              library: '#meetings',
              new: '#new',
              review: id === sample.id ? '#demo' : '#review',
              tasks: '#tasks',
              compare: '#compare',
            }[next] || ''
          : '';
        history.pushState(
          { next, id, line, tab, demo },
          '',
          location.pathname + hash,
        );
      }
      window.scrollTo(0, 0);
    },
    [demo],
  );
  useEffect(() => {
    const back = (e) => {
      if (recording || busy) {
        history.pushState(null, '', location.pathname);
        return;
      }
      const state = e.state;
      if (
        state &&
        state.demo === demo &&
        !(
          state.next === 'welcome' &&
          (dirty || tasks.length || meetings.length || token)
        ) &&
        (!['review', 'done'].includes(state.next) ||
          meetings.some((m) => m.id === state.id) ||
          (demo &&
            (state.id === sample.id ||
              scenarios.some((m) => m.id === state.id))))
      ) {
        navigate(state.next, state.id, state.line, state.tab, false);
      } else navigate('home', null, null, 'recap', false);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [demo, meetings, busy, recording, navigate, dirty, tasks, token]);
  function open(id, line = null, tab = 'recap') {
    navigate('review', id, line, tab);
  }
  function create(method = 'notes') {
    if (!dirty) setCapture(method);
    navigate('new');
  }
  function authenticate(next) {
    if (
      (dirty || meetings.length || tasks.length) &&
      !window.confirm(
        'Your guest work will be cleared after sign-in. Download any notes you need before continuing.',
      )
    )
      return;
    if (token) {
      history.replaceState(null, '', location.pathname);
      setTasks([]);
      setMeetings([]);
      setDrafts({});
      setDemo(false);
      navigate('home', null, null, 'recap', false);
    } else setMode(next);
  }
  function samples() {
    window.open('/#meetings', '_blank', 'noopener,noreferrer');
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
  function exit() {
    if (
      (dirty || (demo && (tasks.length || meetings.length))) &&
      !window.confirm(
        'Leave this workspace and discard unsaved guest work or drafts?',
      )
    )
      return;
    history.replaceState(null, '', location.pathname);
    if (demo) location.reload();
    else logout();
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
  const access = {
    invite: status?.invite,
    offline: status?.offline,
    tryDemo: () => open(sample.id),
  };
  if (page === 'welcome' && !token)
    return (
      <Entrance
        {...access}
        guest={() => navigate('home')}
        library={() => navigate('library')}
      />
    );
  return (
    <>
      {mode && <AuthScreen {...{ mode, setMode }} {...access} />}
      <header className="appbar">
        <div className="wrap bar">
          <button
            className="brand"
            disabled={locked}
            onClick={() => navigate('home')}
          >
            <img src="/mark.svg" alt="" />
            MeetingMind
          </button>
          <nav className="row" aria-label="Main">
            {[
              [House, 'Home', 'home'],
              [FolderClosed, 'Meetings', 'library'],
              [ListChecks, 'Tasks', 'tasks'],
            ].map(([Icon, title, key]) => (
              <button
                key={key}
                disabled={locked}
                aria-current={
                  page === key ||
                  (key === 'library' &&
                    ['review', 'compare', 'done'].includes(page))
                    ? 'page'
                    : undefined
                }
                onClick={() => navigate(key)}
              >
                <Icon />
                {title}
                {key === 'tasks' && !!tasks.length && (
                  <span className="count">
                    {tasks.filter((t) => !t.done).length}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="row controls">
            {!['new', 'home'].includes(page) && (
              <button
                className="primary newAction"
                disabled={locked}
                aria-label={dirty ? 'Resume draft' : 'New meeting'}
                onClick={() => create()}
              >
                <Plus />
                <span>{dirty ? 'Resume draft' : 'New meeting'}</span>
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
              <>
                {!token && page === 'home' && (
                  <button
                    className="inviteLink"
                    disabled={locked}
                    onClick={() => authenticate('register')}
                  >
                    Create account
                  </button>
                )}
                <button
                  className="signin"
                  disabled={locked}
                  onClick={() => authenticate('login')}
                >
                  {token ? 'My workspace' : 'Sign in'}
                </button>
                {!token && (
                  <button
                    className="icon"
                    title="Exit guest workspace"
                    aria-label="Exit"
                    onClick={exit}
                    disabled={locked}
                  >
                    <LogOut />
                  </button>
                )}
              </>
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
        {page === 'home' && (
          <Home
            {...props}
            {...{ create, locked, dirty, loading, samples }}
            library={() => navigate('library')}
            viewTasks={() => navigate('tasks')}
            auth={() => authenticate('login')}
            signedIn={!!token}
          />
        )}
        {page === 'done' && meeting && (
          <Journey
            edits={drafts[meeting.id]}
            meeting={meeting}
            {...props}
            home={() => navigate('home')}
            viewTasks={() => navigate('tasks')}
          />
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
        {demo && page === 'compare' && (
          <section className="card stack">
            <div className="row spread">
              <h2>Compare meetings</h2>
              <button
                className="outline"
                disabled={locked}
                onClick={() => navigate('library')}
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
            create={() => create()}
            dirty={dirty}
          />
        )}
        {page === 'tasks' && <Tasks {...props} />}
        <div hidden={page !== 'new'}>
          <Workspace
            key={(demo ? 'guest' : 'account') + (agenda ? 'prepared' : 'blank')}
            {...{ demo, analyze, capture, setCapture }}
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
        {page === 'review' && meeting && (
          <Meeting
            key={meeting.id + '-' + initialTab + '-' + source}
            {...props}
            {...{ meeting, generate, source, dirty }}
            back={() => navigate('library')}
            edits={drafts[meeting.id]}
            persist={(edits) =>
              setDrafts((old) => ({ ...old, [meeting.id]: edits }))
            }
            finish={(email, subject) => {
              setDrafts((old) => ({
                ...old,
                [meeting.id]: {
                  ...old[meeting.id],
                  finishedEmail: email,
                  subject,
                },
              }));
              navigate('done', meeting.id);
            }}
            follow={(draft) => {
              setCapture('notes');
              plan(draft);
              navigate('new');
            }}
            remove={async () => {
              await api('meetings/' + meeting.id, undefined, 'DELETE');
              setDrafts((old) => {
                const next = { ...old };
                delete next[meeting.id];
                return next;
              });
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
