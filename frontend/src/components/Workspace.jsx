import { useEffect, useState } from 'react';
import { ListChecks, Plus, Save, Sparkles } from 'lucide-react';
import Capture from './Capture';

const templates = {
  'Weekly sync':
    'Progress since last week\nBlockers and decisions needed\nNext steps and owners',
  'One-on-one':
    'Check-in\nRecent wins\nChallenges and support\nFeedback and next steps',
  'Project kickoff':
    'Success criteria\nScope and milestones\nRoles and risks\nFirst deliverables',
};

export default function Workspace({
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
}) {
  const [title, setTitle] = useState(agenda?.title || '');
  const [text, setText] = useState(agenda?.text || '');
  const [outline, setOutline] = useState(agenda?.outline || '');
  const [file, setFile] = useState(null);
  const dirty = !!(title || text || outline || recording || file);
  useEffect(() => {
    setDirty(dirty);
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, setDirty]);
  const disabled =
    busy ||
    recording ||
    !title.trim() ||
    !text.trim() ||
    text.length > 120000 ||
    !!file;
  function clear() {
    setTitle('');
    setText('');
    setOutline('');
    setFile(null);
    plan(null);
  }
  function submit(analyze) {
    run('Saving meeting', async () => {
      await save(title.trim(), text, analyze, clear);
    });
  }
  return (
    <>
      <div className="heading">
        <h1>New meeting</h1>
        <p>Start with notes, import a file or record your microphone.</p>
      </div>
      <div className="columns">
        <section className="card stack">
          <label>
            Meeting title
            <input
              disabled={!!busy}
              value={title}
              maxLength={255}
              placeholder="Weekly product review"
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <Capture
            {...{ recording, setRecording, api, run, setError, file, setFile }}
            append={(value) =>
              setText((old) => [old, value].filter(Boolean).join('\n'))
            }
            busy={!!busy}
            enabled={status?.audio}
          />
          <label>
            Transcript or notes
            <textarea
              rows={10}
              disabled={!!busy}
              placeholder="Paste a transcript or take notes. Add names like “Maya: I’ll send the proposal” to identify speakers."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <small>
            {text.length.toLocaleString()} / 120,000 characters · Check speaker
            names and dates before creating a recap with {provider}.
          </small>
          {file && <p>Transcribe or discard the audio before saving.</p>}
          <div className="row">
            <button
              className="primary"
              disabled={!!disabled || !provider}
              onClick={() => submit(true)}
            >
              <Sparkles />
              Save & create recap
            </button>
            <button
              className="outline"
              disabled={!!disabled}
              onClick={() => submit(false)}
            >
              <Save />
              Save only
            </button>
            {dirty && (
              <button
                className="quiet"
                disabled={!!busy || recording}
                onClick={() => {
                  if (
                    window.confirm('Discard this draft and any attached audio?')
                  )
                    clear();
                }}
              >
                Discard draft
              </button>
            )}
          </div>
        </section>
        <aside className="card stack">
          <h2>
            <ListChecks />
            Agenda
          </h2>
          <p>
            Choose a starting point or bring forward open tasks. This scratchpad
            stays separate from your saved transcript.
          </p>
          <div className="row">
            {Object.entries(templates).map(([name, value]) => (
              <button
                className="chip"
                key={name}
                onClick={() =>
                  setOutline((old) => [old, value].filter(Boolean).join('\n'))
                }
              >
                {name}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Agenda"
            rows={7}
            placeholder="What do you want to cover?"
            value={outline}
            onChange={(e) => setOutline(e.target.value)}
          />
          {outline && (
            <a
              className="outline"
              download="agenda.txt"
              href={
                'data:text/plain;charset=utf-8,' + encodeURIComponent(outline)
              }
            >
              Download agenda
            </a>
          )}
          {tasks
            .filter((t) => !t.done)
            .map((t) => (
              <button
                className="quiet"
                key={t.id}
                onClick={() =>
                  setOutline((old) =>
                    [old, t.description].filter(Boolean).join('\n'),
                  )
                }
              >
                <Plus />
                {t.description}
              </button>
            ))}
        </aside>
      </div>
    </>
  );
}
