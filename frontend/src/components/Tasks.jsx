import { useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';

export function CalendarDraft({ task }) {
  const [schedule, setSchedule] = useState(false);

  function calendar(event) {
    event.preventDefault();
    const start = new Date(new FormData(event.currentTarget).get('start'));
    const end = new Date(+start + 30 * 60000);
    const stamp = (d) =>
      d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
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
      {' '}
      <button
        className="outline"
        title="Schedule work"
        onClick={() => setSchedule(!schedule)}
      >
        <CalendarPlus /> Calendar
      </button>
      {schedule && (
        <form className="row" onSubmit={calendar}>
          <label>
            Start time · 30 minutes, local time
            <input name="start" type="datetime-local" required />
          </label>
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
  const { tasks, run, changeTask, busy, demo } = props;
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
              : demo
                ? 'Go to the sample meeting and add a next step from its recap.'
                : 'Add a task here or approve a next step in a meeting recap.'}
          </p>
        )}
      </section>
    </div>
  );
}
