import {
  Check,
  ChevronRight,
  Download,
  ArrowRight,
  CalendarDays,
  CheckCheck,
} from 'lucide-react';
import { CalendarDraft } from './Tasks';
import { describe } from '../sample';

export function Steps({ step, onReview, onFollow }) {
  return (
    <div className="stepsPath" aria-label="Meeting progress">
      {['Capture', 'Review', 'Follow-up'].map((label, i) => {
        const click = [null, onReview, onFollow][i];
        return (
          <button
            className="phase"
            aria-label={label}
            key={label}
            onClick={click}
            aria-current={step === i ? 'step' : undefined}
            disabled={!click}
            data-complete={step > i}
          >
            {i > 0 && <ChevronRight />}
            <span>{step > i ? <Check /> : i + 1}</span>
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Journey({
  meeting,
  open,
  tasks,
  demo,
  home,
  viewTasks,
  changeTask,
  run,
  busy,
  edits,
}) {
  const related = tasks.filter((t) => t.meeting_id === meeting.id);
  const remaining = related.filter((t) => !t.done);
  const items = meeting.minutes?.items || [];
  const download = [
    '# ' + meeting.title,
    ...items.map(
      (x) =>
        '- ' +
        x.kind +
        ' \u00b7 ' +
        describe(x) +
        (x.due ? ' / ' + x.due : '') +
        ' (line ' +
        x.line +
        ')',
    ),
    '## Tasks',
    ...related.map(
      (t) =>
        '- [' +
        (t.done ? 'x' : ' ') +
        '] ' +
        t.description +
        ' ' +
        (t.deadline || ''),
    ),
    edits?.finishedEmail
      ? '## Follow-up\n' +
        (edits.subject || meeting.title) +
        '\n\n' +
        edits.finishedEmail
      : '',
    '## Transcript',
    meeting.text,
  ].join('\n\n');
  return (
    <div className="narrow stack wrapup">
      <section className="card stack">
        <span className="stamp hue2">
          <CheckCheck />
        </span>
        <h1>Meeting wrapped up</h1>
        <p>{meeting.title}</p>
        <div className="row">
          <a
            className="primary"
            download={meeting.title + '.md'}
            href={
              'data:text/markdown;charset=utf-8,' + encodeURIComponent(download)
            }
          >
            <Download />
            Download meeting notes
          </a>
          <button
            className="outline"
            onClick={() => open(meeting.id, null, 'follow')}
          >
            Return to follow-up
          </button>
        </div>
        <small>
          {demo
            ? 'Download a copy before leaving. Guest work clears on refresh or exit.'
            : 'Your meeting and tasks are saved. Download a copy to keep edited email text.'}{' '}
          Sending email and saving events happen in Google.
        </small>
      </section>
      <section className="card stack">
        <div className="row spread">
          <h2>
            <CalendarDays />
            Next steps
          </h2>
          <button className="link" onClick={viewTasks}>
            View all tasks <ArrowRight />
          </button>
        </div>
        {remaining.map((t) => (
          <div className="row spread" key={t.id}>
            <button
              className="tick"
              disabled={!!busy}
              aria-label="Complete task"
              onClick={() =>
                run('Updating task', () => changeTask({ ...t, done: 1 }, 'PUT'))
              }
            />
            <div className="grow">
              {t.description}
              <small>{t.deadline}</small>
            </div>
            <CalendarDraft task={t} />
          </div>
        ))}
        {!remaining.length && (
          <p>
            {related.length
              ? 'All linked tasks are complete.'
              : 'You haven’t added any tasks from this meeting.'}
          </p>
        )}
        <div className="row spread">
          <button className="quiet" onClick={() => open(meeting.id)}>
            Review recap
          </button>
          <button className="outline" onClick={home}>
            Back home <ArrowRight />
          </button>
        </div>
      </section>
    </div>
  );
}
