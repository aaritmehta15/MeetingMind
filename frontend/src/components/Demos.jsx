import { useState } from 'react';
import {
  ArrowRight,
  Network,
  ListChecks,
  CalendarPlus,
  ChartColumn,
  Bot,
  Files,
  Search,
  Sparkles,
} from 'lucide-react';
import { scenarios } from '../scenarios';
import { sample, day } from '../sample';
import { retrieve, answerFromMatches } from '../retrieval';

const paths = [
  [
    'rag',
    Network,
    'Parent-child RAG',
    'Find one speaker turn and expand the surrounding conversation.',
  ],
  [
    'extract',
    ListChecks,
    'Extraction studio',
    'Compare a prepared recap with a fresh extraction from selected lines.',
  ],
  [
    'agent',
    Bot,
    'AI agent',
    'Test individual tools or let the agent choose one and inspect the result.',
  ],
  [
    'analysis',
    ChartColumn,
    'Meeting analytics',
    'Measure participation, recurring phrases, dates and tone.',
  ],
  [
    'recap',
    CalendarPlus,
    'Tasks, Gmail & Calendar',
    'Track owners, edit an email and schedule time for a task.',
  ],
  [
    'compare',
    Files,
    'Compare meetings',
    'Trace battery design decisions across two project reviews.',
  ],
];

