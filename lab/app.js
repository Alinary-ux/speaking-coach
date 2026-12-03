import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

env.allowLocalModels = false; // models come from the Hugging Face hub and are cached by the browser

const $ = (id) => document.getElementById(id);
const status = (t) => { $('status').textContent = t; };
const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

let asr = null, loadedModel = '', loading = null;

// Breadcrumbs: if Safari kills the page (usually out of memory), the next open shows on which step.
const STAGES = { load: 'загрузка модели', decode: 'обработка звука', transcribe: 'расшифровка' };
const crumb = (v) => { try { localStorage.setItem('stage', v); } catch {} };
try {
  const last = localStorage.getItem('stage');
  if (last && STAGES[last]) $('dbg').textContent = `В прошлый раз страница перезапустилась на шаге «${STAGES[last]}». Скорее всего, телефону не хватило памяти: закрой лишние вкладки и попробуй ещё раз.`;
} catch {}
try { navigator.storage?.persist?.(); } catch {} // ask Safari to keep the cached model
let stream = null, rec = null, chunks = [], t0 = 0, tick = null, holding = false;

async function loadModel() {
  const name = $('model').value;
  if (asr && loadedModel === name) return asr;
  if (loading) return loading;
  $('load').disabled = true;
  $('mic').disabled = true;
  crumb('load');
  const files = {};
  loading = pipeline('automatic-speech-recognition', name, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p) => {
      if (p.status === 'progress' && p.total) {
        files[p.file] = [p.loaded, p.total];
        const [l, t] = Object.values(files).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
        $('prog').style.width = (100 * l / t).toFixed(0) + '%';
        status(`Готовлю распознавание речи: ${(l / 1e6).toFixed(0)} из ${(t / 1e6).toFixed(0)} МБ`);
      }
    },
  }).then((p) => {
    asr = p; loadedModel = name; loading = null;
    crumb('');
    $('mic').disabled = false;
    $('prog').style.width = '100%';
    status('Готово. Нажми зелёную кнопку и говори по-английски, потом нажми ещё раз.');
    $('load').hidden = true;
    return p;
  }).catch((e) => {
    loading = null; $('load').disabled = false; $('load').hidden = false;
    status('Не удалось загрузить модель: ' + e.message + '. Нажми «Загрузить модель», чтобы попробовать ещё раз.');
    throw e;
  });
  return loading;
}

async function ensureMic() {
  if (stream && stream.active) return stream;
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  return stream;
}

async function start(e) {
  e.preventDefault();
  if (holding) return;
  holding = true;
  $('mic').classList.add('on');
  try {
    await ensureMic();
  } catch (err) {
    holding = false; $('mic').classList.remove('on');
    status('Нет доступа к микрофону: ' + err.message);
    return;
  }
  if (!holding) return; // released while the permission prompt was open
  chunks = [];
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
  rec.onstop = () => process(new Blob(chunks, { type: rec.mimeType || type }));
  rec.start(250);
  t0 = performance.now();
  tick = setInterval(() => { $('timer').textContent = fmt((performance.now() - t0) / 1000); }, 200);
  status('Слушаю… нажми кнопку ещё раз, когда закончишь.');
}

function stop() {
  if (!holding) return;
  holding = false;
  $('mic').classList.remove('on');
  clearInterval(tick);
  if (rec && rec.state !== 'inactive') rec.stop();
}

// Decode to 16 kHz mono Float32Array (what Whisper expects)
async function toPcm16k(blob) {
  const buf = await blob.arrayBuffer();
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const decoded = await ctx.decodeAudioData(buf);
  ctx.close();
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded; src.connect(off.destination); src.start();
  const out = await off.startRendering();
  return out.getChannelData(0);
}

// Speech/pause analysis from audio energy, independent of the transcript
function analyse(pcm) {
  const frame = 320; // 20 ms at 16 kHz
  const rms = [];
  for (let i = 0; i + frame <= pcm.length; i += frame) {
    let s = 0; for (let j = i; j < i + frame; j++) s += pcm[j] * pcm[j];
    rms.push(Math.sqrt(s / frame));
  }
  const sorted = [...rms].sort((a, b) => a - b);
  const noise = sorted[Math.floor(sorted.length * 0.1)] || 0;
  const loud = sorted[Math.floor(sorted.length * 0.9)] || 0;
  const thr = noise + (loud - noise) * 0.15;
  const voiced = rms.map((v) => v > thr);
  const first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
  if (first < 0) return { speech: 0, pauses: [] };
  const pauses = []; let run = 0;
  for (let i = first; i <= last; i++) {
    if (!voiced[i]) run++;
    else { if (run * 0.02 >= 1) pauses.push(run * 0.02); run = 0; }
  }
  return { speech: (last - first + 1) * 0.02, pauses };
}


