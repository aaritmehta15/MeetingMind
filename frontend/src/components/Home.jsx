import {
  Mic,
  ArrowUpRight,
  FileUp,
  NotebookPen,
  ArrowRight,
  ChevronRight,
  AudioLines,
  ListChecks,
  Check,
  PencilLine,
} from 'lucide-react';
import { day, sample } from '../sample';

const choices = [
  ['record', Mic, 'Record meeting', 'Capture live audio'],
  ['upload', FileUp, 'Import file', 'Audio or transcript'],
  ['notes', NotebookPen, 'Write notes', 'Type or paste text'],
];
function Participants({ text }) {
  const speakers = [
    ...new Set(
      text
        .split('\n')
        .map((line) => line.match(/^([\p{L} .'-]{1,36}):\s/u)?.[1])
        .filter(
          (name) =>
            name &&
            !/^(Date|Duration|Participants|Agenda|Notes?|Topic|Time)$/i.test(
              name,
            ),
        ),
    ),
  ];
  if (!speakers.length) return null;
  return (
    <span
      className="people"
      aria-label={speakers.join(', ')}
      title={speakers.join(', ')}
    >
      {speakers.slice(0, 3).map((name) => (
        <span key={name} className="person">
          {name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase()}
        </span>
      ))}
      {speakers.length > 3 && (
        <span className="person">+{speakers.length - 3}</span>
      )}
    </span>
  );
}

export function MeetingRow({ meeting: m, open, busy }) {
  const actions =
    m.minutes?.items.filter((item) => item.kind === 'action').length || 0;
  return (
    <button className="meetingRow" disabled={!!busy} onClick={() => open(m.id)}>
      <AudioLines />
      <span className="rowName">
        <strong>{m.title}</strong>
        <small>{day(m)}</small>
      </span>
      <Participants text={m.text} />
      <span className="rowCount">
        <ListChecks />
        {actions
          ? actions + ' task' + (actions === 1 ? '' : 's')
          : m.minutes
            ? 'Recap'
            : 'Notes'}
      </span>
      <ChevronRight />
    </button>
  );
}

export default function Home({
  meetings,
  demo,
  create,
  open,
  locked,
  dirty,
  library,
  tasks,
  viewTasks,
  samples,
  auth,
  loading,
  signedIn,
}) {
  const now = new Date();

  const own = meetings.filter((m) => m.id !== sample.id && !m.query);
  const showSamples = !own.length;
  const visible = showSamples ? meetings : own;
  const pending = tasks.filter((t) => !t.done);
  return (
    <div className="home">
      <section className="welcome">
        <div className="row spread dashboardTitle">
          <div>
            <p>
              {now.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </p>
            <h1>{demo ? 'Guest workspace' : 'My workspace'}</h1>
          </div>
          <button
            className="outline"
            disabled={locked}
            onClick={() =>
              demo
                ? open(sample.id)
                : window.open('/#demo', '_blank', 'noopener,noreferrer')
            }
          >
            Try demo {demo ? <ArrowRight /> : <ArrowUpRight />}
          </button>
        </div>
        <div className="choicesRow">
          {dirty ? (
            <button
              className="launch resume"
              disabled={locked}
              onClick={() => create()}
            >
              <PencilLine />
              <span>
                <strong>Resume your meeting</strong>
                <small>Continue where you left off</small>
              </span>
              <ArrowRight />
            </button>
          ) : (
            choices.map(([key, Icon, name, copy]) => (
              <button
                key={key}
                className="launch"
                disabled={locked}
                onClick={() => create(key)}
              >
                <Icon />
                <span>
                  <strong>{name}</strong>
                  <small>{copy}</small>
                </span>
                <ArrowRight />
              </button>
            ))
          )}
        </div>
      </section>
      {pending.length > 0 && (
        <button className="carry" onClick={viewTasks}>
          <ListChecks />
          <strong>
            {pending.length} open {pending.length === 1 ? 'task' : 'tasks'}
          </strong>
          <span>{pending[0].description}</span>
          <ChevronRight />
        </button>
      )}
      {!loading && (
        <section className="recent">
          <div className="row spread">
            <div>
              <h2>
                {!demo && showSamples
                  ? 'Your meetings'
                  : showSamples
                    ? 'Sample meetings'
                    : 'Recent meetings'}
              </h2>
              {showSamples && demo && (
                <p>
                  Open a sample to explore the recap, ask questions and plan
                  next steps.
                </p>
              )}
            </div>
            <button
              className="quiet"
              onClick={!demo && showSamples ? samples : library}
            >
              {showSamples && !demo ? 'Samples' : 'View all'} <ArrowRight />
            </button>
          </div>
          {visible.length ? (
            <div className="meetingList">
              {visible.slice(0, 5).map((m) => (
                <MeetingRow key={m.id} meeting={m} open={open} />
              ))}
            </div>
          ) : (
            <div className="card stack">
              <strong>No saved meetings yet</strong>
              <p>
                Start with an agenda, or bring notes from a past conversation.
              </p>
              <button className="outline" onClick={() => create('notes')}>
                {dirty ? 'Resume meeting' : 'Plan a meeting'} <ArrowRight />
              </button>
            </div>
          )}
        </section>
      )}
      {demo && (
        <div className="footnote">
          <Check /> Guest meetings stay in this tab until you refresh or exit.{' '}
          <button className="link" onClick={auth}>
            {signedIn
              ? 'Return to my workspace'
              : 'Sign in to save future meetings'}
          </button>
        </div>
      )}
    </div>
  );
}
