import { useEffect, useState } from 'react';
import { Plus, Search, Sparkles, Save, FileText, ArrowUpRight, Download, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Capture from './Capture';

const groups = {summary:'Highlights',decision:'Decisions',action:'Action items',risk:'Risks',question:'Open questions'};
const sample = 'Ada: We approved the second design.\nSam: I will send the mockups by Friday.\nAda: Who will handle the launch review?';
const describe = item => item.owner && item.text.startsWith(item.owner+" ") ? item.text : [item.owner,item.text].filter(Boolean).join(' — ');
const post = body=>({method:'POST',body:JSON.stringify(body)});

function Evidence({item,meeting}) {
  return <details><summary>Source · line {item.line}</summary>
    <blockquote>{meeting.text.split(/\r\n?|\n/)[item.line-1]}</blockquote></details>;
}

export default function Workspace({userMeetings,fetchUserMeetings,provider,status,visible}) {
  const { authFetch } = useAuth();
  const [id, select] = useState(null);
  const [filter, search] = useState('');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [agenda, setAgenda] = useState('');
  const [question, ask] = useState('');
  const [answer, setAnswer] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [recording, setRecording] = useState(false);
  const meeting = userMeetings.find(m=>m.id===id);
  const minutes = meeting?.minutes;
  const items = minutes?.items || [];
  const matches = userMeetings.filter(m=>(m.title+' '+m.text).toLowerCase().includes(filter.toLowerCase()));

  async function api(url,opts) {
    const res = await authFetch(url,opts);
    const data = await res.json().catch(()=>null);
    if (!res.ok) throw Error(typeof data?.detail==='string'?data.detail:'Request failed. Check the input and try again.');
    return data;
  }
  useEffect(()=>{
    if (visible) api('/api/tasks').then(setTasks).catch(err=>setError(err.message));
  },[visible]);
  useEffect(()=>{
    if (!recording && !text && !agenda && !title) return;
    const warn=e=>{e.preventDefault();e.returnValue=true;};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[recording,text,agenda,title]);
  async function run(label,fn) {
    setError('');
    setBusy(label);
    try { await fn(); } catch(err) { setError(err.message); }
    finally { setBusy(''); }
  }
  function open(next) {
    select(next);
    setError('');
    ask('');
    setAnswer(null);
  }
  async function generate(mid,q='') {
    const data=await api('/api/meetings/'+mid+'/minutes',post({provider,question:q}));
    if (q) setAnswer({q,...data});
    else await fetchUserMeetings();
  }
  async function save(analyze) {
    const saved=await api('/api/meetings',post({title:title.trim(),transcript_text:text}));
    await fetchUserMeetings();
    setTitle('');
    setText('');
    setAgenda('');
    open(saved.id);
    if (analyze) {
      setBusy('Checking the minutes against your transcript');
      await generate(saved.id);
    }
  }
  function append(value) {
    setText(old=>[old,value].filter(Boolean).join('\n'));
  }
  function prepare() {
    const follow = items.filter(x=>['risk','question','action'].includes(x.kind)).map(x=>describe(x));
    setAgenda(['Review '+meeting.title,...follow].join('\n'));
    setTitle('Follow-up · '+meeting.title);
    open(null);
  }
  const summary = Object.entries(groups).map(([key,label])=>{
    const rows=items.filter(x=>x.kind===key).map(x=>'- '+describe(x)+(x.due?' · '+x.due:'')+' [line '+x.line+']');
    return rows.length ? label+'\n'+rows.join('\n') : '';
  }).filter(Boolean).join('\n\n');
  const mail = 'Hi team,\n\nHere are my notes from '+meeting?.title+'.\n\n'+summary+'\n\nPlease flag any corrections or missing commitments.';
  return <div className="mm mm-grid">
    <aside>
      <button className="primary" disabled={!!busy || recording} onClick={()=>open(null)}><Plus/>{title || text ? 'Resume draft':'New meeting'}</button>
      <div className="mm-search"><Search/><input aria-label="Find meetings" placeholder="Search transcripts" value={filter} onChange={e=>search(e.target.value)}/></div>
      <h3>Library · {matches.length}</h3>
      <div className="mm-library">
        {matches.map(m=><button disabled={!!busy || recording} key={m.id} aria-current={m.id===id?'page':undefined} onClick={()=>open(m.id)}>
          <span>{m.title}</span><small>{new Date(m.created_at+'Z').toLocaleDateString()} · {m.minutes?'Minutes':'Transcript'}</small></button>)}
        {!matches.length && <p>{filter?'No matching transcripts.':'Saved meetings will appear here.'}</p>}
      </div>
    </aside>
    <article>
      <div role="status">{busy && busy+'…'}</div>
      {error && <p role="alert">{error}</p>}
      <div hidden={!!meeting}>
        <h3>Meeting workspace</h3>
        <h1>Capture a meeting</h1>
        <div className="mm-card">
          <label>Meeting title<input disabled={!!busy} value={title} maxLength={255} placeholder="Weekly product review" onChange={e=>setTitle(e.target.value)}/></label>
          <details open={!!agenda || undefined}><summary>Prepare an agenda</summary>
            <textarea rows={4} placeholder="Goals, topics and questions" value={agenda} onChange={e=>setAgenda(e.target.value)}/>
            {tasks.filter(t=>!t.done).map(t=><button key={t.id} onClick={()=>setAgenda(old=>[old,t.description].filter(Boolean).join('\n'))}><Plus/>{t.description}</button>)}
            <p>Private draft for this session. Only the transcript is analyzed.</p>
          </details>
          <Capture {...{recording,setRecording,append,api,run,setError}} busy={!!busy} enabled={status?.audio}/>
          <label>Transcript or live notes<textarea rows={8} disabled={!!busy} placeholder="Paste a transcript or take notes here. Include speaker names when known." value={text} onChange={e=>setText(e.target.value)}/></label>
          <div className="mm-row">
            <button className="primary" disabled={!!busy || recording || !title.trim() || !text.trim() || text.length>120000} onClick={()=>run('Saving transcript',()=>save(true))}><Sparkles/>Save & create minutes</button>
            <button disabled={!!busy || recording || !title.trim() || !text.trim() || text.length>120000} onClick={()=>run('Saving transcript',()=>save(false))}><Save/>Save only</button>
            {!text && <button disabled={!!busy || recording} onClick={()=>{setTitle('Design review · sample');setText(sample);}}>Try sample</button>}
          </div>
          <p>{text.length.toLocaleString()} / 120,000 characters · Check names and dates before sending to {provider}. Speaker labels are manual.</p>
        </div>
      </div>
      {meeting && <>
        <h3>Saved meeting</h3><h1>{meeting.title}</h1>
        <div className="mm-row">
          <button disabled={!!busy} onClick={()=>run('Checking minutes',()=>generate(id))}><Sparkles/>{minutes?'Regenerate':'Create minutes'}</button>
          <button disabled={!!busy || !!title || !!text || !!agenda} onClick={prepare}>Plan follow-up<ArrowUpRight/></button>
          <button disabled={!!busy} onClick={()=>run('Deleting',async()=>{
            if (!window.confirm('Delete this transcript and minutes? Saved tasks will remain.')) return;
            await api('/api/meetings/'+id,{method:'DELETE'});
            open(null);
            await fetchUserMeetings();
          })}><Trash2/>Delete</button>
        </div>
        <details className="mm-card"><summary>Transcript · {meeting.text.split('\n').length} lines</summary>
          <pre>{meeting.text.split('\n').map((line,i)=>(i+1)+'  '+line).join('\n')}</pre>
          <button disabled={!!busy || !!title || !!text} onClick={()=>{setTitle(meeting.title);setText(meeting.text);open(null);}}>Edit as a new copy</button>
        </details>
        <div className="mm-card">
          <form className="mm-row" onSubmit={e=>{e.preventDefault(); setAnswer(null); run('Checking the transcript',()=>generate(id,question.trim()));}}>
            <input aria-label="Question" placeholder="What did we agree on?" maxLength={800} value={question} onChange={e=>ask(e.target.value)}/>
            <button className="primary" disabled={!!busy || !question.trim()}>Ask {provider}</button>
          </form>
          {answer && <><strong>{answer.q}</strong>{answer.items.length ? answer.items.map((x,i)=><div key={i}>{x.text}<Evidence item={x} meeting={meeting}/></div>) : <p>No supported answer found in this transcript.</p>}</>}
        </div>
        {minutes && <div className="mm-card">
          <h2>Meeting minutes</h2>
          <p>{minutes.provider} · {minutes.parts} {minutes.parts===1?"section":"sections"} read · {minutes.withheld} suggestions withheld. Check the cited lines before sharing.</p>
          {!items.length && <p>No supported findings. Review the transcript or retry.</p>}
          {Object.entries(groups).map(([kind,label])=>{
            const rows=items.filter(x=>x.kind===kind);
            return rows.length>0 && <section key={kind}><h3>{label}</h3>
              {rows.map((item,i)=>{
                const description=describe(item);
                const exists=tasks.some(t=>t.description===description && t.deadline===item.due);
                return <div className="mm-item" key={i}>
                  <div>{description}{item.due && <strong> · {item.due}</strong>}<Evidence item={item} meeting={meeting}/></div>
                  {kind==='action' && <button disabled={!!busy || exists} onClick={()=>run('Adding task',async()=>{
                    const task=await api('/api/tasks',post({description,deadline:item.due}));
                    setTasks(old=>[...old,task]);
                  })}>{exists?'In tasks':'Add task'}</button>}
                </div>;
              })}
            </section>;
          })}
          <div className="mm-row">
            <button onClick={()=>run('Copying',()=>navigator.clipboard.writeText(mail))}><FileText/>Copy follow-up email</button>
            <a download={meeting.title+'.md'} href={'data:text/markdown;charset=utf-8,'+encodeURIComponent('# '+meeting.title+'\n\n'+summary+'\n\n## Transcript\n'+meeting.text)}><Download/>Download notes</a>
          </div>
        </div>}
      </>}
    </article>
  </div>;
}
