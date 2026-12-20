import { useState, useEffect, useRef } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useAuth } from '../context/hooks';

export default function AuthScreen({ invite, mode, setMode, offline }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const { login, register } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signup = mode === 'register';
  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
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
  const go = (next) => {
    setMode(next);
    setError('');
  };
  return (
    <dialog
      className="signDialog"
      ref={dialog}
      onCancel={() => go('')}
      aria-label={signup ? 'Create account' : 'Sign in'}
    >
      <button
        className="icon closeDialog"
        aria-label="Close"
        onClick={() => go('')}
      >
        <X />
      </button>
      <img width="42" height="42" src="/mark.svg" alt="" />
      <form className="stack login" onSubmit={submit}>
        <h2>{signup ? 'Create your workspace' : 'Welcome back'}</h2>
        {signup && invite && (
          <p>
            Use the invite code from the workspace owner. You’ll only need it at
            registration.
          </p>
        )}
        <label>
          Username
          <input
            required
            name="username"
            autoComplete="username"
            minLength={signup ? 3 : 1}
            maxLength={50}
          />
        </label>
        <label>
          Password
          <input
            required
            name="password"
            type="password"
            minLength={signup ? 8 : 1}
            autoComplete={signup ? 'new-password' : 'current-password'}
            placeholder={signup ? 'At least 8 characters' : ''}
          />
        </label>
        {signup && invite && (
          <label>
            Invite code
            <input required type="password" name="invite" autoComplete="off" />
          </label>
        )}
        {(error || offline) && (
          <p role="alert">
            {error || 'Cannot connect. Retry later or explore the sample.'}
          </p>
        )}
        <button
          className="primary"
          disabled={busy || offline || invite === undefined}
        >
          {signup ? 'Create account' : 'Sign in'} <ArrowRight />
        </button>
        <button
          className="quiet"
          type="button"
          disabled={busy}
          onClick={() => go(signup ? 'login' : 'register')}
        >
          {signup ? 'Back to sign in' : 'Create an account'}
        </button>
      </form>
    </dialog>
  );
}
