import { useState, useEffect, useRef } from 'react';
import { ArrowRight, Eye, EyeOff, Moon, Sun, X } from 'lucide-react';
import { useAuth, useTheme } from '../context/hooks';

function Credentials({ invite, offline, mode, setMode, close }) {
  const { login, register } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [visible, reveal] = useState(false);
  const signup = mode === 'register';
  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await (signup ? register : login)(
        data.get('username').trim(),
        data.get('password'),
        data.get('invite') || '',
      );
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <form className="login" onSubmit={submit}>
      {close && (
        <button
          disabled={busy}
          type="button"
          className="icon closeDialog"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
      )}
      <h2>{signup ? 'Create account' : 'Sign in'}</h2>
      <p>
        {signup
          ? invite
            ? 'You’ll need an invitation from the workspace owner to register.'
            : 'Keep your meetings and tasks together in a private workspace.'
          : 'Access your saved meetings, tasks and transcripts.'}
      </p>
      <div className="swap">
        {signup ? 'Already have an account?' : 'New to MeetingMind?'}{' '}
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => setMode(signup ? 'login' : 'register')}
        >
          {signup ? 'Sign in' : 'Create account'}
        </button>
      </div>
      <label>
        Username
        <input
          required
          name="username"
          autoComplete="username"
          placeholder={signup ? 'At least 3 characters' : ''}
          minLength={signup ? 3 : 1}
          maxLength={50}
        />
      </label>
      <div className="password">
        <label>
          Password
          <input
            required
            name="password"
            type={visible ? 'text' : 'password'}
            minLength={signup ? 8 : 1}
            autoComplete={signup ? 'new-password' : 'current-password'}
            placeholder={signup ? 'At least 8 characters' : ''}
          />
        </label>
        <button
          className="icon"
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => reveal(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {signup && invite && (
        <label>
          Invite code
          <input required type="password" name="invite" autoComplete="off" />
        </label>
      )}
      {(error || offline) && (
        <p role="alert">
          {error || 'Cannot connect. You can still open the demo.'}
        </p>
      )}
      <button
        className="primary"
        disabled={busy || offline || invite === undefined}
      >
        {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}{' '}
        {!busy && <ArrowRight />}
      </button>
    </form>
  );
}

export default function AuthScreen({ tryDemo, ...props }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const close = () => props.setMode('');
  return (
    <dialog
      className="signDialog"
      ref={dialog}
      onCancel={close}
      aria-label={props.mode === 'register' ? 'Create account' : 'Sign in'}
    >
      <Credentials key={props.mode} {...props} close={close} />
      <button className="outline" onClick={tryDemo}>
        Try demo <ArrowRight />
      </button>
    </dialog>
  );
}

export function Entrance({ tryDemo, guest, library, ...props }) {
  const { isDark, toggleTheme } = useTheme();
  const [mode, setMode] = useState('login');
  return (
    <main className="entrance">
      <section className="cover">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          MeetingMind
        </div>
        <div className="intro">
          <h1>
            Who agreed
            <br />
            to do <em>what?</em>
          </h1>
          <p>
            Record a meeting or import a transcript to get a recap, assigned
            tasks and a follow-up email draft.
          </p>
          <div className="row">
            <button className="tryDemo" onClick={tryDemo}>
              Try demo <ArrowRight />
            </button>
            <span>No account needed</span>
          </div>
        </div>
        <svg
          className="soundprint"
          viewBox="0 0 800 320"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          {Array.from({ length: 66 }, (_, i) => {
            const t = i / 65;
            return (
              <path
                key={i}
                stroke="currentColor"
                strokeWidth="1"
                d={`M-10 ${135 + 185 * t} C145 ${315 - 425 * t} 215 ${-140 + 590 * t} 400 ${165 + 83 * t} S670 ${430 - 625 * t} 815 ${30 + 330 * t}`}
              />
            );
          })}
        </svg>
      </section>
      <section className="access">
        <button
          className="icon"
          aria-label="Toggle theme"
          onClick={toggleTheme}
        >
          {isDark ? <Sun /> : <Moon />}
        </button>
        <div className="entryForm">
          <Credentials key={mode} {...props} mode={mode} setMode={setMode} />
          <div className="guestLinks">
            <button className="link" onClick={guest}>
              Continue as guest <ArrowRight />
            </button>
            <small>Guest work clears when you refresh or exit.</small>
            <button className="link" onClick={library}>
              Browse sample meetings
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
