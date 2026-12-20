import { useEffect, useState } from 'react';
import { AudioLines, LogOut, Moon, Sun, CircleHelp } from 'lucide-react';
import ExtractionStudio from './components/ExtractionStudio';
import QueryHub from './components/QueryHub';
import AuthScreen from './components/AuthScreen';
import GlobalTasks from './components/GlobalTasks';
import FeatureGuideModal from './components/FeatureGuideModal';
import Workspace from './components/Workspace';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import './workspace.css';

const tabs = { home: 'Meetings', tasks: 'Tasks', intelligence: 'Intelligence', studio: 'Extraction studio' };

function AppContent() {
  const { token, authFetch, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [tab, setTab] = useState('home');
  const [provider, setProvider] = useState('groq');
  const [status, setStatus] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [error, setError] = useState('');
  const [guide, setGuide] = useState('');

  async function refresh() {
    try {
      const res = await authFetch('/api/meetings');
      if (!res.ok) throw Error();
      setMeetings(await res.json());
      setError('');
    } catch {
      setError('Could not load your meetings.');
    }
  }
  useEffect(() => {
    fetch('/api/status').then(r => r.json()).then(data => {
      setStatus(data);
      setProvider(data.providers.includes(data.default_provider) ? data.default_provider : data.providers[0] || "");
    }).catch(() => setError('Cannot reach the server.'));
    if (token) refresh();
  }, [token]);

  if (!token) return <AuthScreen invite={status?.invite} />;
  const props = { userMeetings: meetings, fetchUserMeetings: refresh, provider, onOpenGuide: (key='studio') => setGuide(key) };
  return <>
    <header className="mm-bar">
      <strong><AudioLines />MeetingMind</strong>
      <nav>{Object.entries(tabs).map(([key,label]) =>
        <button key={key} aria-current={key===tab ? 'page' : undefined} onClick={()=>setTab(key)}>{label}</button>)}</nav>
      <div>
        <select aria-label="AI provider" value={provider} onChange={e=>setProvider(e.target.value)}>
          {status?.providers?.map(name=><option key={name} value={name}>{name[0].toUpperCase()+name.slice(1)}</option>)}
        </select>
        <button aria-label="Feature guide" onClick={()=>setGuide('studio')}><CircleHelp/></button>
        <button aria-label="Toggle theme" onClick={toggleTheme}>{isDark ? <Sun/> : <Moon/>}</button>
        <button aria-label="Sign out" onClick={logout}><LogOut/></button>
      </div>
    </header>
    {error && <p role="alert">{error} <button onClick={refresh}>Retry</button></p>}
    <main>
      <div hidden={tab!=='home'}><Workspace {...props} status={status} visible={tab==='home'}/></div>
      {tab==='studio' && <ExtractionStudio {...props}/>}
      {tab==='intelligence' && <QueryHub {...props}/>}
      {tab==='tasks' && <GlobalTasks onOpenGuide={setGuide}/>}
    </main>
    <FeatureGuideModal isOpen={!!guide} onClose={()=>setGuide('')} initialFeature={guide || 'studio'}/>
  </>;
}

function Session() {
  const { token } = useAuth();
  return <AppContent key={token || 'guest'}/>;
}

export default function App() {
  return <ThemeProvider><AuthProvider><Session/></AuthProvider></ThemeProvider>;
}
