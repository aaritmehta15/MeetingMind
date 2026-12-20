import { useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  ChevronRight,
  CircleDashed,
  FileText,
  Code2,
  Quote,
} from 'lucide-react';
import { useAuth } from '../context/hooks';
import { sample } from '../sample';

export default function AuthScreen({
  invite,
  onTrial,
  onDemos,
  onDemo,
  mode,
  setMode,
  offline,
}) {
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
    <div className="front">
      <header className="bar wrap">
        <button className="brand" onClick={() => go('')}>
          <AudioLines />
          MeetingMind
        </button>
        <div className="row">
          <a
            className="quiet repo"
            href="https://github.com/aaritmehta15/MeetingMind"
            target="_blank"
            rel="noreferrer"
          >
            <Code2 />
            GitHub
          </a>
          <button className="outline" onClick={() => go(mode ? '' : 'login')}>
            {mode ? 'Back' : 'Sign in'} <ArrowRight />
          </button>
        </div>
      </header>
      <main className="wrap hero">
        <section>
          <div className="eyebrow">
            <span className="dot" /> Meeting assistant
          </div>
          <h1>
            Leave every meeting with <em>next steps.</em>
          </h1>
          <p>
            Turn recordings and notes into decisions, assigned tasks and a
            follow-up email. Check each detail against the original
            conversation.
          </p>
          <div className="row">
            <button className="primary large" onClick={onDemos}>
              Explore all demos <ArrowRight />
            </button>
            <button className="outline large" onClick={onTrial}>
              Try live AI <ArrowRight />
            </button>
            <button className="quiet" onClick={() => go('register')}>
              {invite ? 'Have an invite?' : 'Create account'}
              <ChevronRight />
            </button>
          </div>
          <small>
            No account needed. Try eight sample meetings or your own notes and
            audio.
          </small>
        </section>
        {mode ? (
          <form className="card stack login" onSubmit={submit}>
            <h2>{signup ? 'Create your workspace' : 'Welcome back'}</h2>
            {signup && invite && (
              <p>
                Use the invite code from the workspace owner. You’ll only need
                it at registration.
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
                <input
                  required
                  type="password"
                  name="invite"
                  autoComplete="off"
                />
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
            <button className="quiet mobile" type="button" onClick={onDemo}>
              Explore the sample instead
            </button>
          </form>
        ) : (
          <section className="preview card">
            <div className="row spread">
              <span className="eyebrow">
                <FileText />
                Sample meeting
              </span>
              <span className="pill">Recap</span>
            </div>
            <h2>{sample.title}</h2>
            <div className="wave" aria-hidden="true">
              {Array.from({ length: 86 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    height:
                      5 +
                      Math.abs(Math.sin(i * 0.181) * Math.cos(i * 0.41)) * 52,
                  }}
                />
              ))}
            </div>
            <div className="quote">
              <Quote />
              “We agreed to launch an invite-only beta on June 18.”
              <small>Mira · Line 3</small>
            </div>
            <h3>Next steps</h3>
            <div className="preview-task">
              <CircleDashed />
              Invite pilot customers <b>Nina</b>
            </div>
            <div className="preview-task">
              <CircleDashed />
              Finish iOS checks <b>Leo</b>
            </div>
            <button className="quiet" onClick={onDemo}>
              Explore sample meeting <ArrowRight />
            </button>
          </section>
        )}
      </main>
      <footer className="wrap steps">
        {[
          [
            '01',
            'Explore the demos',
            'Compare meetings or bring your own audio.',
          ],
          [
            '02',
            'Trace the evidence',
            "Test parent-child search and inspect the AI agent's tools.",
          ],
          [
            '03',
            'Follow through',
            'Track tasks and prepare Gmail and Calendar drafts.',
          ],
        ].map(([n, t, p]) => (
          <div key={n}>
            <b>{n}</b>
            <strong>{t}</strong>
            <p>{p}</p>
          </div>
        ))}
      </footer>
    </div>
  );
}
