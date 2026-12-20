import { useState } from 'react';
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
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  function edit(value) {
    setText(value);
    setDirty(!!value);
  }
  const tooLong = text.length > 3000 || text.split(/\r\n?|\n/).length > 100;
  return (
    <>
      <div className="heading">
        <h1>Try your own meeting</h1>
        <p>
          Paste notes, upload a short clip or record a message. Change a detail
          and see how the recap responds.
        </p>
      </div>
      <div className="columns">
        <section className="card stack">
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
                  edit(sample.text);
              }}
            >
              Load editable example
            </button>
          </div>
          <textarea
            aria-label="Trial transcript"
            rows={10}
            placeholder={
              'Mira: Let’s launch on Tuesday.\nLeo: I’ll send the invitations by Monday.'
            }
            value={text}
            disabled={!!busy}
            onChange={(e) => edit(e.target.value)}
          />
          <small>
            {text.length.toLocaleString()} / 3,000 characters · 100 lines
            maximum
          </small>
          {tooLong && <p role="alert">Shorten your notes to fit the trial.</p>}
          {file && <p>Transcribe or discard the attached recording first.</p>}
          <button
            className="primary large"
            disabled={!!busy || !!file || recording || !text.trim() || tooLong}
            onClick={() => run('Creating a live recap', () => analyze(text))}
          >
            <Sparkles />
            Generate live recap
          </button>
          <p>
            Groq processes submitted text, questions and audio. Use
            non-sensitive content. MeetingMind keeps trial results in this tab
            until you refresh or exit.
          </p>
        </section>
        <aside className="card stack">
          <h2>Or try audio</h2>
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
            append={(value) => edit([text, value].filter(Boolean).join('\n'))}
          />
          <h3>What to try next</h3>
          <p>
            Ask your own question, check a cited line, add a task or edit the
            email draft. Visitors share up to 12 recaps or questions and six
            audio clips per day. Limits reset at midnight UTC.
          </p>
        </aside>
      </div>
    </>
  );
}
