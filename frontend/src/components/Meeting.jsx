import { Steps } from './Journey';
import { CalendarDraft } from './Tasks';
import { Explorer, Extraction, ToolBench } from './Demos';
import { retrieve, answerFromMatches } from '../retrieval';
import { useEffect, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clipboard,
  Download,
  FileText,
  Mail,
  Plus,
  Search,
  Send,
  MessageCircle,
  NotebookPen,
  Trash2,
} from 'lucide-react';
import { day, describe, examples } from '../sample';

const groups = {
  summary: 'Highlights',
  decision: 'Decisions',
  action: 'Next steps',
  risk: 'Risks',
  question: 'Open questions',
};
const tools = {
  rag_search: 'Find passages',
  speaker_stats: 'Speaker participation',
  sentiment_analyzer: 'Tone estimates',
  timeline_extractor: 'Dates',
  keyword_frequency: 'Key terms',
  calculator: 'Calculate',
  citation_checker: 'Check quotes',
};
const titles = {
  recap: 'Recap',
  transcript: 'Transcript',
  rag: 'Search',
  analysis: 'Insights',
};
const download = (value) =>
  'data:text/plain;charset=utf-8,' + encodeURIComponent(value);
const due = (item) =>
  item.due && !item.text.includes(item.due) ? ' · ' + item.due : '';

export function Reply({ text }) {
  const html = DOMPurify.sanitize(marked.parse(text || ''), {
    ALLOWED_TAGS: [
      'p',
      'em',
      'strong',
      'ul',
      'ol',
      'li',
      'br',
      'code',
      'blockquote',
      'h3',
      'h4',
      'table',
      'thead',
      'tbody',
      'tr',
      'td',
      'th',
    ],
    ALLOWED_ATTR: [],
  });
  return <div className="reply" dangerouslySetInnerHTML={{ __html: html }} />;
}

function Ask({ meeting, demo, run, busy, api, provider, jump }) {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (result)
      document
        .getElementById('meeting-answer')
        ?.scrollIntoView({ block: 'nearest' });
  }, [result]);
  const [advanced, setAdvanced] = useState(false);
  const [enabled, setEnabled] = useState(Object.keys(tools));
  function ask(value) {
    if (Array.isArray(value)) {
      const [q, text, line] = value;
      setResult({ q, items: [{ line, text }] });
    } else {
      const q = value.trim();
      if (!q) return;
      setResult(null);
      run('Checking your question', async () => {
        const data = demo
          ? advanced
            ? await api('guest/agent', {
                transcript: meeting.text,
                question: q,
                enabled_tools: enabled,
              })
            : meeting.text.length > 3000
              ? await answerFromMatches(
                  api,
                  [await retrieve(api, true, meeting, q, 3)],
                  q,
                )
              : await api('guest/minutes', {
                  transcript: meeting.text,
                  question: q,
                })
          : await api(
              advanced ? 'ask' : 'meetings/' + meeting.id + '/minutes',
              {
                question: q,
                provider,
                ...(advanced
                  ? { meeting_id: meeting.id, enabled_tools: enabled }
                  : {}),
              },
            );
        setResult({ ...data, q });
        setQuestion('');
      });
    }
  }
  return (
    <aside id="questions" tabIndex={-1} className="card stack ask">
      <h2>
        <MessageCircle />
        Ask this meeting
      </h2>
      <p>
        {demo && !advanced && meeting.id === 'sample'
          ? 'Choose a question with a prepared answer or ask your own.'
          : advanced
            ? 'Ask about participation, dates or numbers. Expand the answer to see how it was calculated.'
            : 'Ask about a decision, a deadline or who agreed to do what. Follow the links to check the original wording.'}
      </p>
      {result && (
        <section
          id="meeting-answer"
          className="answer stack compact"
          aria-live="polite"
        >
          <strong>{result.q}</strong>
          {result.answer && <Reply text={result.answer} />}
          {result.items?.length === 0 && (
            <p>I couldn’t find supporting evidence in this meeting.</p>
          )}
          {result.items?.map((item, i) => (
            <div key={i}>
              <p>{item.text}</p>
              <button className="link" onClick={() => jump(item.line)}>
                View line {item.line}
                <ArrowUpRight />
              </button>
            </div>
          ))}
          {result.steps?.map((step, i) => (
            <details key={i}>
              <summary>{tools[step.tool_name] || 'Tool request'}</summary>
              {Object.entries(step.tool_args || {}).map(([name, value]) => (
                <p key={name}>
                  {name} &middot; {String(value)}
                </p>
              ))}
              <pre>{step.tool_result}</pre>
            </details>
          ))}
        </section>
      )}
      {demo && !advanced && meeting.id === 'sample' && (
        <div className="stack compact">
          {examples.map((example) => (
            <button
              key={example[0]}
              className="example"
              aria-pressed={result?.q === example[0]}
              onClick={() => ask(example)}
            >
              {example[0]}
              <ArrowUpRight />
            </button>
          ))}
        </div>
      )}
      <form
        className="stack compact"
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
      >
        <textarea
          rows={3}
          aria-label="Ask this meeting"
          maxLength={demo ? 300 : 800}
          disabled={!!busy}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            meeting.query
              ? 'What did we decide about ' + meeting.query + '?'
              : 'What did we decide?'
          }
        />

        <label className="check">
          <input
            type="checkbox"
            checked={advanced}
            onChange={(e) => setAdvanced(e.target.checked)}
          />
          Analyze participation, dates or numbers
        </label>
        {advanced && (
          <>
            <button
              type="button"
              className="example"
              onClick={() =>
                setQuestion(
                  'Who spoke the most and how many words did they contribute?',
                )
              }
            >
              Who spoke the most?
            </button>
            <details>
              <summary>Choose what the assistant can use</summary>
              {Object.entries(tools).map(([key, label]) => (
                <label className="check" key={key}>
                  <input
                    type="checkbox"
                    checked={enabled.includes(key)}
                    onChange={(e) =>
                      setEnabled(
                        e.target.checked
                          ? [...enabled, key]
                          : enabled.filter((k) => k !== key),
                      )
                    }
                  />
                  {label}
                </label>
              ))}
            </details>
          </>
        )}
        <button
          className="primary"
          disabled={
            !!busy ||
            (!demo && !provider) ||
            !question.trim() ||
            (advanced && !enabled.length)
          }
        >
          <Send />
          Ask
        </button>
        <small>
          {demo
            ? 'Groq receives your question and relevant meeting details.'
            : 'Uses ' + provider + '.'}{' '}
          Check the source before sharing.
        </small>
      </form>
    </aside>
  );
}

