import { useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';

// Only prefill a complete calendar date. Relative dates need confirmation.
function deadlineDate(raw = '') {
  const value = (raw || '').trim();
  const english = value.match(
    /^(?:Monday, |Tuesday, |Wednesday, |Thursday, |Friday, |Saturday, |Sunday, )?([a-z]+) (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/i,
  );
  let iso = value;
  if (english) {
    const months = [
      'january',
      'february',
      'march',
      'april',
      'may',
      'june',
      'july',
      'august',
      'september',
      'october',
      'november',
      'december',
    ];
    const month = months.indexOf(english[1].toLowerCase()) + 1;
    iso =
      english[3] +
      '-' +
      String(month).padStart(2, '0') +
      '-' +
      english[2].padStart(2, '0');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const d = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === iso ? iso : '';
}

export function CalendarDraft({ task }) {
  const [schedule, setSchedule] = useState(false);
  const due = deadlineDate(task.deadline);
  const [allDay, setAllDay] = useState(!!due);
  function calendar(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('start');
    const start = new Date(allDay ? value + 'T00:00:00Z' : value);
    const end = new Date(+start + (allDay ? 86400000 : 1800000));
    const stamp = (d) =>
      allDay
        ? d.toISOString().slice(0, 10).replaceAll('-', '')
        : d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: task.description,
      dates: stamp(start) + '/' + stamp(end),
      details: task.deadline ? 'Due ' + task.deadline : '',
    });
    window.open(
      'https://calendar.google.com/calendar/render?' + params,
      '_blank',
      'noopener,noreferrer',
    );
  }
  return (
    <div className="stack compact">
      <button
        className="outline"
        title="Schedule work"
        aria-expanded={schedule}
        onClick={() => setSchedule(!schedule)}
      >
        <CalendarPlus /> Calendar
      </button>
      {schedule && (
        <form className="stack compact capture" onSubmit={calendar}>
          {task.deadline && <small>Due {task.deadline}</small>}
          <label>
            Schedule as
            <select
              value={allDay ? 'deadline' : 'work'}
              onChange={(e) => setAllDay(e.target.value === 'deadline')}
            >
              <option value="deadline">All-day deadline</option>
              <option value="work">30-minute work block</option>
            </select>
          </label>
          <label>
            {allDay ? 'Confirm date' : 'Start time (local)'}
            <input
              name="start"
              key={String(allDay) + due}
              type={allDay ? 'date' : 'datetime-local'}
              defaultValue={allDay ? due : due ? due + 'T09:00' : ''}
              required
            />
          </label>
          <small>
            Review and save in Google Calendar. Later changes stay in
            MeetingMind.
          </small>
          <button className="outline">Open Google Calendar draft</button>
        </form>
      )}
    </div>
  );
}

function TaskRow({ task, meetings, open, run, busy, changeTask }) {
  const [edit, setEdit] = useState(false);
  const meeting = meetings.find((m) => m.id === task.meeting_id);
  return (
    <div className="task">
      {edit ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const description = form.get('description').trim();
            if (description)
              run('Updating task', async () => {
                await changeTask(
                  {
                    ...task,
                    description,
                    deadline: form.get('deadline').trim() || null,
                  },
                  'PUT',
                );
                setEdit(false);
              });
          }}
        >
          <label>
            Task
            <input
              required
              maxLength={500}
              name="description"
              defaultValue={task.description}
            />
          </label>
          <label>
            Due
            <input
              maxLength={255}
              name="deadline"
              defaultValue={task.deadline || ''}
            />
          </label>
          <div className="row">
            <button className="primary" disabled={!!busy}>
              Save changes
            </button>
            <button type="button" onClick={() => setEdit(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="row spread">
          <button
            className={'tick ' + (task.done ? 'checked' : '')}
            aria-label={task.done ? 'Reopen task' : 'Complete task'}
            disabled={!!busy}
            onClick={() =>
              run('Updating task', () =>
                changeTask({ ...task, done: task.done ? 0 : 1 }, 'PUT'),
              )
            }
          >
            {!!task.done && <Check />}
          </button>
          <div className="grow">
            <strong className={task.done ? 'strike' : ''}>
              {task.description}
            </strong>
            {task.deadline && <small>Due {task.deadline}</small>}
            {meeting && (
              <button
                className="link"
                disabled={!!busy}
                onClick={() => open(meeting.id, task.source_line)}
              >
                {meeting.title} · Line {task.source_line}
                <ChevronRight />
              </button>
            )}
          </div>
          <div className="row">
            <button
              className="icon"
              title="Edit task"
              onClick={() => {
                setEdit(true);
              }}
            >
              <Pencil />
            </button>
            <CalendarDraft task={task} />
            <button
              className="icon"
              title="Delete task"
              disabled={!!busy}
              onClick={() => {
                if (window.confirm('Delete this task?'))
                  run('Deleting task', () => changeTask(task, 'DELETE'));
              }}
            >
              <Trash2 />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Tasks(props) {
  const { tasks, run, changeTask, busy } = props;
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const visible = tasks.filter(
    (t) =>
      (filter === 'All' || !!t.done === (filter === 'Completed')) &&
      t.description.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="narrow">
      <div className="heading">
        <h1>Tasks</h1>
        <p>
          {tasks.filter((t) => !t.done).length} open ·{' '}
          {tasks.filter((t) => t.done).length} completed
        </p>
      </div>
      <section className="card stack">
        <form
          className="row tasks-add"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            const description = data.get('description').trim();
            if (description)
              run('Adding task', async () => {
                await changeTask({
                  description,
                  deadline: data.get('due').trim() || null,
                  done: 0,
                });
                form.reset();
                setFilter('All');
                setQuery('');
              });
          }}
        >
          <input
            className="grow"
            name="description"
            placeholder="Add a task"
            aria-label="New task"
            required
            maxLength={500}
          />
          <input
            className="short"
            name="due"
            placeholder="Due (optional)"
            aria-label="Due"
            maxLength={255}
          />
          <button className="primary" disabled={!!busy}>
            <Plus />
            Add
          </button>
        </form>
        <div className="row">
          {['All', 'Open', 'Completed'].map((f) => (
            <button
              key={f}
              className="chip"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
          <input
            className="grow"
            placeholder="Find a task"
            aria-label="Find a task"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {visible.map((task) => (
          <TaskRow key={task.id} {...props} task={task} />
        ))}
        {!visible.length && (
          <p>
            {tasks.length
              ? 'No matching tasks.'
              : 'Add a task here or choose a next step from a meeting recap.'}
          </p>
        )}
      </section>
    </div>
  );
}
