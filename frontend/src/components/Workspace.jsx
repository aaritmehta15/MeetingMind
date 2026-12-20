import { useEffect, useState } from 'react';
import { ListChecks, Plus, Save, Sparkles } from 'lucide-react';
import Capture from './Capture';
import { Steps } from './Journey';
import { Mic, FileUp, NotebookPen } from 'lucide-react';
import { sample } from '../sample';
import GuestLimits from './Trial';

const templates = {
  'Weekly sync':
    'Progress since last week\nBlockers and decisions needed\nNext steps and owners',
  'One-on-one':
    'Check-in\nRecent wins\nChallenges and support\nFeedback and next steps',
  'Project kickoff':
    'Success criteria\nScope and milestones\nRoles and risks\nFirst deliverables',
};

export default function Workspace({
  demo,
  analyze,
  capture,
  setCapture,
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
  const over =
    text.length > (demo ? 3000 : 120000) ||
    (demo && text.split(/\r\n?|\n/).length > 100);
  const disabled =
    busy ||
    recording ||
    (!demo && !title.trim()) ||
    !text.trim() ||
    over ||
    !!file;
  function clear() {
    setTitle('');
    setText('');
    setOutline('');
    setFile(null);
    plan(null);
  }
  function submit(withAI) {
    run(withAI ? 'Creating your recap' : 'Opening meeting', async () => {
      if (demo) {
        await analyze(text, title, withAI);
        clear();
      } else await save(title.trim(), text, withAI, clear);
    });
  }
  return (
    <>
      <Steps step={0} />
      <div className="heading">
        <h1>New meeting</h1>
        <p>
          {capture === 'record'
            ? 'Record with permission, then review the transcript.'
            : capture === 'upload'
              ? 'Bring in a recording or transcript, then check the details.'
              : 'Add your notes as you go. Include names to keep track of who said what.'}
        </p>
      </div>
      <div className="columns capturePage">
        <section className="card stack">
          <div className="switcher">
            {[
              [Mic, 'Record', 'record'],
              [FileUp, 'Import', 'upload'],
              [NotebookPen, 'Notes', 'notes'],
            ].map(([Icon, label, key]) => (
              <button
                key={key}
                disabled={!!busy || recording || !!file}
                aria-pressed={capture === key}
                onClick={() => setCapture(key)}
              >
                <Icon />
                {label}
              </button>
            ))}
          </div>
          <label>
            Meeting title {demo && <span className="optional">(optional)</span>}
            <input
              disabled={!!busy}
              value={title}
              maxLength={255}
              placeholder="Weekly product review"
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <Capture
            guest={demo}
            mode={capture}
            {...{ recording, setRecording, api, run, setError, file, setFile }}
            append={(value) => {
              setText((old) => [old, value].filter(Boolean).join('\n'));
              setCapture('notes');
            }}
            busy={!!busy}
            enabled={status?.audio}
          />
          <div className="row spread">
            <label htmlFor="meeting-text">Transcript or notes</label>
            {!text && demo && (
              <button
                className="link"
                disabled={!!busy || recording}
                onClick={() => {
                  setText(sample.text);
                  setTitle(title || sample.title);
                  setCapture('notes');
                }}
              >
                Use sample notes
              </button>
            )}
          </div>
          <textarea
            id="meeting-text"
            aria-label="Transcript or notes"
            rows={capture === 'notes' ? 9 : 4}
            disabled={!!busy}
            placeholder="Paste a transcript or take notes. Add names like “Maya: I’ll send the proposal” to identify speakers."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <small>
            {text.length.toLocaleString()} /{' '}
            {demo ? '3,000 characters, 100 lines' : '120,000 characters'}{' '}
            &middot; {demo ? 'Groq' : provider} receives text when you create a
            recap.
          </small>
          {over && <p role="alert">Shorten your notes to fit this meeting.</p>}
          {file && <p>Transcribe or discard the audio before saving.</p>}
          <div className="row">
            <button
              className="primary"
              disabled={!!disabled || !provider}
              onClick={() => submit(true)}
            >
              <Sparkles />
              {demo ? 'Create recap' : 'Save & create recap'}
            </button>
            <button
              className="outline"
              disabled={!!disabled}
              onClick={() => submit(false)}
            >
              <Save />
              {demo ? 'Open without AI' : 'Save only'}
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
        <aside className="stack">
          <section className="card stack agendaPanel">
            <h2>
              <ListChecks />
              Agenda
            </h2>
            <p>
              Start with a template or bring in unfinished tasks. Download your
              agenda to keep it separate from the recap.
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
          </section>
          {demo && <GuestLimits />}
        </aside>
      </div>
    </>
  );
}