function Insights({ demo, meeting, api, run, busy, provider, jump }) {
  const [stats, setStats] = useState(null);
  const [brief, setBrief] = useState(null);
  const load = (endpoint, update) =>
    run('Reviewing meeting', async () =>
      update(
        demo
          ? await api('guest/analyze', { transcript: meeting.text })
          : await api(endpoint, { meeting_id: meeting.id, provider }),
      ),
    );
  const lines = meeting.text.split(/\r\n?|\n/);
  return (
    <div className="stack">
      <h2>Conversation patterns</h2>
      <p>
        See word counts, dates and recurring phrases. Speaker breakdowns require
        names in the transcript.
      </p>
      <button
        className="outline"
        disabled={!!busy}
        onClick={() => load('analyze', setStats)}
      >
        Analyze participation
      </button>
      {stats && (
        <>
          <h3>
            {stats.stats.total_words} words · {stats.stats.num_speakers} labeled
            speaker{stats.stats.num_speakers === 1 ? '' : 's'}
          </h3>
          {stats.speakers.map((s) => (
            <div key={s.speaker}>
              <strong>{s.speaker}</strong> · {s.words} words · {s.questions}{' '}
              questions · {s.share_pct}% of labeled words
              <progress value={s.share_pct} max="100" />
            </div>
          ))}
          <div className="row">
            {stats.keywords.slice(0, 8).map((k) => (
              <span className="pill" key={k.word}>
                {k.word} · {k.count}
              </span>
            ))}
          </div>
          <p>
            {stats.bigrams
              .slice(0, 5)
              .map((b) => b.phrase + ' (' + b.count + ')')
              .join(' · ')}
          </p>
          {stats.timeline.map((t, i) => (
            <details key={i}>
              <summary>{t.mention}</summary>
              <p>{t.context}</p>
            </details>
          ))}
          {!!stats.sentiment.length && (
            <details>
              <summary>Estimated tone</summary>
              <p>
                Based on wording alone. This cannot establish a person’s
                emotions.
              </p>
              {stats.sentiment.map((s) => (
                <p key={s.speaker}>
                  {s.speaker} · {s.tone}
                </p>
              ))}
            </details>
          )}
        </>
      )}
      {!demo && (
        <>
          <h2>Second opinion</h2>
          <p>
            Request a separate summary and inspect suggested actions and
            decisions against their quotes. This won’t replace your recap.
          </p>
          <button
            className="outline"
            disabled={!!busy || !provider}
            onClick={() => load('extract', setBrief)}
          >
            Generate a second summary
          </button>
          {brief && (
            <>
              <p>{brief.summary}</p>
              {[...brief.decisions, ...brief.action_items].map((x, i) => {
                const index = lines.findIndex(
                  (l) => x.evidence_quote && l.includes(x.evidence_quote),
                );
                return (
                  <div key={i}>
                    <strong>{x.description}</strong>
                    <p>{[x.owner, x.deadline].filter(Boolean).join(' · ')}</p>
                    {index >= 0 && x.accepted ? (
                      <button className="link" onClick={() => jump(index + 1)}>
                        Check line {index + 1}
                      </button>
                    ) : (
                      <small>Quote could not be matched to one line.</small>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function Meeting(props) {
  const {
    meeting,
    demo,
    source,
    tasks,
    run,
    busy,
    back,
    generate,
    rename,
    remove,
    dirty,
    follow,
    changeTask,
    provider,
    api,
  } = props;
  const [tab, setTab] = useState(source ? 'transcript' : props.initialTab);
  const [line, focus] = useState(source);
  const [filter, search] = useState('');
  const [results, setResults] = useState(null);
  const {
    draft = null,
    subject = meeting.title,
    audience = 'team',
  } = props.edits || {};
  const edit = (patch) => props.persist({ ...props.edits, ...patch });
  function switchTab(next) {
    setTab(next);
    window.scrollTo(0, 0);
  }
  const [manual, setManual] = useState(null);
  function selectTask(event) {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const point = selection.getRangeAt(0);
    const row = point.startContainer.parentElement?.closest('[data-line]');
    if (
      !row ||
      !event.currentTarget.contains(row) ||
      !row.contains(point.endContainer)
    )
      return;
    const text = selection.toString().trim();
    if (text)
      setManual({ line: Number(row.dataset.line), text: text.slice(0, 500) });
  }
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (source)
      document
        .getElementById('line-' + source)
        ?.scrollIntoView({ block: 'center' });
  }, [source]);
  const suggestions = meeting.minutes?.items || [];
  const extraTasks = tasks.filter(
    (task) =>
      task.meeting_id === meeting.id &&
      !suggestions.some(
        (item) =>
          item.kind === 'action' &&
          task.source_line === item.line &&
          task.original === describe(item),
      ),
  );
  const items = [
    ...suggestions,
    ...extraTasks.map((task) => ({
      kind: 'action',
      line: task.source_line,
      text: task.original,
      task,
    })),
  ];
  const lines = meeting.text.split(/\r\n?|\n/);
  const linked = (item) =>
    item.task ||
    (item.kind === 'action' &&
      tasks.find(
        (t) =>
          t.meeting_id === meeting.id &&
          t.source_line === item.line &&
          t.original === describe(item),
      ));
  function jump(number) {
    search('');
    setResults(null);
    setTab('transcript');
    focus(number);
    requestAnimationFrame(() =>
      document
        .getElementById('line-' + number)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }
  function currentText(item) {
    const task = linked(item);
    if (!task) return describe(item) + due(item);
    return (
      (task.done ? '[Done] ' : '') +
      task.description +
      due({ text: task.description, due: task.deadline })
    );
  }
  const recap = Object.entries(groups)
    .map(([kind, label]) => {
      const rows = items.filter(
        (x) =>
          x.kind === kind &&
          (audience === 'team' ||
            (audience === 'tasks'
              ? kind === 'action'
              : ['summary', 'decision', 'question'].includes(kind))),
      );
      return rows.length
        ? label + '\n' + rows.map((x) => '- ' + currentText(x)).join('\n')
        : '';
    })
    .filter(Boolean)
    .join('\n\n');
  const email =
    draft ??
    (!items.length
      ? 'Hi team,\n\nThank you for joining ' + meeting.title + '.\n\n'
      : 'Hi team,\n\nHere are the notes from ' +
        meeting.title +
        '.\n\n' +
        recap +
        '\n\nPlease flag any corrections or missing commitments.');
  const next = items
    .filter(
      (x) =>
        ['risk', 'question', 'action'].includes(x.kind) && !linked(x)?.done,
    )
    .map(currentText);
  const grouped = Object.entries(groups).filter(([key]) =>
    items.some((x) => x.kind === key),
  );
  return (
    <>
      <div className="reviewTop row spread">
        <button className="link" disabled={!!busy} onClick={back}>
          <ArrowLeft />
          All meetings
        </button>
        <Steps
          step={tab === 'follow' ? 2 : 1}
          onReview={() => switchTab('recap')}
          onFollow={() => switchTab('follow')}
        />
      </div>
      <div className="heading meetingTitle">
        <h1>{meeting.title}</h1>
        <div className="row spread">
          <p>
            {demo && (meeting.query || meeting.id === 'sample') && (
              <span
                className="sampleTag"
                title="Fictional meeting with a prepared recap"
              >
                Sample
              </span>
            )}
            {day(meeting)} · {lines.length} lines ·{' '}
            {items.filter((x) => x.kind === 'action').length} next step
            {items.filter((x) => x.kind === 'action').length === 1 ? '' : 's'}
          </p>
          {tab !== 'follow' && (
            <button
              className="mobileAsk outline"
              onClick={() => document.getElementById('questions')?.focus()}
            >
              <MessageCircle />
              Ask a question
            </button>
          )}
          {!demo && (
            <div className="row">
              <button
                className="outline"
                disabled={!!busy || dirty}
                title={
                  dirty
                    ? 'Finish your existing draft first'
                    : 'Create a new agenda'
                }
                onClick={() =>
                  follow({
                    title: ('Follow-up · ' + meeting.title).slice(0, 255),
                    outline: ['Review ' + meeting.title, ...next].join('\n'),
                  })
                }
              >
                <Plus />
                Plan follow-up
              </button>
              <button
                className="quiet"
                disabled={!!busy}
                onClick={() => {
                  const name = window
                    .prompt('Meeting title', meeting.title)
                    ?.trim();
                  if (name) run('Renaming', () => rename(name));
                }}
              >
                Rename
              </button>
              <button
                className="icon"
                disabled={!!busy}
                title="Delete meeting"
                onClick={() => {
                  if (
                    window.confirm(
                      'Delete this transcript and recap? Approved tasks will remain.',
                    )
                  )
                    run('Deleting meeting', remove);
                }}
              >
                <Trash2 />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="columns reviewLayout">
        <article className="card meetingBody">
          {tab !== 'follow' && (
            <nav className="tabs row">
              {Object.entries(titles)

                .map(([key, title]) => (
                  <button
                    key={key}
                    aria-current={tab === key ? 'page' : undefined}
                    onClick={() => setTab(key)}
                  >
                    {title}
                  </button>
                ))}
            </nav>
          )}
          <div hidden={tab !== 'rag'}>
            <Explorer {...props} jump={jump} />
          </div>
          {tab === 'recap' && (
            <div className="stack">
              {grouped.map(([kind, label]) => (
                <section className={'group ' + kind} key={kind}>
                  <h3>{label}</h3>
                  {items
                    .filter((item) => item.kind === kind)
                    .map((item, i) => {
                      const saved = linked(item);
                      return (
                        <div key={i} className="finding row spread">
                          <div className="grow">
                            <div>
                              {saved ? (
                                currentText(item)
                              ) : (
                                <>
                                  {describe(item)}
                                  {due(item) && (
                                    <b className="due">{due(item)}</b>
                                  )}
                                </>
                              )}
                            </div>
                            <button
                              className="link"
                              onClick={() => jump(item.line)}
                            >
                              <FileText />
                              Line {item.line}
                            </button>
                          </div>
                          {kind === 'action' && (
                            <div className="row">
                              <button
                                className="outline"
                                disabled={!!busy || !!saved}
                                onClick={() =>
                                  run('Adding task', () =>
                                    changeTask({
                                      description: describe(item),
                                      deadline: item.due || null,
                                      meeting_id: meeting.id,
                                      source_line: item.line,
                                      done: 0,
                                    }),
                                  )
                                }
                              >
                                {saved ? <Check /> : <Plus />}
                                {saved
                                  ? saved.done
                                    ? 'Completed'
                                    : 'In tasks'
                                  : 'Add task'}
                              </button>
                              <CalendarDraft
                                task={
                                  saved || {
                                    description: describe(item),
                                    deadline: item.due,
                                  }
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                </section>
              ))}
              {!items.length && (
                <p>
                  {meeting.minutes
                    ? 'No findings passed review. Check the transcript or try again.'
                    : 'Create a recap for decisions and next steps, or select text in the transcript to add a task.'}
                </p>
              )}
              {(!demo || (!meeting.query && meeting.id !== 'sample')) && (
                <div className="row">
                  <button
                    className={items.length ? 'outline' : 'primary'}
                    disabled={!!busy || !provider}
                    onClick={() => {
                      if (
                        !meeting.minutes ||
                        window.confirm(
                          'Replace this recap and reset the email draft? Saved tasks will remain.',
                        )
                      )
                        run('Checking transcript', async () => {
                          await generate(meeting.id);
                          edit({ draft: null, audience: 'team' });
                        });
                    }}
                  >
                    <NotebookPen />
                    {meeting.minutes ? 'Regenerate' : 'Create recap'}
                  </button>
                  <small>
                    Uses {demo ? 'Groq' : provider}. Review quotes before
                    sharing.
                  </small>
                </div>
              )}
              <button
                className={items.length ? 'primary' : 'outline'}
                onClick={() => switchTab('follow')}
              >
                <Mail />
                Draft follow-up email
              </button>
              {demo && (
                <details className="extra">
                  <summary>Summarize part of this meeting</summary>
                  <Extraction {...props} jump={jump} />
                </details>
              )}
            </div>
          )}
          {tab === 'transcript' && (
            <div className="stack">
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!demo && filter.trim())
                    run('Finding passages', async () =>
                      setResults(
                        (
                          await api('search', {
                            meeting_id: meeting.id,
                            query: filter,
                          })
                        ).results,
                      ),
                    );
                }}
              >
                <input
                  className="grow"
                  aria-label="Find transcript text"
                  placeholder="Find exact words…"
                  value={filter}
                  disabled={!!busy}
                  onChange={(e) => {
                    search(e.target.value);
                    setResults(null);
                    focus(null);
                  }}
                />
                {!demo && (
                  <button
                    className="outline"
                    disabled={!!busy || !filter.trim()}
                  >
                    <Search />
                    Related passages
                  </button>
                )}
              </form>
              {results ? (
                <>
                  {results.map((r, i) => (
                    <blockquote key={i}>{r.parent_window}</blockquote>
                  ))}
                  <button
                    className="link"
                    onClick={() => {
                      setResults(null);
                      search('');
                    }}
                  >
                    Show all lines
                  </button>
                </>
              ) : (
                <>
                  <small>
                    Select a phrase within one line to create a linked task.
                  </small>
                  {manual && (
                    <form
                      className="stack compact capture"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const description = manual.text.trim();
                        if (!description) return;
                        run('Adding task', async () => {
                          await changeTask({
                            description,
                            meeting_id: meeting.id,
                            source_line: manual.line,
                            done: 0,
                          });
                          setManual(null);
                        });
                      }}
                    >
                      <label>
                        Task from line {manual.line}
                        <input
                          maxLength={500}
                          required
                          value={manual.text}
                          onChange={(e) =>
                            setManual({ ...manual, text: e.target.value })
                          }
                        />
                      </label>
                      <div className="row">
                        <button className="primary" disabled={!!busy}>
                          Add task
                        </button>
                        <button
                          type="button"
                          className="outline"
                          onClick={() => setManual(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                  <div
                    className="lines"
                    onMouseUp={selectTask}
                    onTouchEnd={selectTask}
                    onKeyUp={selectTask}
                  >
                    {!meeting.text
                      .toLowerCase()
                      .includes(filter.toLowerCase()) && (
                      <p>No matching lines.</p>
                    )}
                    {lines.map(
                      (text, i) =>
                        text.toLowerCase().includes(filter.toLowerCase()) && (
                          <div
                            className={line === i + 1 ? 'highlight' : ''}
                            key={i}
                            data-line={i + 1}
                            id={'line-' + (i + 1)}
                          >
                            <b>{i + 1}</b>
                            {text}
                          </div>
                        ),
                    )}
                  </div>
                </>
              )}
              <div className="row">
                <a
                  className="outline"
                  download={meeting.title + '.txt'}
                  href={download(meeting.text)}
                >
                  <Download />
                  Transcript
                </a>
                {!demo && (
                  <button
                    className="outline"
                    disabled={dirty || !!busy}
                    onClick={() =>
                      follow({ title: meeting.title, text: meeting.text })
                    }
                  >
                    Edit as new copy
                  </button>
                )}
              </div>
            </div>
          )}
          {tab === 'follow' && (
            <div className="stack">
              <h2>
                <Mail />
                Review your email
              </h2>
              <p>Check the people, dates and commitments before sharing.</p>
              <label>
                Subject
                <input
                  value={subject}
                  onChange={(e) => edit({ subject: e.target.value })}
                  maxLength={255}
                />
              </label>
              {!!items.length && (
                <label>
                  Include
                  <select
                    value={audience}
                    onChange={(e) => {
                      if (
                        draft === null ||
                        window.confirm('Replace your edits with a new draft?')
                      ) {
                        edit({ audience: e.target.value, draft: null });
                        setCopied(false);
                      }
                    }}
                  >
                    <option value="team">Full recap</option>
                    {items.some((i) => i.kind === 'action') && (
                      <option value="tasks">Next steps only</option>
                    )}
                    {items.some((i) =>
                      ['summary', 'decision', 'question'].includes(i.kind),
                    ) && (
                      <option value="brief">Highlights and decisions</option>
                    )}
                  </select>
                </label>
              )}
              <textarea
                rows={11}
                aria-label="Follow-up email"
                value={email}
                onChange={(e) => {
                  edit({ draft: e.target.value });
                  setCopied(false);
                }}
              />
              <small>
                Edits stay in this tab until you refresh or exit. Review and
                send in Gmail.
              </small>
              <div className="row">
                <button
                  className="primary"
                  disabled={!!busy}
                  onClick={() =>
                    run('Copying email', async () => {
                      await navigator.clipboard.writeText(email);
                      setCopied(true);
                    })
                  }
                >
                  <Clipboard />
                  {copied ? 'Copied' : 'Copy email'}
                </button>
                <a
                  className="outline"
                  href={
                    'https://mail.google.com/mail/?view=cm&fs=1&su=' +
                    encodeURIComponent(subject) +
                    '&body=' +
                    encodeURIComponent(email)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Gmail
                  <ArrowUpRight />
                </a>
                <a
                  className="outline"
                  download={meeting.title + '.md'}
                  href={download(
                    '# ' +
                      meeting.title +
                      '\n\n' +
                      email +
                      '\n\n## Transcript\n' +
                      meeting.text,
                  )}
                >
                  <Download />
                  Notes & transcript
                </a>
              </div>
            </div>
          )}
          <div hidden={tab !== 'analysis'}>
            <Insights {...props} jump={jump} />
            {demo && (
              <details className="extra">
                <summary>Check a quote or calculation</summary>
                <ToolBench {...props} tools={tools} />
              </details>
            )}
          </div>
        </article>
        <div hidden={tab === 'follow'}>
          <Ask {...props} jump={jump} />
        </div>
        {tab === 'follow' && (
          <aside className="card stack checklist">
            <h2>Next steps</h2>
            <p>
              {items.some((item) => item.kind === 'action')
                ? 'Choose which commitments to track in Tasks. Adding a task does not send an email.'
                : 'You can select text in the transcript to add your own task.'}
            </p>
            {items
              .filter((item) => item.kind === 'action')
              .map((item, i) => {
                const saved = linked(item);
                return (
                  <div className="stack compact followItem" key={i}>
                    <span>{currentText(item)}</span>
                    <div className="row">
                      <button
                        className="outline"
                        disabled={!!busy || !!saved}
                        onClick={() =>
                          run('Adding task', () =>
                            changeTask({
                              description: describe(item),
                              deadline: item.due || null,
                              meeting_id: meeting.id,
                              source_line: item.line,
                              done: 0,
                            }),
                          )
                        }
                      >
                        {saved ? <Check /> : <Plus />}
                        {saved
                          ? saved.done
                            ? 'Completed'
                            : 'In tasks'
                          : 'Add task'}
                      </button>
                      <CalendarDraft
                        task={
                          saved || {
                            description: describe(item),
                            deadline: item.due,
                          }
                        }
                      />
                    </div>
                  </div>
                );
              })}
            <button
              className="primary"
              disabled={!!busy}
              onClick={() => props.finish(email, subject)}
            >
              <Check />
              Finish meeting
            </button>
            <button className="link" onClick={() => switchTab('recap')}>
              <ArrowLeft />
              Back to recap
            </button>
          </aside>
        )}
      </div>
    </>
  );
}
