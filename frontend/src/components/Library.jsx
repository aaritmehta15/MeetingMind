import { useState } from 'react';
import {
  ArrowRight,
  FileText,
  Plus,
  Search,
  Sparkles,
  ListChecks,
  Files,
} from 'lucide-react';
import { day } from '../sample';
import { Reply } from './Meeting';

export default function Library({
  meetings,
  demo,
  tasks,
  compare,
  viewTasks,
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
  const pending = tasks.filter((t) => !t.done);
  const isSample = (m) => demo && (m.id === 'sample' || m.query);
  const groups = [
    ['Your meetings', visible.filter((m) => !isSample(m))],
    ['Sample meetings', visible.filter(isSample)],
  ];
  return (
    <>
      <div className="heading">
        <h1>Meetings</h1>
        <p>
          {demo
            ? 'Open a meeting to see its decisions, owners and next steps.'
            : 'Find a decision, check a commitment or plan your next conversation.'}
        </p>
      </div>
      <div className="columns library">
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
          {groups.map(
            ([name, rows]) =>
              rows.length > 0 && (
                <div key={name} className="stack compact">
                  <div className="row spread">
                    <h2>{name}</h2>
                    <span className="count">{rows.length}</span>
                  </div>
                  {name === 'Sample meetings' && (
                    <small>
                      Fictional conversations with prepared recaps. You can
                      explore the full transcript and ask your own questions.
                    </small>
                  )}
                  {rows.map((m) => {
                    const actions =
                      m.minutes?.items?.filter((x) => x.kind === 'action')
                        .length || 0;
                    return (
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
                            {day(m)} &middot;{' '}
                            {actions
                              ? actions +
                                ' next step' +
                                (actions === 1 ? '' : 's')
                              : m.minutes
                                ? 'Recap ready'
                                : 'Transcript'}
                          </small>
                        </span>
                        <ArrowRight />
                      </button>
                    );
                  })}
                </div>
              ),
          )}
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
        <aside className="stack">
          <section className="card stack">
            <div className="row spread">
              <h2>
                <ListChecks />
                Open tasks
              </h2>
              <span className="count">{pending.length}</span>
            </div>
            {pending.slice(0, 3).map((t) => (
              <button className="entry" key={t.id} onClick={viewTasks}>
                <span className="grow">
                  {t.description}
                  {t.deadline && <small>Due {t.deadline}</small>}
                </span>
                <ArrowRight />
              </button>
            ))}
            {!pending.length && (
              <p>
                When you add a next step from a recap, it appears here with its
                original meeting.
              </p>
            )}
            <button className="outline" onClick={viewTasks}>
              View tasks <ArrowRight />
            </button>
          </section>
          {demo ? (
            <section className="card stack">
              <h2>
                <Files />
                Compare meetings
              </h2>
              <p>
                Follow a decision from one conversation to the next. Find
                related passages and ask about both meetings.
              </p>
              <button className="outline" onClick={compare}>
                Compare meetings <ArrowRight />
              </button>
            </section>
          ) : (
            !!meetings.length && (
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
            )
          )}
        </aside>
      </div>
    </>
  );
}