// Whisper tends to drop "um/uh". A prompt full of fillers nudges it to keep them
// (the trick from OpenAI's Whisper prompting guide). We call the model directly
// so the prompt text is not part of the output.
const FILLER_PROMPT = 'Umm, let me think, like, hmm... Okay, uh, here is what I am, um, thinking.';
async function transcribeWithPrompt(asr, pcm) {
  const tok = asr.tokenizer;
  const ids = (t) => tok.convert_tokens_to_ids(t);
  const prompt = tok.encode(' ' + FILLER_PROMPT, { add_special_tokens: false });
  const init = [ids('<|startofprev|>'), ...prompt, ids('<|startoftranscript|>'), ids('<|notimestamps|>')];
  const win = 16000 * 28; // under Whisper's 30 s window
  const parts = [];
  for (let off = 0; off < pcm.length; off += win) {
    const slice = pcm.subarray(off, off + win);
    if (slice.length < 16000 * 0.3) break;
    const { input_features } = await asr.processor(slice);
    const out = await asr.model.generate({ inputs: input_features, decoder_input_ids: init, max_new_tokens: 200 });
    const seq = (out.sequences ?? out).tolist()[0].slice(init.length);
    parts.push(tok.decode(seq, { skip_special_tokens: true }).trim());
  }
  return parts.join(' ').trim();
}

