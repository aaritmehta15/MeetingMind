import { useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { retrieve, answerFromMatches } from '../retrieval';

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
  const own = meetings.filter((m) => m.id !== 'sample' && !m.query);
  const [left, setLeft] = useState(own.length >= 2 ? own[0].id : 'case-06');
  const [right, setRight] = useState(own.length >= 2 ? own[1].id : 'case-07');
  const [query, setQuery] = useState(
    compare
      ? own.length >= 2
        ? ''
        : 'active capacitive balancing'
      : meeting.query || (meeting.id === 'sample' ? 'beta invitations' : ''),
  );
  const [count, setCount] = useState(compare ? 1 : 3);
  const [matches, setMatches] = useState([]);
  const [answer, setAnswer] = useState(null);
  const [question, setQuestion] = useState(
    compare
      ? own.length >= 2
        ? ''
        : 'How did the balancing hardware progress between these reviews?'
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
      {!compare && <h2>Search the conversation</h2>}
      <p>
        Find a topic, then expand a passage to read what came before and after
        it.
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
                    setQuestion('');
                    setQuery('');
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
      </form>
      {matches.map(({ meeting: m, results, embedding }) => (
        <div className="stack compact" key={m.id}>
          <h3>{m.title}</h3>

          {results.map((result, i) => (
            <div className="match stack compact" key={i}>
              <div className="row spread">
                <strong>Passage {i + 1}</strong>
                {result.line && (
                  <button className="link" onClick={() => go(m, result.line)}>
                    View line {result.line}
                  </button>
                )}
              </div>
              <p>{result.child_text}</p>
              <details>
                <summary>Read surrounding conversation</summary>
                {result.parent_window.split('\n').map((text, j) => (
                  <p className={j === result.offset ? 'hit' : ''} key={j}>
                    {result.lines[j] && <b>{result.lines[j]} · </b>}
                    {text}
                  </p>
                ))}
              </details>
              <details>
                <summary>Search details</summary>
                <small>
                  Parent-child retrieval with FAISS &middot; {embedding}{' '}
                  &middot; similarity {result.score.toFixed(3)}. The score ranks
                  passages and does not measure accuracy.
                </small>
              </details>
            </div>
          ))}
        </div>
      ))}
      {!!matches.length && demo && (
        <div className="stack compact">
          <h3>Ask about these matches</h3>
          <p>
            Up to 3,000 characters of matching passages go to Groq. Check the
            cited lines for missing context.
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
            Ask about passages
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
      <h2>Summarize an excerpt</h2>
      <p>
        Review the quotes behind your recap or choose where to start a shorter
        summary.
      </p>
      {meeting.minutes?.items.map((x, i) => (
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
        Only these lines go to Groq. The new recap opens as a separate meeting.
      </small>
      <button
        className="primary"
        disabled={!!busy || !excerpt.join('').trim()}
        onClick={() =>
          run('Summarizing excerpt', () =>
            analyze(excerpt.join('\n'), meeting.title + ' (excerpt)'),
          )
        }
      >
        Summarize excerpt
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
      <h2>Check a detail</h2>
      <p>
        Check a quote, calculate a figure or see who contributed to the
        conversation.
      </p>
      <label>
        What do you want to check?
        <select
          disabled={!!busy}
          value={name}
          onChange={(e) => {
            select(e.target.value);
            type(
              e.target.value === 'calculator'
                ? meeting.id === 'case-01'
                  ? '(142480 - 120000) / 120000 * 100'
                  : ''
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
        Show result
      </button>
      {result && <pre>{result}</pre>}
      <small>
        Review the original wording before relying on a match. Tone is an
        estimate.
      </small>
    </div>
  );
}
