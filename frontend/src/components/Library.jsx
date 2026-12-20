import { useState } from 'react';
import { ArrowRight, FileText, Plus, Search, Sparkles } from 'lucide-react';
import { day } from '../sample';
import { Reply } from './Meeting';

export default function Library({
  meetings,
  open,
  create,
  dirty,
  provider,
  api,
  run,
  busy,
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null);
  const visible = meetings.filter((m) =>
    (m.title + ' ' + m.text).toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <>
      <div className="heading">
        <h1>Meetings</h1>
        <p>
          {meetings.length
            ? 'Revisit decisions, check a quote or plan your next conversation.'
            : 'Start with a recording, a transcript or a few notes.'}
        </p>
      </div>
      <div className="columns">
        <section className="card stack">
          <div className="row">
            <Search />
            <input
              className="grow"
              aria-label="Find meetings"
              placeholder="Search titles and transcripts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {visible.map((m) => (
            <button
              key={m.id}
              className="entry"
              disabled={!!busy}
              onClick={() => open(m.id)}
            >
              <FileText />
              <span className="grow">
                {m.title}
                <small>
                  {day(m)} · {m.minutes ? 'Recap ready' : 'Transcript'}
                </small>
              </span>
              <ArrowRight />
            </button>
          ))}
          {!visible.length &&
            (meetings.length ? (
              <p>No meetings match this search.</p>
            ) : (
              <div className="empty stack">
                <FileText />
                <h2>Your first meeting</h2>
                <p>
                  Add notes, check the recap and turn a commitment into a task.
                  You can also save the transcript without AI.
                </p>
                <button className="primary" onClick={create}>
                  <Plus />
                  {dirty ? 'Resume draft' : 'Start a meeting'}
                </button>
              </div>
            ))}
        </section>
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!selected.length || !question.trim()) return;
            setResult(null);
            run('Comparing meetings', async () =>
              setResult(
                await api('corpus/ask', {
                  question,
                  provider,
                  selected_meetings: selected,
                }),
              ),
            );
          }}
        >
          <h2>
            <Sparkles />
            Ask across meetings
          </h2>
          <p>
            Choose the meetings to include. Only selected material goes to{' '}
            {provider}.
          </p>
          {!!meetings.length && (
            <div className="choices">
              {meetings.map((m) => (
                <label className="check" key={m.id}>
                  <input
                    type="checkbox"
                    disabled={!!busy}
                    checked={selected.includes(m.id)}
                    onChange={(e) => {
                      setResult(null);
                      setSelected(
                        e.target.checked
                          ? [...selected, m.id]
                          : selected.filter((id) => id !== m.id),
                      );
                    }}
                  />
                  {m.title}
                </label>
              ))}
            </div>
          )}
          <textarea
            rows="3"
            aria-label="Question across meetings"
            placeholder="How has the launch plan changed?"
            value={question}
            maxLength={1500}
            disabled={!!busy}
            onChange={(e) => {
              setQuestion(e.target.value);
              setResult(null);
            }}
          />
          <button
            className="primary"
            disabled={
              !!busy || !provider || !selected.length || !question.trim()
            }
          >
            Ask about {selected.length}{' '}
            {selected.length === 1 ? 'meeting' : 'meetings'}
          </button>
          {result && (
            <>
              <Reply text={result.answer} />
              <h3>Related passages</h3>
              {result.sources.map((s, i) => (
                <details key={i}>
                  <summary>{s.source}</summary>
                  <p>{s.excerpt}</p>
                  <button
                    type="button"
                    className="link"
                    onClick={() => open(Number(s.meeting_id))}
                  >
                    Open meeting
                  </button>
                </details>
              ))}
            </>
          )}
        </form>
      </div>
    </>
  );
}