let lastResult = '';
async function process(blob) {
  const total = (performance.now() - t0) / 1000;
  if ($('play').src) URL.revokeObjectURL($('play').src);
  $('play').src = URL.createObjectURL(blob); $('play').hidden = false;
  if (total < 0.6) { status('Слишком коротко, попробуй ещё раз.'); return; }
  try {
    status('Обрабатываю звук…');
    crumb('decode');
    const pcm = await toPcm16k(blob);
    const a = analyse(pcm);
    $('sDur').textContent = fmt(a.speech);
    $('sPauses').textContent = a.pauses.length ? `${a.pauses.length} (макс ${Math.max(...a.pauses).toFixed(1)} с)` : '0';
    const tStart = performance.now();
    let text = null, engine = '';
    if (serverReady()) {
      status('Расшифровываю…');
      try { text = await transcribeOnServer(blob); engine = 'сервер, Whisper large-v3-turbo'; }
      catch (err) { $('dbg').textContent = 'Сервер не расшифровал (' + err.message + '), расшифровываю на телефоне.'; }
    }
    if (text == null) {
      status('Расшифровываю на телефоне…');
      const model = await loadModel();
      crumb('transcribe');
      text = $('keepFillers').checked ? await transcribeWithPrompt(model, pcm) : ((await model(pcm, { chunk_length_s: 30, stride_length_s: 5 })).text || '').trim();
      engine = 'телефон, ' + loadedModel.split('/')[1];
    }
    const words = (text.match(/[A-Za-z']+/g) || []).length;
    const fillers = (text.match(/\b(uh+|um+|uhm|erm|hmm+|like|you know)\b/gi) || []).length;
    crumb('');
    $('text').textContent = text || '(ничего не распознано)';
    $('sWpm').textContent = a.speech > 2 ? Math.round(words / a.speech * 60) : '—';
    $('sFill').textContent = fillers;
    const secs = ((performance.now() - tStart) / 1000).toFixed(1);
    status(`Готово. Расшифровка заняла ${secs} с (${engine}).`);
    lastResult = `Длительность: ${fmt(a.speech)} (запись ${fmt(total)})\nТемп: ${$('sWpm').textContent} слов/мин\nПаузы >1 с: ${$('sPauses').textContent}\nПаразиты: ${fillers}\nРасшифровка заняла: ${secs} с, ${engine}, подсказка um/uh: ${$('keepFillers').checked ? 'да' : 'нет'}\nТекст: ${text}\nУстройство: ${navigator.userAgent}`;
    $('copy').hidden = false;
    analyze(text, { seconds: Math.round(a.speech), wpm: Number($('sWpm').textContent) || 0, pauses: a.pauses.length, longestPause: a.pauses.length ? +Math.max(...a.pauses).toFixed(1) : 0 });
  } catch (err) {
    crumb('');
    status('Ошибка: ' + err.message);
    $('dbg').textContent = String(err.stack || err);
  }
}

$('load').addEventListener('click', () => loadModel().catch(() => {}));
const mic = $('mic');
// Tap to start, tap again to stop
mic.addEventListener('click', (e) => { if (holding) stop(); else start(e); });
mic.addEventListener('contextmenu', (e) => e.preventDefault());
$('copy').addEventListener('click', async (e) => {
  try { await navigator.clipboard.writeText(lastResult); e.target.textContent = 'Скопировано'; }
  catch { e.target.textContent = 'Не получилось скопировать'; }
});

// ---------- Analysis via our Cloudflare Worker (Claude Haiku) ----------
const store = {
  get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};
function serverUrl() {
  let url = store.get('apiUrl');
  if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
  return url;
}
function serverReady() { return !!(serverUrl() && store.get('apiKey')); }
async function transcribeOnServer(blob) {
  const res = await fetch(serverUrl() + '/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'audio/mp4', 'X-App-Key': store.get('apiKey') },
    body: blob,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
  return data.text || '';
}
$('apiUrl').value = store.get('apiUrl');
$('apiKey').value = store.get('apiKey');
if (!store.get('apiUrl')) $('settings').open = true;
$('saveSettings').addEventListener('click', (e) => {
  let u = $('apiUrl').value.trim().replace(/\/+$/, '');
  if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
  $('apiUrl').value = u;
  store.set('apiUrl', u);
  store.set('apiKey', $('apiKey').value.trim());
  e.target.textContent = 'Сохранено';
  setTimeout(() => { e.target.textContent = 'Сохранить'; }, 1500);
});

const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
function section(title) { const s = el('section'); s.append(el('h3', title)); $('analysis').append(s); return s; }

async function analyze(transcript, metrics) {
  const box = $('analysis');
  box.replaceChildren();
  let url = store.get('apiUrl'); const key = store.get('apiKey');
  if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url; // address pasted without https://
  if (!url || !key || !transcript) return;
  const wait = section('Разбор');
  wait.append(el('div', 'Claude разбирает ответ…', 'why'));
  try {
    const res = await fetch(url + '/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-App-Key': key },
      body: JSON.stringify({ transcript, metrics }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
    render(data.analysis);
    lastResult += '\nРазбор: ' + JSON.stringify(data.analysis);
    saveLast(data.analysis);
  } catch (err) {
    box.replaceChildren();
    section('Разбор не получился').append(el('div', err.message, 'why'));
  }
}

function render(a) {
  $('analysis').replaceChildren();
  const fixes = section(a.corrections.length ? 'Правки' : 'Ошибок не нашла 👏');
  for (const c of a.corrections) {
    const line = el('div');
    line.append(el('del', c.original), document.createTextNode(' → '), el('ins', c.fixed));
    fixes.append(line, el('div', c.why, 'why'));
  }
  section('Как лучше').append(el('div', a.better));
  section('Как сказал бы носитель').append(el('div', a.native));
  if (a.phrases.length) {
    const p = section('Фразы в копилку');
    for (const f of a.phrases) p.append(el('div', `${f.en} ; ${f.ru}`));
  }
  const lv = section('Уровень');
  const grid = el('div', null, 'lv');
  for (const [k, name] of [['grammar', 'грамматика'], ['vocabulary', 'лексика'], ['fluency', 'беглость'], ['coherence', 'связность']]) {
    const c = el('div'); c.append(el('strong', a.levels[k]), el('span', name)); grid.append(c);
  }
  lv.append(grid);
  section('Следующий вопрос').append(el('div', a.next_question));
}

// With a server we transcribe there (fast, no 80 MB model on the phone).
// Without one, load the on-phone model as soon as the page opens.
if (serverReady()) {
  $('mic').disabled = false;
  status('Нажми зелёную кнопку и говори по-английски, потом нажми ещё раз.');
} else {
  status('Готовлю распознавание речи… Кнопка станет яркой, когда всё будет готово.');
  loadModel().catch(() => {});
}

// Keep the last answer on the phone, so it survives Safari reloading the page.
const STAT_IDS = ['sDur', 'sWpm', 'sPauses', 'sFill'];
function saveLast(analysis) {
  const stats = Object.fromEntries(STAT_IDS.map((id) => [id, $(id).textContent]));
  store.set('last', JSON.stringify({ text: $('text').textContent, stats, analysis, lastResult, at: Date.now() }));
}
try {
  const last = JSON.parse(store.get('last') || 'null');
  if (last && last.analysis) {
    $('text').textContent = last.text;
    for (const id of STAT_IDS) if (last.stats?.[id]) $(id).textContent = last.stats[id];
    render(last.analysis);
    lastResult = last.lastResult || '';
    $('copy').hidden = !lastResult;
    const t = new Date(last.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    $('analysis').prepend(el('small', 'Последний разбор, ' + t));
  }
} catch {}