export default function Demos(props) {
  const { busy, open, choice, choose } = props;
  const [compare, setCompare] = useState(false);
  const meeting =
    [...scenarios, sample].find((m) => m.id === choice) || scenarios[0];
  return (
    <>
      <div className="heading">
        <div className="eyebrow">Interactive demos</div>
        <h1>Explore a meeting</h1>
        <p>
          Pick a transcript, then choose what to test. Start with parent-child
          search to see how a result is found.
        </p>
      </div>
      {compare ? (
        <div className="card stack">
          <div className="row spread">
            <h2>Compare meetings</h2>
            <button
              className="outline"
              disabled={!!busy}
              onClick={() => setCompare(false)}
            >
              All demos
            </button>
          </div>
          <Explorer {...props} compare />
        </div>
      ) : (
        <div className="demo-grid">
          <section className="card stack compact">
            <h2>1. Choose a meeting</h2>
            <select
              className="mobile picker"
              aria-label="Choose a sample meeting"
              value={meeting.id}
              onChange={(e) => choose(e.target.value)}
            >
              {[...scenarios, sample].map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
            {[...scenarios, sample].map((m) => (
              <button
                className="entry"
                key={m.id}
                aria-pressed={meeting.id === m.id}
                onClick={() => choose(m.id)}
              >
                <span className="grow">
                  {m.title}
                  <small>
                    {day(m)} · {m.text.split('\n').length} lines
                  </small>
                </span>
                {meeting.id === m.id && <ArrowRight />}
              </button>
            ))}
          </section>
          <section className="stack">
            <div className="card stack">
              <div className="row spread">
                <h2>2. Test a feature</h2>
                <button
                  className="link"
                  onClick={() => open(meeting.id, null, 'transcript')}
                >
                  Read transcript <ArrowRight />
                </button>
              </div>
              <p>
                <strong>{meeting.title}</strong> ·{' '}
                {meeting.minutes.items[0].text}
              </p>
              <div className="demo-paths">
                {paths.map(([tab, Icon, title, copy]) => (
                  <button
                    key={tab}
                    className="path"
                    aria-label={title}
                    onClick={() =>
                      tab === 'compare'
                        ? setCompare(true)
                        : open(meeting.id, null, tab)
                    }
                  >
                    <Icon />
                    <strong>{title}</strong>
                    <small>{copy}</small>
                  </button>
                ))}
              </div>
              <small>
                All meetings are fictional. Prepared recaps, search, tools and
                analytics work without AI credits. Live AI sends selected
                content to Groq and uses a shared daily allowance.
              </small>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export function Explorer({
  meeting,
  meetings,
  demo,
  compare = false,
  api,
  busy,
  run,
  open,
  jump,
}) {
  const [left, setLeft] = useState('case-06');
  const [right, setRight] = useState('case-07');
  const [query, setQuery] = useState(
    compare
      ? 'active capacitive balancing'
      : meeting.query || (meeting.id === 'sample' ? 'beta invitations' : ''),
  );
  const [count, setCount] = useState(compare ? 1 : 3);
  const [matches, setMatches] = useState([]);
  const [answer, setAnswer] = useState(null);
  const [question, setQuestion] = useState(
    compare
      ? 'How did the balancing hardware progress between these reviews?'
      : '',
  );
  const clear = () => {
    setMatches([]);
    setAnswer(null);
  };
  function search(e) {
    e.preventDefault();
    clear();
    run('Finding matching turns', async () => {
      const docs = compare
        ? [left, right].map((id) => meetings.find((m) => m.id === id))
        : [meeting];
      setMatches(
        await Promise.all(
          docs.map((m) => retrieve(api, demo, m, query.trim(), count)),
        ),
      );
    });
  }
  const go = (m, line) => (compare ? open(m.id, line) : jump(line));
  return (
    <div className="stack">
      {!compare && <h2>Parent-child RAG</h2>}
      <p>
        Search ranks individual turns (children). Expand a match to read up to
        two turns on each side (the parent). A higher score means a closer
        match, never proof of a claim.
      </p>
      <form className="stack compact" onSubmit={search}>
        {compare && (
          <div className="row">
            {[
              [left, setLeft, right],
              [right, setRight, left],
            ].map(([value, change, other], i) => (
              <label className="grow" key={i}>
                Meeting {i + 1}
                <select
                  value={value}
                  disabled={!!busy}
                  onChange={(e) => {
                    change(e.target.value);
                    clear();
                  }}
                >
                  {meetings.map((m) => (
                    <option key={m.id} value={m.id} disabled={other === m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <div className="row">
          <label className="grow">
            Search terms
            <input
              required
              maxLength={300}
              value={query}
              disabled={!!busy}
              onChange={(e) => {
                setQuery(e.target.value);
                clear();
              }}
            />
          </label>
          <label>
            Matches
            <select
              value={count}
              disabled={!!busy}
              onChange={(e) => {
                setCount(Number(e.target.value));
                clear();
              }}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <button className="primary" disabled={!!busy || !query.trim()}>
          <Search />
          Find matches
        </button>
        <small>Runs on the server without a model call to Groq.</small>
      </form>
      {matches.map(({ meeting: m, results, embedding }) => (
        <div className="stack compact" key={m.id}>
          <h3>{m.title}</h3>
          <small>FAISS · {embedding} · cosine similarity</small>
          {results.map((result, i) => (
            <div className="match stack compact" key={i}>
              <div className="row spread">
                <strong>
                  Child match {i + 1} · {result.score.toFixed(3)}
                </strong>
                {result.line && (
                  <button className="link" onClick={() => go(m, result.line)}>
                    View line {result.line}
                  </button>
                )}
              </div>
              <p>{result.child_text}</p>
              <details>
                <summary>Parent context · {result.lines.length} turns</summary>
                {result.parent_window.split('\n').map((text, j) => (
                  <p className={j === result.offset ? 'hit' : ''} key={j}>
                    {result.lines[j] && <b>{result.lines[j]} · </b>}
                    {text}
                  </p>
                ))}
              </details>
            </div>
          ))}
        </div>
      ))}
      {!!matches.length && demo && (
        <div className="stack compact">
          <h3>Ask about these matches</h3>
          <p>
            Live AI uses up to 3,000 characters from the closest turns and their
            context. Check the cited lines for omissions.
          </p>
          <input
            aria-label="Question about matches"
            maxLength={300}
            value={question}
            disabled={!!busy}
            placeholder="What did the team agree to?"
            onChange={(e) => {
              setQuestion(e.target.value);
              setAnswer(null);
            }}
          />
          <button
            className="outline"
            disabled={!!busy || !question.trim()}
            onClick={() =>
              run('Checking retrieved evidence', async () =>
                setAnswer(
                  await answerFromMatches(api, matches, question.trim()),
                ),
              )
            }
          >
            <Sparkles />
            Ask live AI about matches
          </button>
          {answer &&
            (!answer.items.length ? (
              <p>No supported answer found in those passages.</p>
            ) : (
              answer.items.map((a, i) => (
                <div key={i}>
                  {a.text}
                  <br />
                  <button
                    className="link"
                    onClick={() => go(a.meeting, a.line)}
                  >
                    {a.meeting.title} · Line {a.line}
                  </button>
                </div>
              ))
            ))}
        </div>
      )}
    </div>
  );
}

export function Extraction({ meeting, analyze, run, busy, jump }) {
  const lines = meeting.text.split(/\r\n?|\n/);
  const [start, select] = useState(
    Math.max(
      1,
      lines.findIndex((l, i) => i >= lines.length - 7 && l.trim()) + 1,
    ),
  );
  const excerpt = [];
  for (const line of lines.slice(start - 1, start + 99)) {
    if ([...excerpt, line].join('\n').length > 3000) break;
    excerpt.push(line);
  }
  return (
    <div className="stack">
      <h2>Extraction studio</h2>
      <p>
        Check a finding against its source. Then extract fresh notes from the
        passage below. Compare owners, deadlines and any missing details.
      </p>
      {meeting.minutes.items.map((x, i) => (
        <details key={i}>
          <summary>{x.text}</summary>
          <p>{x.quote}</p>
          <button className="link" onClick={() => jump(x.line)}>
            View line {x.line}
          </button>
        </details>
      ))}
      <label>
        Start at line
        <select value={start} onChange={(e) => select(Number(e.target.value))}>
          {lines.map(
            (l, i) =>
              l.trim() && (
                <option key={i} value={i + 1}>
                  {i + 1} · {l.slice(0, 42)}
                </option>
              ),
          )}
        </select>
      </label>
      <label>
        Lines {start}–{start + excerpt.length - 1}
        <textarea rows={8} readOnly value={excerpt.join('\n')} />
      </label>
      <small>
        Only these lines go to Groq. This uses one shared trial and opens a
        separate recap with its own line numbers.
      </small>
      <button
        className="primary"
        disabled={!!busy || !excerpt.join('').trim()}
        onClick={() =>
          run('Extracting selected lines', () => analyze(excerpt.join('\n')))
        }
      >
        Run live extraction
      </button>
    </div>
  );
}

export function ToolBench({ meeting, api, run, busy, tools }) {
  const [name, select] = useState('citation_checker');
  const [value, type] = useState(
    meeting.minutes?.items[0]?.quote?.slice(0, 130) || '',
  );
  const [result, show] = useState('');
  return (
    <div className="stack">
      <h2>Test an agent tool</h2>
      <p>
        Run a tool directly without using AI credits. For a live test, use Ask
        this meeting with analysis tools enabled. The agent can select one tool
        and then respond.
      </p>
      <label>
        Tool
        <select
          disabled={!!busy}
          value={name}
          onChange={(e) => {
            select(e.target.value);
            type(
              e.target.value === 'calculator'
                ? '(142480 - 120000) / 120000 * 100'
                : '',
            );
            show('');
          }}
        >
          {Object.entries(tools)
            .filter(([id]) => id !== 'rag_search')
            .map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
        </select>
      </label>
      {['calculator', 'citation_checker'].includes(name) && (
        <label>
          {name === 'calculator' ? 'Expression' : 'Quote to check'}
          <input
            maxLength={300}
            disabled={!!busy}
            value={value}
            onChange={(e) => {
              type(e.target.value);
              show('');
            }}
          />
        </label>
      )}
      <button
        className="outline"
        disabled={!!busy}
        onClick={() =>
          run('Running tool', async () =>
            show(
              (
                await api('guest/tool', {
                  transcript: meeting.text,
                  tool: name,
                  value,
                })
              ).result,
            ),
          )
        }
      >
        Run tool
      </button>
      {result && <pre>{result}</pre>}
      <small>
        Use Parent-child RAG to try the search tool. Quote similarity and tone
        are estimates.
      </small>
    </div>
  );
}
