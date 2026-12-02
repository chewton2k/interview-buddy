import { useState } from 'preact/hooks';
import { api, Icon, Problem, useAction, useLoad } from './lib.jsx';

function Subjects({ any, subjects, value, onChange }) {
  const { value: options } = useLoad('/options');
  return (
    <select class="input auto" aria-label="Subject" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{any}</option>
      {[...new Set([...Object.values(options?.groups ?? {}).flat(), ...subjects])].map((s) => <option key={s}>{s}</option>)}
    </select>
  );
}

/** Both model accounts take PNG only, so every image becomes a PNG small enough to send. */
async function toPng(blob) {
  const img = await createImageBitmap(blob);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png').split(',')[1];
}
const paste = (images, setImages) => async (e) => {
  const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
  if (files.length) setImages([...images, ...(await Promise.all(files.map(toPng)))].slice(0, 4));
};

/** Screenshots to send with a request, picked or pasted. */
function Shots({ id, value, onChange }) {
  const add = async (files) => onChange([...value, ...(await Promise.all(files.map(toPng)))].slice(0, 4));
  return (
    <div class="shots">
      {value.map((s, i) => (
        <span class="shot" key={i}>
          <img src={`data:image/png;base64,${s}`} alt={`Screenshot ${i + 1}`} />
          <button type="button" class="btn bare" aria-label={`Remove screenshot ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <Icon name="x" />
          </button>
        </span>
      ))}
      {value.length < 4 && (
        <label class="btn" for={id}>
          <Icon name="plus" />
          Screenshot
          <input id={id} class="sr" type="file" accept="image/*" multiple onChange={(e) => (add([...e.target.files]), (e.target.value = ''))} />
        </label>
      )}
    </div>
  );
}

const some = (n) => `${n} more ${n === 1 ? 'problem' : 'problems'}`;

/** Plans more problems from what the set was made from. */
export function AddMore({ set, onAdded }) {
  const [count, setCount] = useState(set.adding?.count ?? 3);
  const [subject, setSubject] = useState(set.adding?.subject ?? '');
  const add = useAction(async () => {
    await api('POST', `/sets/${set.id}/more`, { count, subject });
    await onAdded();
  });
  const planning = set.adding && !set.adding.error;
  return (
    <form
      class="panel add"
      onSubmit={(e) => {
        e.preventDefault();
        add.run();
      }}
    >
      <fieldset class="field">
        <legend>Add more problems for this interview</legend>
        <div class="row wrap">
          <select class="input auto" aria-label="How many" value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[...Array(10)].map((_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          <Subjects any="Same subjects" subjects={set.intake.subjects} value={subject} onChange={setSubject} />
          <button class="btn" disabled={add.busy || planning}>
            <Icon name={planning ? 'load' : 'plus'} />
            {planning ? `Planning ${some(set.adding.count)}` : `Add ${some(count)}`}
          </button>
        </div>
      </fieldset>
      <Problem>{add.error || set.adding?.error}</Problem>
    </form>
  );
}

/** Turns a link or an idea into one problem, or several links into one problem each, in this set or in My problems. */
export function AddProblem({ setId, subjects = [], onAdded }) {
  const [request, setRequest] = useState('');
  const [subject, setSubject] = useState('');
  const [images, setImages] = useState([]);
  // shortcut: rough count for the button; the server finds the links itself.
  const links = new Set(request.match(/https?:\/\/[^\s<>"'`\])}]+/gi)).size;
  const make = useAction(async () => {
    const made = await api('POST', setId ? `/sets/${setId}/problems` : '/problems', { request, subject, images });
    setRequest('');
    setImages([]);
    onAdded(made);
  });
  return (
    <form
      class="panel add"
      onSubmit={(e) => {
        e.preventDefault();
        make.run();
      }}
    >
      <div class="field">
        <label for="request">Make problems from links, an idea or screenshots</label>
        <textarea id="request" class="input" rows={6} required={!images.length} maxLength={20000} placeholder={'Say what you want to practice, then paste one link or many. Each link becomes its own problem.\n\nI want to drill dynamic programming for a quant interview, medium to hard:\nhttps://...\nhttps://...'} value={request} onInput={(e) => setRequest(e.target.value)} onPaste={paste(images, setImages)} />
      </div>
      <Shots id="request-shots" value={images} onChange={setImages} />
      <div class="row wrap">
        <Subjects any="Any subject" subjects={subjects} value={subject} onChange={setSubject} />
        <button class="btn" disabled={make.busy}>
          <Icon name="plus" />
          {links > 1 ? `Make ${links} problems, one per link` : 'Make problem'}
        </button>
      </div>
      <Problem>{make.error}</Problem>
    </form>
  );
}

/** Asks for a ready problem to be written again, for what is wrong with it or how it misses the example. */
export function Revise({ set, problem, load }) {
  const [note, setNote] = useState('');
  const [images, setImages] = useState([]);
  const send = useAction(async () => {
    if (!confirm('Write this problem again? Your code, tests, drawing, chat and feedback on it start over.')) return;
    await api('POST', `/sets/${set.id}/problems/${problem.id}/revise`, { note, images });
    await load();
  });
  return (
    <details open={Boolean(problem.reviseError)}>
      <summary>Change this problem</summary>
      <form
        class="stack tight"
        onSubmit={(e) => {
          e.preventDefault();
          send.run();
        }}
      >
        <textarea class="input" aria-label="What to change" rows={3} required maxLength={6000} placeholder="What is wrong, or how it should match the example. Paste screenshots here." value={note} onInput={(e) => setNote(e.target.value)} onPaste={paste(images, setImages)} />
        <Shots id={`revise-${problem.id}`} value={images} onChange={setImages} />
        <div>
          <button class="btn" disabled={send.busy}>Write it again</button>
        </div>
      </form>
      <Problem>{send.error || problem.reviseError}</Problem>
    </details>
  );
}
