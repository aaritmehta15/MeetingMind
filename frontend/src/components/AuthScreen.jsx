import { useState } from 'react';
import { AudioLines, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthScreen({invite}) {
  const { login, register } = useAuth();
  const [newUser, setNew] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await (newUser ? register : login)(data.get('username').trim(),data.get('password'),data.get('invite') || '');
    } catch(err) { setError(err.message); setBusy(false); }
  }
  return <main className="mm mm-login">
    <section>
      <strong className="mm-logo"><AudioLines/>MeetingMind</strong>
      <h1>From conversation<br/>to <em>follow-through.</em></h1>
      <p>Record a meeting, check decisions against the transcript and turn commitments into tasks.</p>
      <div className="mm-wave" aria-hidden="true">{Array.from({length:68},(_,i)=>
        <i key={i} style={{height: 6+Math.abs(Math.sin(i*.21)*Math.cos(i*.49))*82}}/>)}</div>
    </section>
    <form className="mm-card" onSubmit={submit}>
      <h2>{newUser?'Create your account':'Welcome back'}</h2>
      <label>Username<input required name="username" autoComplete="username" maxLength={50}/></label>
      <label>Password<input required name="password" type="password" minLength={newUser ? 8 : 1}
        autoComplete={newUser?'new-password':'current-password'} placeholder={newUser?'At least 8 characters':''}/></label>
      {newUser && invite && <label>Invite code<input required type="password" name="invite"/></label>}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{newUser?'Create account':'Sign in'} <ArrowRight/></button>
      <button type="button" disabled={busy} onClick={()=>{setNew(!newUser);setError('');}}>{newUser?'Back to sign in':'Create an account'}</button>
    </form>
  </main>;
}
