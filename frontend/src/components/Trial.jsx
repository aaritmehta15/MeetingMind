import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import Capture from './Capture';
import { sample } from '../sample';

export default function Trial({
  run,
  busy,
  api,
  recording,
  setRecording,
  setDirty,
  setError,
  analyze,
  enabled,
}) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const hasDraft = !!(title || text || file || recording);
  useEffect(() => {
    setDirty(hasDraft);
    if (!hasDraft) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasDraft, setDirty]);
  function submit(withAI) {
    run(withAI ? 'Creating your recap' : 'Opening meeting', async () => {
      await analyze(text, title, withAI);
      setTitle('');
      setText('');
    });
  }
  const tooLong = text.length > 3000 || text.split(/\r\n?|\n/).length > 100;
  return (
    <>
      <div className="heading">
        <h1>New meeting</h1>
        <p>
          Add your notes or transcribe a recording. Review the text before
          creating your recap.
        </p>
      </div>
      <div className="columns">
        <section className="card stack">
          <label>
            Meeting title
            <input
              placeholder="Weekly project review"
              maxLength={255}
              disabled={!!busy}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
              }}
            />
          </label>
          <div className="row spread">
            <h2>Meeting notes</h2>
            <button
              className="outline"
              disabled={!!busy || recording}
              onClick={() => {
                if (
                  !text ||
                  window.confirm('Replace your notes with an editable example?')
                )
                  setText(sample.text);
              }}
            >
              Use sample notes
            </button>
          </div>
          <textarea
            aria-label="Transcript or notes"
            rows={10}
            placeholder={
              'Mira: Let’s launch on Tuesday.\nLeo: I’ll send the invitations by Monday.'
            }
            value={text}
            disabled={!!busy}
            onChange={(e) => setText(e.target.value)}
          />
          <small>
            {text.length.toLocaleString()} / 3,000 characters · 100 lines
            maximum
          </small>
          {tooLong && (
            <p role="alert">
              Use a shorter excerpt or sign in for longer meetings.
            </p>
          )}
          {file && <p>Transcribe or discard the attached recording first.</p>}
          <button
            className="primary large"
            disabled={!!busy || !!file || recording || !text.trim() || tooLong}
            onClick={() => submit(true)}
          >
            <Sparkles />
            Create recap
          </button>
          <button
            className="outline"
            disabled={!!busy || !!file || recording || !text.trim() || tooLong}
            onClick={() => submit(false)}
          >
            Open without AI
          </button>
          <p>
            Groq processes submitted text, questions and audio. Use
            non-sensitive content. MeetingMind keeps guest meetings in this tab
            until you refresh or exit.
          </p>
        </section>
        <aside className="card stack">
          <h2>Recording</h2>
          <Capture
            guest
            {...{
              file,
              setFile,
              recording,
              setRecording,
              run,
              api,
              setError,
              enabled,
            }}
            busy={!!busy}
            append={(value) =>
              setText([text, value].filter(Boolean).join('\n'))
            }
          />
          <h3>Guest limits</h3>
          <p>
            Guests share up to 12 recaps or questions and six audio clips per
            day. Limits reset at midnight UTC.
          </p>
        </aside>
      </div>
    </>
  );
}
