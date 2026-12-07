// English Speaking Coach: screens from Figma "Экраны MVP 3 · тихий стиль".
// Screen numbers in comments match "4 Дизайн/Макеты-v3-для-разработки.md".
import * as D from './data.js?v=202612071334';
import * as API from './api.js?v=202612071334';
import * as R from './recorder.js?v=202612071334';
import { SCENARIOS, MATERIAL_SCENARIO, PERSONAS, meetingScenario, surprise, personaLabel, pickSetting } from './scenarios.js?v=202612071334';
import {
  h, icon, navBar, tabBar, board, group, cell, button, badge, marked, plain, sentenceOf, focusOn, placeCorrections, isMistake, snippet, fixedSentence, wordDiff, message, correctionCard, example,
  chips, segmented, progress, toggle, skeleton, spinner, empty, lineChart, sheet, snackbar, hideSnackbar, toast, day, time, dur, plural,
} from './ui.js?v=202612071334';

const app = document.getElementById('app');
const go = (path) => { if (location.hash !== '#' + path) location.hash = path; else render(); };
const TAB_ROOT = { chat: '/chat', errors: '/errors', words: '/words', profile: '/profile' };
const goTab = (t) => go(TAB_ROOT[t]);
const back = (fallback) => () => (history.length > 1 ? history.back() : go(fallback));
const titleOf = (s) => `${s.scenario.title} · ${s.scenario.persona}`;
const percent = (n) => (n == null ? '—' : `${n}%`);

// ---------- Router ----------
const routes = [
  [/^\/chat\/?$/, () => newChat()],
  [/^\/chat\/new$/, () => newChat()],
  [/^\/chat\/situations$/, () => situations()],
  [/^\/chat\/text$/, () => materialText(false)],
  [/^\/chat\/meeting$/, () => materialText(true)],
  [/^\/c\/(\w+)$/, (id) => conversation(id)],
  [/^\/s\/(\w+)$/, (id) => summaryScreen(id, false)],
  [/^\/history$/, () => historyScreen()],
  [/^\/past\/(\w+)$/, (id) => summaryScreen(id, true)],
  [/^\/past\/(\w+)\/chat$/, (id) => fullChat(id)],
  [/^\/errors\/?$/, () => errorsScreen()],
  [/^\/errors\/(.+)$/, (t) => errorDetail(decodeURIComponent(t))],
  [/^\/words\/?(\w*)$/, (tab) => wordsScreen(tab || 'new')],
  [/^\/profile$/, () => profileScreen()],
  [/^\/settings$/, () => settingsScreen()],
];

let cleanup = null;
function render() {
  cleanup?.(); cleanup = null;
  hideSnackbar();
  const path = location.hash.slice(1) || '/chat';
  if (!D.server.ready && path !== '/settings') return go('/settings');
  for (const [re, fn] of routes) {
    const m = path.match(re);
    if (m) { const view = fn(...m.slice(1)); app.replaceChildren(view); window.scrollTo(0, 0); return; }
  }
  go('/chat');
}
window.addEventListener('hashchange', render);

// Bottom button(s) and the tab bar share one footer pinned to the bottom of the screen.
function screen({ nav, body, bottom, tab, cls = '' }) {
  const stack = bottom ? h('div', { class: 'bottom-stack' + (tab ? ' with-tabs' : '') }, bottom) : null;
  const tabs = tab ? tabBar(tab, goTab) : null;
  return h('div', { class: 'screen ' + cls }, nav, body,
    stack && tabs ? h('div', { class: 'screen-footer' }, stack, tabs) : stack || tabs);
}

// ---------- 1.1 New conversation ----------
function newChat() {
  const active = D.activeSession();
  const body = h('main', { class: 'content' },
    h('div', null, h('h1', { class: 'title-m' }, 'О чём поговорим?'), h('p', { class: 'lead' }, 'Выбери тему или сразу нажми на микрофон')),
    active ? h('section', { class: 'board list' }, cell({ ic: 'chat', title: 'Вернуться к разговору', sub: titleOf(active), onClick: () => go('/c/' + active.id) })) : null,
    h('section', { class: 'board list' },
      cell({ ic: 'sparkle', title: 'Удиви меня', sub: 'Под твои частые ошибки', onClick: () => startSurprise() }),
      cell({ ic: 'situation', title: 'Ситуация', sub: 'Интервью, ревью, бэкенд', onClick: () => go('/chat/situations') }),
      cell({ ic: 'clip', title: 'Мой материал', sub: 'Макет или текст', onClick: () => materialSheet() }),
      cell({ ic: 'meeting', title: 'Подготовка к встрече', sub: '«Завтра ревью фильтров»', onClick: () => go('/chat/meeting') })));
  const comp = h('div', { class: 'composer' },
    h('button', { class: 'icon-btn', 'aria-label': 'Прикрепить материал', onclick: () => materialSheet() }, icon('clip')),
    h('span', { class: 'composer-label' }, 'Нажми, чтобы говорить'),
    h('button', { class: 'mic-btn', 'aria-label': 'Говорить', onclick: () => startSurprise(true) }, icon('mic')));
  return screen({
    nav: navBar({ title: 'Новый разговор', right: h('button', { class: 'icon-btn tinted', 'aria-label': 'История', onclick: () => go('/history') }, icon('history')) }),
    body, bottom: comp, tab: 'chat',
  });
}

function lastUsed() {
  const map = {};
  for (const s of D.data().sessions) map[s.scenario.id] = Math.max(map[s.scenario.id] || 0, s.start);
  return map;
}
function startSurprise(recordNow = false) {
  const sc = surprise(D.topTopics(5), lastUsed());
  begin({ scenario: sc, mode: 'surprise', recordNow });
}

// World and event of the last conversations, newest first, so the next one is different.
function recentSettings() {
  return [...D.data().sessions].sort((a, b) => b.start - a.start)
    .filter((s) => s.scenario.world).map((s) => ({ world: s.scenario.world.id, event: s.scenario.event?.id }));
}

function begin({ scenario, mode, materialId = null, materialText = '', materialKind = '', recordNow = false }) {
  const p = PERSONAS[scenario.persona] || {};
  const set = (mode === 'situation' || mode === 'surprise') ? pickSetting(scenario, D.topTopics(5), recentSettings()) : null;
  const setting = set ? { world: set.world, event: set.event } : {};
  const s = D.newSession({ scenario: { ...scenario, role: p.role, character: p.character, ...setting }, mode, materialId, materialText, materialKind });
  pendingRecord = recordNow;
  go('/c/' + s.id);
}
let pendingRecord = false;

// ---------- 1.1a Situations ----------
function situations() {
  return screen({
    nav: navBar({ title: 'Ситуация', back: back('/chat') }),
    body: h('main', { class: 'content' }, h('section', { class: 'board list' },
      SCENARIOS.filter((s) => !s.extra).map((s) => cell({ title: s.ru, sub: s.persona + (PERSONAS[s.persona] ? ', ' + PERSONAS[s.persona].ru : '') + (s.sub ? ' · ' + s.sub : ''), onClick: () => begin({ scenario: s, mode: 'situation' }) })))),
    tab: 'chat',
  });
}

// ---------- 1.1b Add material (sheet) ----------
function materialSheet(session = null) {
  const pick = (accept, close) => {
    const input = h('input', { type: 'file', accept, style: 'display:none' });
    input.addEventListener('change', async () => {
      const f = input.files?.[0];
      close();
      if (!f) return;
      try {
        const stored = await storeFile(f);
        if (session) attachToSession(session, stored);
        else begin({ scenario: MATERIAL_SCENARIO, mode: 'material', materialId: stored.id, materialKind: stored.kind });
      } catch (e) {
        snackbar(e.message || 'Не получилось открыть файл');
      }
    });
    document.body.append(input);
    input.click();
    setTimeout(() => input.remove(), 60000);
  };
  sheet({
    title: 'Добавить материал',
    content: (close) => h('div', { class: 'board list' },
      cell({ ic: 'image', title: 'Фото или скрин', sub: 'Из галереи или камеры', onClick: () => pick('image/*', close) }),
      cell({ ic: 'file', title: 'Файл', sub: 'PNG, JPG или PDF', onClick: () => pick('image/png,image/jpeg,application/pdf', close) }),
      session ? null : cell({ ic: 'text', title: 'Текст', sub: 'Описание задачи, можно по-русски', onClick: () => { close(); go('/chat/text'); } })),
  });
}

async function storeFile(f) {
  const id = D.uid();
  if (f.type === 'application/pdf') {
    if (f.size > 4.5e6) throw new Error('PDF больше 4,5 МБ, сделай скрин нужной страницы');
    const dataUrl = await readAsDataURL(f);
    await D.files.put(id, { kind: 'pdf', name: f.name, dataUrl });
    D.uploadFile(id);
    return { id, kind: 'pdf' };
  }
  if (!f.type.startsWith('image/')) throw new Error('Этот тип файла не подходит');
  const dataUrl = await downscale(f, 1568);
  await D.files.put(id, { kind: 'image', name: f.name, dataUrl });
  D.uploadFile(id);
  return { id, kind: 'image' };
}
const readAsDataURL = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
async function downscale(file, max) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}
function attachToSession(s, stored) {
  s.materialId = stored.id; s.materialKind = stored.kind;
  D.addMessage(s, { who: 'material', materialId: stored.id, kind: stored.kind });
  render();
}

// ---------- 1.1c Material as text / meeting prep ----------
function materialText(meeting) {
  const area = h('textarea', { class: 'field', placeholder: meeting ? 'Опиши встречу: с кем, о чём, что хочешь донести' : 'Вставь описание задачи, кусок спеки или заметки', 'aria-label': meeting ? 'Описание встречи' : 'Текст материала' });
  const startBtn = button('Начать разговор', { full: true, disabled: true, onClick: () => {
    const text = area.value.trim();
    if (!text) return;
    if (meeting) begin({ scenario: meetingScenario(text.slice(0, 1500)), mode: 'meeting', materialText: text, materialKind: 'text' });
    else begin({ scenario: MATERIAL_SCENARIO, mode: 'material', materialText: text, materialKind: 'text' });
  } });
  area.addEventListener('input', () => { startBtn.disabled = !area.value.trim(); });
  setTimeout(() => area.focus(), 50);
  return screen({
    nav: navBar({ title: meeting ? 'Подготовка к встрече' : 'Текст', back: back('/chat') }),
    body: h('main', { class: 'content tight' }, area, h('p', { class: 'muted' }, 'Текст сохранится вместе с разговором')),
    bottom: startBtn,
  });
}

// ---------- 1.2 Conversation ----------
let conv = null; // live state of the open conversation screen

function conversation(id) {
  const s = D.session(id);
  if (!s) return newChat();
  if (s.status !== 'active') return summaryScreen(id, true);
  const list = h('div', { class: 'chat', 'aria-live': 'polite' });
  const bottom = h('div', { class: 'composer-host' });
  const view = h('div', { class: 'screen' },
    navBar({ title: titleOf(s), back: () => go('/chat/new'), right: h('button', { class: 'text-btn', onclick: () => finishSheet(s) }, 'Завершить') }),
    list, h('div', { class: 'bottom-stack' }, h('div', { class: 'snack-host' }), bottom));
  const checking = s.messages.some((x) => x.who === 'me' && x.status === 'analyzing' && !x.replied);
  conv = { s, list, bottom, mode: checking ? 'busy' : 'idle', retell: false, hintUsed: hintUsedSinceLastQuestion(s), timer: null };
  paintChat();
  paintComposer();
  if (!s.messages.some((m) => m.who === 'them')) firstLine(s);
  else if (pendingRecord) toggleRecord();
  pendingRecord = false;
  const online = () => { hideSnackbar(); flushQueue(); };
  const offline = () => offlineSnack();
  window.addEventListener('online', online);
  window.addEventListener('offline', offline);
  if (!navigator.onLine) setTimeout(offlineSnack, 0);
  const vis = () => { if (document.hidden && R.recording()) cancelRecording(); };
  document.addEventListener('visibilitychange', vis);
  cleanup = () => {
    window.removeEventListener('online', online); window.removeEventListener('offline', offline);
    document.removeEventListener('visibilitychange', vis);
    clearInterval(conv?.timer); if (R.recording()) R.cancel();
    R.stopSpeaking(); conv = null;
  };
  return view;
}

function hintUsedSinceLastQuestion(s) {
  for (let i = s.messages.length - 1; i >= 0; i--) {
    if (s.messages[i].who === 'hint') return true;
    if (s.messages[i].who === 'them') return false;
  }
  return false;
}

const offlineSnack = () => snackbar('Нет интернета. Запись работает, ответы уйдут на разбор, когда сеть вернётся', { persistent: true, ic: 'wifi-off' });

async function materialPayload(s) {
  const out = {};
  if (s.materialText) out.text = s.materialText;
  if (s.materialId) {
    const f = await D.getFile(s.materialId);
    if (f?.dataUrl) {
      const [, mt, data] = f.dataUrl.match(/^data:([^;]+);base64,(.*)$/) || [];
      if (data) out.image = { media_type: mt, data };
    }
  }
  return out;
}

function historyFor(s) {
  return s.messages.filter((m) => ['legend', 'them', 'me', 'hint', 'coach'].includes(m.who) && (m.text || m.marked))
    .map((m) => ({ who: m.who, text: m.who === 'me' ? m.meant || m.text : m.text }));
}

async function turnBody(s, kind, extra = {}) {
  return {
    kind,
    legend: kind === 'start' && (s.mode === 'surprise' || s.mode === 'situation'),
    scenario: { title: s.scenario.title, persona: s.scenario.persona, role: s.scenario.role, character: s.scenario.character, brief: s.scenario.brief, who_asks: s.scenario.who_asks, questions: s.scenario.questions,
      world: s.scenario.world ? { en: s.scenario.world.en, screens: s.scenario.world.screens, users: s.scenario.world.users } : null,
      event: s.scenario.event ? s.scenario.event.en : '' },
    material: await materialPayload(s),
    history: historyFor(s),
    profile: { level: D.currentLevel(), stress: D.data().profile.stress, top_errors: D.topTopics(5), practice_words: D.practiceWords() },
    ...extra,
  };
}

async function firstLine(s) {
  const wait = D.addMessage(s, { who: 'them', pending: true, text: '' });
  paintChat();
  try {
    const out = await API.turn(await turnBody(s, 'start'));
    Object.assign(wait, { pending: false, text: out.reply });
    if (out.legend) s.messages.splice(s.messages.indexOf(wait), 0, { id: D.uid(), at: Date.now(), who: 'legend', text: out.legend });
    D.save(); paintChat(); paintComposer(); say(out.reply);
    if (pendingRecord) { pendingRecord = false; toggleRecord(); }
  } catch (e) {
    s.messages = s.messages.filter((m) => m !== wait); D.save(); paintChat();
    snackbar(API.errorText(e) + '. Собеседник не ответил', { action: 'Повторить', onAction: () => firstLine(s), persistent: true });
  }
}

function say(text) {
  if (D.data().profile.tts && text) R.speak(text, /^B1$|A2/.test(D.currentLevel()) ? 0.9 : 1);
}

function paintChat() {
  if (!conv) return;
  const { s, list } = conv;
  list.replaceChildren(...chatItems(s, false));
  requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
}

function chatItems(s, readOnly) {
  const out = [];
  const persona = personaLabel(s.scenario);
  if (s.materialText && s.mode !== 'meeting') out.push(materialCard({ kind: 'text', text: s.materialText }));
  if (s.mode === 'meeting') out.push(materialCard({ kind: 'text', text: s.materialText, label: 'Встреча' }));
  const firstMaterial = s.messages.find((m) => m.who === 'material');
  if (s.materialId && !firstMaterial) out.push(materialCard({ kind: s.materialKind, id: s.materialId }));
  const lastMe = [...s.messages].reverse().find((m) => m.who === 'me' && m.status === 'ok');
  for (const m of s.messages) {
    if (m.who === 'material') out.push(materialCard({ kind: m.kind, id: m.materialId }));
    else if (m.who === 'them') out.push(m.pending ? h('div', { class: 'msg msg-in msg-skeleton' }, skeleton(2)) : message({ side: 'in', meta: persona, children: m.text }));
    else if (m.who === 'legend') out.push(h('section', { class: 'board legend' }, h('h2', { class: 'topic-title' }, 'Ситуация'), h('div', { class: 'msg-text' }, m.text)));
    else if (m.who === 'hint') out.push(message({ side: 'in', meta: 'Подсказка · вне роли', children: m.text }));
    else if (m.who === 'coach') out.push(message({ side: 'in', cls: 'msg-hint', meta: 'Коуч · вне роли', children: marked(m.text) }));
    else if (m.who === 'me') {
      const meta = `Ты · ${m.retell ? 'ещё раз · ' : ''}${dur(m.dur || 0)}`;
      if (m.status === 'transcribing' || m.status === 'queued') {
        out.push(h('div', { class: 'msg msg-out msg-skeleton' }, h('div', { class: 'msg-meta' }, meta + (m.status === 'queued' ? ' · ждёт сеть' : '')), skeleton(2)));
        continue;
      }
      out.push(message({ side: 'out', meta, children: m.text }));
      if (m.status === 'analyzing') {
        out.push(h('div', { class: 'correction' }, h('div', { class: 'correction-meta' }, 'Как лучше'), skeleton(2)));
        if (!m.replied && !m.retell) out.push(h('div', { class: 'msg msg-in msg-skeleton' }, skeleton(2)));
      } else if (m.status === 'failed' && !readOnly) {
        out.push(h('div', { class: 'chat-actions' }, button('Повторить', { kind: 'secondary', cls: 'btn-small', ic: 'retry', onClick: () => analyzeAnswer(s, m) })));
      } else if (m.status === 'ok') {
        // «Как лучше» is built from the same list of corrections the summary uses.
        const placed = placeCorrections(m.text, [...(m.corrections || []), ...(m.cleanups || [])]);
        const shown = placed.spots.length ? placed.marked : null;
        const notes = [];
        if (placed.spots.some((x) => !isMistake(x.c))) notes.push('Серым: оговорки и слова, которые я мог не расслышать. Это не ошибки');
        if (m.used_words?.length) notes.push('🎯 ' + m.used_words.join(', '));
        if (shown) out.push(correctionCard(shown, notes.length ? h('div', { class: 'correction-note' }, notes.join(' · ')) : null));
        else out.push(h('div', { class: 'correction' }, h('div', { class: 'correction-meta' }, 'Как лучше'), h('div', { class: 'msg-text' }, 'Всё правильно'), notes.length ? h('div', { class: 'correction-note' }, notes.join(' · ')) : null));
        if (!readOnly && m === lastMe && (m.corrections || []).length && !m.retell && conv?.mode === 'idle') {
          out.push(h('div', { class: 'chat-actions' }, button('Скажу ещё раз', { kind: 'secondary', cls: 'btn-small', onClick: () => { conv.retell = true; paintComposer(); toggleRecord(); } })));
        }
      }
      if (m.status !== 'analyzing' && replying.has(m.id)) out.push(h('div', { class: 'msg msg-in msg-skeleton' }, skeleton(2)));
    }
  }
  return out;
}

function materialCard({ kind, id, text, label }) {
  const card = h('button', { class: 'material-card', 'aria-label': 'Открыть материал' });
  if (kind === 'text') {
    card.append(h('div', { class: 'msg-text' }, (label ? label + ': ' : '') + text));
    card.onclick = () => sheet({ title: label || 'Материал', content: h('div', { class: 'msg-text' }, text) });
  } else {
    card.append(h('div', { class: 'msg-text' }, kind === 'pdf' ? 'PDF' : 'Картинка'));
    D.getFile(id).then((f) => {
      if (!f) return;
      if (f.kind === 'image') card.replaceChildren(h('img', { src: f.dataUrl, alt: 'Материал' }));
      else card.replaceChildren(h('div', { class: 'msg-text' }, '📄 ' + (f.name || 'PDF')));
      card.onclick = () => {
        if (f.kind === 'image') {
          const ov = h('div', { class: 'fullscreen-img', onclick: () => ov.remove() }, h('img', { src: f.dataUrl, alt: 'Материал' }));
          document.body.append(ov);
        } else window.open(f.dataUrl, '_blank');
      };
    }).catch(() => {});
  }
  return card;
}

// ESC / Composer: Idle, Recording, Transcribing
function paintComposer() {
  if (!conv) return;
  const { bottom, mode, s } = conv;
  const kids = [];
  const lastThem = [...s.messages].reverse().find((m) => m.who === 'them' && !m.pending);
  if (mode === 'idle' && lastThem && !conv.hintUsed && !conv.retell) {
    kids.push(h('div', { class: 'composer-hints' }, button('Подсказка', { kind: 'secondary', cls: 'btn-small', onClick: () => getHint(s) })));
  }
  if (mode === 'recording') {
    const t = h('strong', null, '0:00');
    kids.push(h('div', { class: 'composer' },
      h('button', { class: 'icon-btn', 'aria-label': 'Отменить запись', onclick: cancelRecording }, icon('close')),
      h('span', { class: 'composer-label' }, t, conv.retell ? 'Скажи ещё раз и нажми, чтобы отправить' : 'Нажми ещё раз, чтобы отправить'),
      h('button', { class: 'mic-btn', 'aria-label': 'Отправить', onclick: toggleRecord }, icon('arrow-up'))));
    clearInterval(conv.timer);
    conv.timer = setInterval(() => { t.textContent = dur(R.elapsed()); }, 250);
  } else {
    clearInterval(conv.timer);
    const busy = mode === 'busy';
    kids.push(h('div', { class: 'composer' },
      h('button', { class: 'icon-btn', 'aria-label': 'Прикрепить материал', disabled: busy, onclick: () => materialSheet(s) }, icon('clip')),
      h('span', { class: 'composer-label' }, busy ? 'Разбираю… можно свернуть' : conv.retell ? 'Скажи ещё раз с правками' : 'Нажми, чтобы говорить'),
      busy ? h('span', { class: 'mic-btn', 'aria-hidden': 'true' }, spinner()) : h('button', { class: 'mic-btn', 'aria-label': 'Говорить', onclick: toggleRecord }, icon('mic'))));
  }
  bottom.replaceChildren(...kids);
}

async function toggleRecord() {
  if (!conv) return;
  if (conv.mode === 'recording') return stopRecording();
  if (conv.mode !== 'idle') return;
  R.stopSpeaking();
  try {
    await R.start();
  } catch (e) {
    return micDeniedSheet();
  }
  conv.mode = 'recording';
  paintComposer(); paintChat();
}

function cancelRecording() {
  R.cancel();
  if (!conv) return;
  conv.mode = 'idle'; conv.retell = false;
  paintComposer(); paintChat();
}

async function stopRecording() {
  const s = conv.s;
  const retell = conv.retell;
  const rec = await R.stop();
  conv.mode = 'idle'; conv.retell = false;
  paintComposer();
  if (!rec || !rec.blob.size) { snackbar('Запись не сохранилась. Попробуй ещё раз, ничего не отправлено', { ic: 'mic-off' }); return paintChat(); }
  if (rec.seconds < 1) { snackbar('Не расслышала. Запись короче секунды, попробуй ещё раз', { ic: 'mic-off' }); return paintChat(); }
  const m = D.addMessage(s, { who: 'me', status: 'transcribing', dur: rec.seconds, retell });
  paintChat();
  if (!navigator.onLine) return queueAnswer(s, m, rec.blob);
  conv && (conv.mode = 'busy', paintComposer());
  await transcribeAndAnalyze(s, m, rec.blob);
}

async function queueAnswer(s, m, blob) {
  m.status = 'queued'; D.save();
  await D.queue.put(m.id, { sessionId: s.id, msgId: m.id, blob }).catch(() => {});
  offlineSnack();
  paintChat();
  if (conv) { conv.mode = 'idle'; paintComposer(); }
}

async function flushQueue() {
  const items = await D.queue.all().catch(() => []);
  for (const it of items) {
    const s = D.session(it.sessionId);
    const m = s?.messages.find((x) => x.id === it.msgId);
    await D.queue.del(it.msgId).catch(() => {});
    if (!s || !m) continue;
    m.status = 'transcribing'; D.save(); paintChat();
    await transcribeAndAnalyze(s, m, it.blob);
  }
}

async function transcribeAndAnalyze(s, m, blob) {
  let text;
  try {
    const lastThem = [...s.messages].reverse().find((x) => x.who === 'them')?.text || '';
    const ctx = [lastThem, ...D.practiceWords()].join(' ');
    const [t, mt] = await Promise.all([API.transcribe(blob, ctx), R.metrics(blob)]);
    text = t.text.trim();
    m.unsure = t.unsure;
    m.metrics = { ...(mt || { seconds: Math.round(m.dur), pauses: 0, longestPause: 0 }), ...R.textMetrics(text, mt?.seconds || m.dur) };
  } catch (e) {
    if (e.code === 'offline' || e.code === 'network' && !navigator.onLine) return queueAnswer(s, m, blob);
    s.messages = s.messages.filter((x) => x !== m); D.save();
    snackbar(API.errorText(e) + '. Запись не расшифровалась, попробуй ещё раз', { ic: 'mic-off' });
    if (conv) { conv.mode = 'idle'; paintComposer(); }
    return paintChat();
  }
  if (!text || !/[a-z]/i.test(text)) {
    s.messages = s.messages.filter((x) => x !== m); D.save();
    snackbar('Не расслышала. Попробуй сказать ещё раз чуть громче', { ic: 'mic-off' });
    if (conv) { conv.mode = 'idle'; paintComposer(); }
    return paintChat();
  }
  m.text = text;
  await analyzeAnswer(s, m);
}

// Coach notes use the same [-old-]{+new+} marks as corrections, only the changed words.
const fixMark = (c) => wordDiff(c.original, c.fixed);
// An example in the summary / errors: a short piece around the mistake; tap shows the whole corrected sentence.
const ex = (c) => (c.text ? { text: snippet(c.text, c), full: fixedSentence(c.text, c.all || [c], c) } : { text: focusOn(c.marked, c) });

// After an answer: name the repeated frequent mistake and offer a retell, at most once per conversation.
function frequentNote(s, out) {
  if (s.retellOffered) return '';
  const c = out.frequent?.original ? out.frequent
    : out.offer_retell ? (out.corrections || []).filter(isMistake).find((x) => D.severityOf(x) !== 'minor') || (out.corrections || []).filter(isMistake)[0] : null;
  if (!c) return '';
  return `Снова ${String(c.topic || 'частая ошибка').replace(/^./, (x) => x.toLowerCase())}: ${fixMark(c)}. Можешь сказать эту мысль ещё раз с правками, или просто отвечай ${s.scenario.persona}.`;
}

// After a retell: one line, how many of the previous corrections she used and what is left.
function retellNote(s, m, out) {
  const idx = s.messages.indexOf(m);
  const prev = s.messages.slice(0, idx).reverse().find((x) => x.who === 'me' && !x.retell && x.status === 'ok');
  const total = out.total ?? (prev?.corrections || []).filter(D.visible).length;
  const still = out.still && Array.isArray(out.still) ? out.still : (out.corrections || []).filter(isMistake).filter(D.visible);
  const applied = out.applied ?? Math.max(0, total - still.length);
  const lines = [];
  if (!still.length) lines.push('Все правки учла');
  else lines.push((total ? `Учла ${Math.min(applied, total)} из ${total}. ` : '') + 'Осталось: ' + still.slice(0, 3).map(fixMark).join(', '));
  if (out.own_fix) lines.push(out.own_fix);
  lines.push(`Теперь можешь ответить ${s.scenario.persona} на его вопрос.`);
  return lines.join('\n');
}

async function analyzeAnswer(s, m) {
  m.status = 'analyzing'; m.job = null; D.save();
  if (conv) { conv.mode = 'busy'; paintComposer(); }
  paintChat();
  try {
    const kind = m.retell ? 'retell' : 'answer';
    const extra = { transcript: m.text, metrics: m.metrics, unsure: m.unsure || [] };
    if (m.retell) {
      // The answer being retold, with our correction, so the retell is checked against it.
      const prev = s.messages.slice(0, s.messages.indexOf(m)).reverse().find((x) => x.who === 'me' && !x.retell && x.status === 'ok');
      if (prev) extra.previous = { text: prev.text, marked: prev.marked || prev.text, corrections: (prev.corrections || []).map(({ original, fixed }) => ({ original, fixed })) };
    }
    const body = await turnBody(s, kind, extra);
    body.history = body.history.filter((x) => x.text !== m.text);
    // «Как лучше» first, then the colleague. The check runs as a server job, so it survives leaving the app.
    // If it takes too long, the colleague answers anyway and «Как лучше» fills in above.
    const id = m.id + '-' + Date.now().toString(36);
    await API.startJob(id, { ...body, only: 'review' });
    m.job = id; D.save();
    const late = m.retell ? null : setTimeout(() => askReply(s, m), REPLY_WAIT);
    try { await finishAnswer(s, m, await API.waitJob(id)); } finally { clearTimeout(late); }
  } catch (e) {
    answerFailed(s, m, e);
  }
}
const REPLY_WAIT = 40000;

// The colleague's next line, shown as soon as it arrives.
const replying = new Set();
async function askReply(s, m) {
  if (m.replied || m.retell || replying.has(m.id)) return;
  replying.add(m.id);
  if (conv?.s === s) paintChat();
  try {
    const body = await turnBody(s, 'answer', { transcript: m.meant || m.text, metrics: m.metrics, unsure: m.unsure || [] });
    body.history = body.history.filter((x) => x.text !== (m.meant || m.text));
    const out = await API.turn({ ...body, only: 'reply' });
    if (m.replied || !out.reply) return;
    m.replied = true;
    D.addMessage(s, { who: 'them', text: out.reply });
    if (conv?.s === s) { conv.hintUsed = false; conv.mode = 'idle'; paintComposer(); paintChat(); say(out.reply); }
  } catch { /* finishAnswer asks again if the reply never came */ }
  finally { replying.delete(m.id); if (conv?.s === s) paintChat(); }
}

// The check was sent earlier (maybe before the app was closed): pick up its result.
const waiting = new Set();
async function resumeAnswer(s, m) {
  if (waiting.has(m.id)) return;
  waiting.add(m.id);
  try { await finishAnswer(s, m, await API.waitJob(m.job)); }
  catch (e) { answerFailed(s, m, e); }
  finally { waiting.delete(m.id); }
}
// On start: answers whose check was running when the app closed.
function resumeAnswers() {
  for (const s of D.data().sessions) for (const m of s.messages) {
    if (m.who !== 'me' || m.status !== 'analyzing') continue;
    if (m.job) resumeAnswer(s, m); else { m.status = 'failed'; D.save(); }
  }
}

function answerFailed(s, m, e) {
  if (m.status !== 'analyzing') return;
  m.status = 'failed'; D.save();
  if (conv?.s === s) { conv.mode = 'idle'; paintComposer(); paintChat(); }
  askReply(s, m);
  if (e.code === 'offline') return offlineSnack();
  snackbar('Не получилось разобрать ответ. ' + API.errorText(e), { action: 'Повторить', onAction: () => analyzeAnswer(s, m) });
}

async function finishAnswer(s, m, out) {
  if (m.status !== 'analyzing') return;
  {
    const all = out.corrections || [];
    const cleanups = all.filter((c) => !isMistake(c));
    Object.assign(m, {
      status: 'ok', marked: out.marked || m.text, corrections: all.filter(isMistake), cleanups, sentences: out.sentences || 1,
      meant: cleanups.length ? placeCorrections(m.text, cleanups).fixed : null,
      used_topics: out.used_topics || [], used_words: out.used_words || [], levels: out.levels || null, offer_retell: !!out.offer_retell,
    });
    if (m.retell) {
      const note = retellNote(s, m, out);
      if (note) D.addMessage(s, { who: 'coach', text: note });
    } else {
      const note = frequentNote(s, out);
      if (note) { s.retellOffered = true; D.addMessage(s, { who: 'coach', text: note }); }
    }
    m.job = null;
    D.save();
    if (conv?.s === s) paintChat();
    if (!m.replied && !m.retell) {
      if (out.reply) { m.replied = true; D.addMessage(s, { who: 'them', text: out.reply }); if (conv?.s === s) { conv.hintUsed = false; say(out.reply); } }
      else {
        await askReply(s, m);
      }
    }
    if (conv?.s === s) { conv.mode = 'idle'; paintComposer(); paintChat(); }
  }
}

async function getHint(s) {
  conv.hintUsed = true; paintComposer();
  const wait = D.addMessage(s, { who: 'hint', text: '…' });
  paintChat();
  try {
    const out = await API.turn(await turnBody(s, 'hint'));
    const lines = [];
    if (out.tell?.length) lines.push('Можно рассказать:\n' + out.tell.map((t) => '• ' + t).join('\n'));
    if (out.ask?.length) lines.push('Можно спросить у него: ' + out.ask.join('; '));
    if (out.start) lines.push(`Начни так: «${out.start}»`);
    wait.text = lines.join('\n\n') || out.hint || '…'; D.save(); paintChat();
  } catch (e) {
    s.messages = s.messages.filter((x) => x !== wait); D.save();
    if (conv) { conv.hintUsed = false; paintComposer(); }
    paintChat();
    snackbar(API.errorText(e) + '. Подсказка не пришла');
  }
}

// 1.3b No microphone access
function micDeniedSheet() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  sheet({
    title: 'Нет доступа к микрофону',
    content: (close) => h('div', { class: 'stack' },
      h('p', null, 'Safari не дал доступ к микрофону. Как включить:'),
      standalone
        ? h('ol', { class: 'steps' }, h('li', null, 'Открой Настройки iPhone → Приложения → Safari'), h('li', null, 'Найди «Микрофон»'), h('li', null, 'Выбери «Разрешить»'))
        : h('ol', { class: 'steps' }, h('li', null, 'Нажми «аА» слева в адресной строке'), h('li', null, 'Выбери «Настройки веб-сайта» → «Микрофон»'), h('li', null, 'Выбери «Разрешить»')),
      button('Попробовать снова', { full: true, onClick: () => { close(); toggleRecord(); } })),
  });
}

// 1.4a Finish
function finishSheet(s) {
  if (R.recording()) cancelRecording();
  const hasAnswers = D.answers(s).length > 0;
  sheet({
    title: 'Завершить разговор?',
    content: (close) => h('div', { class: 'stack' },
      h('p', null, hasAnswers ? 'Соберу итог: оценку, ошибки и слова. Продолжить этот разговор потом будет нельзя.' : 'Ты ещё ничего не ответила, итог собирать не из чего. Разговор просто закроется.'),
      button('Завершить', { full: true, onClick: () => {
        close();
        s.end = Date.now();
        if (!hasAnswers) { D.data().sessions = D.data().sessions.filter((x) => x !== s); D.save(); return go('/chat/new'); }
        s.status = 'nosummary'; D.save();
        go('/s/' + s.id);
      } }),
      button('Продолжить', { kind: 'secondary', full: true, onClick: close })),
  });
}

// Delete a conversation: it stops counting in errors, words, level and charts.
function deleteButton(s) {
  return button('Удалить разговор', { kind: 'secondary', full: true, onClick: () => sheet({
    title: 'Удалить разговор?',
    content: (close) => h('div', { class: 'stack' },
      h('p', null, 'Разговор, его ошибки и новые слова из него пропадут из статистики. Слова, которые уже в Memoria, останутся.'),
      button('Удалить', { full: true, onClick: () => { close(); D.deleteSession(s.id); go('/history'); toast('Разговор удалён'); } }),
      button('Отмена', { kind: 'secondary', full: true, onClick: close })),
  }) });
}

// ---------- 1.4 Summary (also 1.6 for past conversations) ----------
function summaryScreen(id, past) {
  const s = D.session(id);
  if (!s) return historyScreen();
  if (s.status === 'active') return conversation(id);
  const body = h('main', { class: 'content' });
  const bottom = h('div', { class: 'bottom-stack' });
  const view = h('div', { class: 'screen' }, navBar({ title: past ? titleOf(s) : 'Итог разговора', back: past ? back('/history') : () => go('/chat/new') }), body, bottom);
  const paint = () => {
    if (s.summary) {
      body.replaceChildren(...summaryBlocks(s, past));
      bottom.replaceChildren(...(past
        ? [button('Показать весь чат', { kind: 'secondary', full: true, onClick: () => go(`/past/${s.id}/chat`) }), deleteButton(s)]
        : [button('Новый разговор', { full: true, onClick: () => go('/chat/new') })]));
    } else if (s.building) {
      body.replaceChildren(h('p', { class: 'muted' }, 'Собираю итог, это займёт до 10 секунд'), skeleton(1, 'hero-skel'), skeleton(4), board(skeleton(3)), board(skeleton(3)), board(skeleton(2)));
      bottom.replaceChildren();
    } else {
      body.replaceChildren(empty({ ic: 'info', title: 'Итог не собрался', text: 'Разговор сохранён. Попробуй собрать итог ещё раз.', action: button('Собрать итог', { onClick: () => build() }) }));
      bottom.replaceChildren(...(past ? [button('Показать весь чат', { kind: 'secondary', full: true, onClick: () => go(`/past/${s.id}/chat`) }), deleteButton(s)] : [deleteButton(s)]));
    }
  };
  const build = async () => {
    s.building = true; paint();
    try {
      const items = s.messages.filter((m) => (m.who === 'me' && m.status === 'ok') || m.who === 'them')
        .map((m) => ({ who: m.who, text: m.who === 'me' ? m.text : m.text, corrections: m.who === 'me' ? (m.corrections || []).filter(D.visible).map((c) => ({ topic: c.topic, severity: c.severity, original: c.original, fixed: c.fixed })) : undefined }));
      const out = await API.summarize({ title: `${s.scenario.title} (${s.scenario.ru || ''})`, persona: s.scenario.persona, items });
      s.summary = { ...out, at: Date.now() };
      s.status = 'done';
      for (const t of out.topics || []) D.data().rules[t.topic] = t.rule;
      D.addWords(s, out.words || []);
    } catch (e) {
      s.status = 'nosummary';
      snackbar(API.errorText(e));
    }
    s.building = false; D.save();
    if (document.body.contains(view)) paint();
  };
  paint();
  if (!s.summary && !s.building && !past) build();
  return view;
}

function summaryBlocks(s, past) {
  const sc = D.score(s);
  const prev = D.doneSessions().filter((x) => x.start < s.start && x.summary).map(D.score).find((x) => x != null);
  const st = D.speechStats(s);
  const blocks = [];
  const cmp = prev != null ? `, в прошлый раз было ${prev}%` : '';
  blocks.push(h('div', null,
    h('div', { class: 'hero-number' }, percent(sc)),
    h('p', null, `фраз без ошибок${cmp}`),
    h('p', { class: 'muted' }, [past ? `${day(s.start)}, ${time(s.start)}` : null, `${st.answers} ${plural(st.answers, 'ответ', 'ответа', 'ответов')}`, `${st.minutes} мин`, st.wpm ? `${st.wpm} ${plural(st.wpm, 'слово', 'слова', 'слов')} в минуту` : null].filter(Boolean).join(' · '))));
  if (past && (s.materialId || s.materialText)) blocks.push(materialCard(s.materialId ? { kind: s.materialKind, id: s.materialId } : { kind: 'text', text: s.materialText, label: s.mode === 'meeting' ? 'Встреча' : '' }));

  // Grammar by topic
  const all = D.answers(s).flatMap((m) => (m.corrections || []).map((c) => ({ ...c, severity: D.severityOf(c), marked: m.marked, text: m.text, all: [...(m.corrections || []), ...(m.cleanups || [])] })));
  const shown = all.filter(D.visible);
  const minor = all.filter((c) => !D.visible(c));
  const byTopic = new Map();
  for (const c of shown) { if (!byTopic.has(c.topic)) byTopic.set(c.topic, []); byTopic.get(c.topic).push(c); }
  const rank = { major: 3, notable: 2, minor: 1 };
  const topics = [...byTopic.entries()].sort((a, b) => Math.max(...b[1].map((c) => rank[c.severity])) - Math.max(...a[1].map((c) => rank[c.severity])));
  const pats = new Map(D.patterns().map((p) => [p.topic, p]));
  const usedHere = new Set(D.answers(s).flatMap((m) => m.used_topics || []));
  const clean = [...usedHere].filter((t) => !byTopic.has(t) && pats.has(t)).slice(0, 3);

  const grammar = [];
  for (const [topic, cs] of topics) {
    const worst = cs.reduce((a, c) => (rank[c.severity] > rank[a] ? c.severity : a), 'minor');
    const total = pats.get(topic)?.count || cs.length;
    grammar.push(h('button', { class: 'board', onclick: () => go('/errors/' + encodeURIComponent(topic)) },
      h('div', { class: 'topic-head' }, h('span', { class: 'topic-title' }, `${topic} · ${cs.length}`), badge(worst)),
      h('div', { class: 'examples' }, cs.map((c, i) => example({ sev: c.severity, ...ex(c), note: c.why + (i === cs.length - 1 && total > cs.length ? ` · повторяется ×${total}` : '') })))));
  }
  const extra = h('section', { class: 'board list' });
  if (minor.length && !D.data().profile.hardcore) {
    const minorCell = cell({ ic: 'info', title: `Ещё ${minor.length} ${plural(minor.length, 'мелкая ошибка', 'мелкие ошибки', 'мелких ошибок')}`, sub: 'Не влияют на оценку. Всегда показывать: «Хардкор» в профиле', onClick: () => {
      minorCell.replaceWith(h('div', { class: 'examples', style: 'padding: var(--space-300) 0' }, minor.map((c) => example({ sev: 'minor', ...ex(c), note: c.why }))));
    } });
    extra.append(minorCell);
  }
  if (clean.length) extra.append(cell({ ic: 'check', title: 'Без ошибок', sub: clean.join(', '), chevron: false }));
  if (!shown.length) {
    blocks.push(group('Грамматика', h('section', { class: 'board list' }, cell({ ic: 'check', title: 'Без ошибок', sub: clean.length ? clean.join(', ') + ' — раньше здесь были ошибки' : 'Ни одной заметной ошибки за разговор', chevron: false }))));
    if (minor.length && !D.data().profile.hardcore) blocks.push(extra);
  } else {
    blocks.push(group('Грамматика', ...grammar, extra.childElementCount ? extra : null));
  }

  const words = s.summary.words || [];
  if (words.length) blocks.push(group('Слова', h('section', { class: 'board' }, words.map((w) => h('div', { class: 'kv', style: 'flex-direction:column;gap:var(--space-50)' },
    h('span', { class: 'kv-title' }, w.en), h('span', { class: 'cell-sub' }, w.ru + (w.instead ? ` · вместо «${w.instead}»` : ' · не хватило слова')))))));
  const phrases = s.summary.phrases || [];
  if (phrases.length) blocks.push(group('Фразы для этой ситуации', h('section', { class: 'board' }, phrases.map((p) => h('div', { class: 'msg-text' }, p)))));
  return blocks;
}

// 1.6a Full chat, read only
function fullChat(id) {
  const s = D.session(id);
  if (!s) return historyScreen();
  return screen({
    nav: navBar({ title: titleOf(s), back: back('/past/' + id) }),
    body: h('div', { class: 'chat' }, chatItems(s, true)),
    bottom: h('div', { class: 'closed-note' }, `Разговор завершён ${day(s.end || s.start).toLowerCase() === 'сегодня' ? 'сегодня' : day(s.end || s.start)}, продолжить его нельзя`),
  });
}

// ---------- 1.5 History ----------
function historyScreen() {
  const list = D.doneSessions();
  const body = list.length
    ? h('main', { class: 'content' }, h('section', { class: 'board list' }, list.map((s) => {
        const sc = s.summary ? D.score(s) : null;
        const mins = Math.max(1, Math.round(((s.end || s.start) - s.start) / 60000));
        return cell({
          title: titleOf(s), sub: s.summary ? `${day(s.start)} · ${mins} мин` : `${day(s.start)} · итог не собран`,
          value: s.summary ? percent(sc) : '—',
          onClick: () => go((s.summary ? '/past/' : '/s/') + s.id),
        });
      })))
    : empty({ ic: 'history', title: 'Пока нет разговоров', text: 'Здесь будут все разговоры с итогами', action: button('Начать разговор', { onClick: () => go('/chat/new') }) });
  return screen({ nav: navBar({ title: 'История', back: back('/chat') }), body, tab: 'chat' });
}

// ---------- 2.1 Errors ----------
let errorFilter = 'all';
function errorsScreen() {
  const all = D.patterns();
  const open = all.filter((p) => !p.closed);
  const closed = all.filter((p) => p.closed);
  if (!all.length) {
    return screen({ nav: navBar({ title: 'Ошибки' }), tab: 'errors',
      body: empty({ ic: 'errors', title: 'Ошибок пока нет', text: 'Они появятся после первого разговора', action: button('Начать разговор', { onClick: () => go('/chat/new') }) }) });
  }
  const counts = {};
  for (const p of open) counts[p.category] = (counts[p.category] || 0) + 1;
  const items = [['all', `Все · ${open.length}`], ...Object.entries(D.CATEGORY).filter(([k]) => counts[k]).map(([k, l]) => [k, `${l} · ${counts[k]}`])];
  if (!items.some(([k]) => k === errorFilter)) errorFilter = 'all';
  const sortKey = D.data().profile.errorSort in D.SORTS ? D.data().profile.errorSort : 'priority';
  const list = open.filter((p) => errorFilter === 'all' || p.category === errorFilter).sort(D.SORTS[sortKey].fn);
  const body = h('main', { class: 'content' },
    chips(items, errorFilter, (id) => { errorFilter = id; render(); }),
    h('div', { class: 'stack' },
      h('div', { class: 'topic-head' }, h('span', null, `${list.length} ${plural(list.length, 'ошибка', 'ошибки', 'ошибок')}`),
        h('button', { class: 'text-btn', style: 'background:none;display:inline-flex;align-items:center;gap:var(--space-100)', onclick: sortSheet }, D.SORTS[sortKey].label, icon('chevron-down'))),
      list.length ? h('section', { class: 'board list' }, list.map((p) => cell({
        title: p.topic, sub: `${D.CATEGORY[p.category] || 'Грамматика'} · ${D.SEVERITY[p.severity]}`,
        value: percent(p.now), valueSub: p.before != null ? `было ${p.before}%` : 'новая',
        onClick: () => go('/errors/' + encodeURIComponent(p.topic)),
      }))) : h('p', { class: 'muted' }, 'Все ошибки этого типа исправлены')),
    closed.length ? h('section', { class: 'board list' }, cell({ ic: 'check', title: `Исправлено · ${closed.length}`, sub: closed.map((p) => p.topic).join(', '), onClick: () => sheet({
      title: 'Исправлено', content: (close) => h('div', { class: 'board list' }, closed.map((p) => cell({ title: p.topic, sub: '3 разговора подряд без ошибки', onClick: () => { close(); go('/errors/' + encodeURIComponent(p.topic)); } }))),
    }) })) : null);
  return screen({ nav: navBar({ title: 'Ошибки' }), body, tab: 'errors' });
}

// 2.1b Sort
function sortSheet() {
  const cur = D.data().profile.errorSort;
  sheet({
    title: 'Сортировка',
    content: (close) => h('div', { class: 'board list' }, Object.entries(D.SORTS).map(([k, v]) =>
      h('button', { class: 'option', role: 'menuitemradio', 'aria-checked': k === cur ? 'true' : 'false', onclick: () => { D.data().profile.errorSort = k; D.save(); close(); render(); } }, v.label, k === cur ? icon('check', 'check') : null))),
  });
}

// 2.2 Error detail
function errorDetail(topic) {
  const p = D.patterns().find((x) => x.topic === topic);
  if (!p) return errorsScreen();
  const rule = D.data().rules[topic];
  const body = h('main', { class: 'content' },
    h('section', { class: 'board' },
      h('div', { class: 'kv' }, h('div', null, h('div', { class: 'kv-title' }, 'Доля ошибок'), h('div', { class: 'cell-sub' }, p.before != null ? `Месяц назад ${p.before}%` : 'Месяц назад данных нет')), h('div', { class: 'kv-value' }, percent(p.now))),
      h('div', { class: 'kv' }, h('div', null, h('div', { class: 'kv-title' }, 'Использовала'), h('div', { class: 'cell-sub' }, `С ошибкой ${p.count} ${plural(p.count, 'раз', 'раза', 'раз')}`)), h('div', { class: 'kv-value' }, `${p.uses} ${plural(p.uses, 'раз', 'раза', 'раз')}`))),
    group('По неделям', board(lineChart(p.weekly, 'Доля ошибок за 6 недель'))),
    group('До «закрыта»', board(h('p', null, p.closed ? 'Закрыта: 3 разговора подряд без ошибки' : `3 разговора подряд без ошибки. Сейчас ${p.streak} из 3`), progress(p.streak / 3))),
    group('Правило', board(h('p', null, rule || 'Правило появится после итога разговора с этой ошибкой'))),
    group(`Мои случаи · ${p.count}`, h('section', { class: 'board' }, h('div', { class: 'examples' }, p.cases.map((c) => h('button', { style: 'text-align:left', onclick: () => go('/past/' + c.sessionId) },
      example({ sev: c.severity, ...ex(c), note: `${day(c.at)} · ${c.title}` })))))));
  return screen({ nav: navBar({ title: topic, back: back('/errors') }), body, tab: 'errors' });
}

// ---------- 3.1 Words ----------
function wordsScreen(tab) {
  const words = D.data().words;
  const fresh = words.filter((w) => w.status === 'new');
  const memoria = words.filter((w) => w.status === 'memoria').sort((a, b) => (b.exported || 0) - (a.exported || 0));
  const seg = segmented([['new', `Новые · ${fresh.length}`], ['memoria', `В Memoria · ${memoria.length}`]], tab, (id) => go(id === 'new' ? '/words' : '/words/memoria'));
  let content, right = null;
  if (tab === 'memoria') {
    content = memoria.length
      ? h('section', { class: 'board list' }, memoria.map((w) => cell({ title: w.en, sub: `${w.ru} · перенесено ${day(w.exported).toLowerCase() === 'сегодня' ? 'сегодня' : day(w.exported)}`, onClick: () => wordSheet(w) })))
      : empty({ ic: 'words', title: 'Пока пусто', text: 'Сюда переедут слова, которые ты скопируешь для Memoria' });
  } else {
    content = fresh.length
      ? h('section', { class: 'board list' }, fresh.slice().reverse().map((w) => cell({ title: w.en, sub: w.ru + (w.instead ? ` · вместо «${w.instead}»` : ''), value: w.count > 1 ? `×${w.count}` : null, onClick: () => wordSheet(w) })))
      : empty({ ic: 'words', title: 'Новых слов нет', text: 'Они появятся после разговора' });
    if (fresh.length) {
      // 3.1: copy lives in the top bar, away from the tab bar, so it isn't tapped by accident.
      right = h('button', { class: 'icon-btn tinted', 'aria-label': 'Скопировать для Memoria', onclick: async () => {
        const text = fresh.map((w) => `${w.en} ; ${w.ru}`).join('\n');
        try { await navigator.clipboard.writeText(text); } catch { return snackbar('Не получилось скопировать. Попробуй ещё раз'); }
        const now = Date.now();
        for (const w of fresh) { w.status = 'memoria'; w.exported = now; }
        D.save();
        toast(`Скопировано: ${fresh.length} ${plural(fresh.length, 'слово', 'слова', 'слов')}`);
        setTimeout(render, 1400);
      } }, icon('copy'));
    }
  }
  return screen({ nav: navBar({ title: 'Слова', right, below: seg }), body: h('main', { class: 'content' }, content), tab: 'words' });
}

// 3.1b Word detail
function wordSheet(w) {
  sheet({
    title: w.en,
    content: (close) => h('div', { class: 'stack' },
      h('p', null, w.ru),
      h('p', { class: 'muted' }, `Встретилось ${w.count} ${plural(w.count, 'раз', 'раза', 'раз')}`),
      group('Где встретилось', h('section', { class: 'board' }, w.sources.slice().reverse().map((src) => {
        const s = D.session(src.sessionId);
        return h('div', { class: 'example' }, h('div', { class: 'example-body' },
          src.instead ? h('div', { class: 'example-text marked' }, h('del', null, src.instead), ' ', h('ins', null, w.en)) : h('div', { class: 'example-text' }, w.en),
          h('div', { class: 'example-note' }, `${day(src.at)}${s ? ' · ' + s.scenario.title : ''}`)));
      }))),
      w.status === 'new' ? button('Убрать из новых', { kind: 'secondary', full: true, onClick: () => { w.status = 'hidden'; D.save(); close(); render(); } }) : null),
  });
}

// ---------- 4.1 Profile ----------
function profileScreen() {
  const prof = D.data().profile;
  const lv = D.levels();
  const goalCell = cell({ title: 'Цель', value: prof.goal, onClick: goalSheet });
  const level = lv.enough
    ? h('section', { class: 'board list' }, h('div', { class: 'kv', style: 'min-height:64px;align-items:center' }, h('div', null, h('div', { class: 'kv-title' }, 'Сейчас'), h('div', { class: 'cell-sub' }, 'По 10 последним разговорам')), h('div', { class: 'kv-value' }, lv.overall)), goalCell)
    : h('section', { class: 'board list' },
        h('div', { class: 'skill', style: 'padding:var(--space-300) 0' }, h('div', { class: 'kv', style: 'padding:0' }, h('div', null, h('div', { class: 'kv-title' }, 'Сейчас'), h('div', { class: 'cell-sub' }, 'Уровень посчитаю после 3 разговоров')), h('div', { class: 'kv-value' }, `${lv.count} из 3`)), progress(lv.count / 3)),
        goalCell);
  const SK = [['grammar', 'Грамматика', 'Точность: времена, артикли, предлоги'], ['vocabulary', 'Лексика', 'Рабочие слова вместо простых'], ['coherence', 'Связность', 'Связки и сложные фразы'], ['fluency', 'Беглость', 'Темп, паузы и «um»']];
  const body = h('main', { class: 'content' },
    group('Уровень', level),
    lv.enough ? group('Навыки', h('section', { class: 'board' }, SK.map(([k, t, sub]) => h('div', { class: 'skill' }, h('div', { class: 'kv', style: 'padding:0' }, h('span', { class: 'kv-title' }, t), h('span', { class: 'kv-value' }, lv.skills[k])), h('span', { class: 'cell-sub' }, sub), progress(lv.pos(lv.skills[k])))))) : null,
    lv.enough ? group('Фразы без ошибок', board(lineChart(D.weeklyScores(), 'По неделям, последние 6 недель'))) : null,
    group('Настройки', h('section', { class: 'board list' },
      toggle('Хардкор', 'Показывать мелкие ошибки', prof.hardcore, (v) => { prof.hardcore = v; D.save(); }),
      toggle('Стресс-тест', 'Собеседник торопит, перебивает и давит', prof.stress, (v) => { prof.stress = v; D.save(); }),
      toggle('Озвучка', 'Читать реплики собеседника', prof.tts, (v) => { prof.tts = v; D.save(); if (!v) R.stopSpeaking(); }))),
    group('Приложение', h('section', { class: 'board list' },
      cell({ title: 'Тема', value: THEMES[currentTheme()], onClick: themeSheet }),
      cell({ title: 'Сервер', value: D.server.ready ? 'Подключён' : 'Не настроен', onClick: () => go('/settings') }),
      dataCell(),
      cell({ title: 'Экспорт', sub: 'Вся статистика одним файлом', onClick: exportFile }))));
  return screen({ nav: navBar({ title: 'Профиль' }), body, tab: 'profile' });
}

// «Данные»: everything is kept on the server; the phone holds a copy.
const SYNC_TEXT = { ok: 'Сохранены', idle: 'Сохранены', syncing: 'Сохраняю…', offline: 'Нет связи', error: 'Не сохранены', off: 'Не настроен' };
function dataCell() {
  const st = D.syncState();
  const sub = st.status === 'error' ? 'Нажми, чтобы попробовать ещё раз'
    : st.status === 'offline' ? 'Сохраню, когда появится интернет'
    : st.at ? 'На сервере, последняя проверка ' + time(st.at) : 'Хранятся на твоём сервере';
  const c = cell({ title: 'Данные', sub, value: SYNC_TEXT[st.status] || '', onClick: async () => {
    await D.syncNow();
    const now = D.syncState().status;
    if (now === 'ok') toast('Данные сохранены'); else snackbar(now === 'offline' ? 'Нет интернета' : 'Сервер не ответил, попробую позже', { ic: 'wifi-off' });
  } });
  return c;
}

// «Экспорт»: share sheet on the phone (save to Files, send to Claude), plain download elsewhere.
async function exportFile() {
  const name = `speaking-coach-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify(D.exportData(), null, 2)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Файл сохранён');
}

// Light / dark / follow the phone. Kept outside the main data so index.html can apply it before first paint.
const THEMES = { system: 'Как на телефоне', light: 'Светлая', dark: 'Тёмная' };
function currentTheme() { try { return localStorage.getItem('theme') || 'system'; } catch { return 'system'; } }
function applyTheme(t) {
  try { if (t === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', t); } catch {}
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}
function themeSheet() {
  const cur = currentTheme();
  sheet({
    title: 'Тема',
    content: (close) => h('div', { class: 'board list' }, Object.entries(THEMES).map(([k, label]) =>
      h('button', { class: 'option', role: 'menuitemradio', 'aria-checked': k === cur ? 'true' : 'false', onclick: () => { applyTheme(k); close(); render(); } }, label, k === cur ? icon('check', 'check') : null))),
  });
}

function goalSheet() {
  const prof = D.data().profile;
  sheet({
    title: 'Цель',
    content: (close) => h('div', { class: 'board list' }, ['A2', 'B1', 'B1+', 'B2', 'B2+', 'C1'].map((l) =>
      h('button', { class: 'option', 'aria-checked': l === prof.goal ? 'true' : 'false', role: 'menuitemradio', onclick: () => { prof.goal = l; D.save(); close(); render(); } }, l, l === prof.goal ? icon('check', 'check') : null))),
  });
}

// Server settings (not in the mockups: address of the Cloudflare Worker and the app password)
function settingsScreen() {
  const url = h('input', { class: 'field', value: D.server.url, placeholder: 'speaking-coach-api….workers.dev', autocomplete: 'off', autocapitalize: 'off', inputmode: 'url' });
  const key = h('input', { class: 'field', type: 'password', value: D.server.key, autocomplete: 'off' });
  const status = h('p', { class: 'muted' }, D.server.ready ? '' : 'Впиши адрес сервера и пароль приложения (APP_KEY из Cloudflare). Это нужно один раз на каждом браузере.');
  const save = button('Сохранить и проверить', { full: true, onClick: async () => {
    D.server.set(url.value, key.value);
    status.textContent = 'Проверяю…';
    try {
      const r = await API.ping();
      status.textContent = r.groq ? 'Сервер на связи. Загружаю твои данные…' : 'Сервер на связи, но на нём нет ключа Groq';
      await D.syncNow();
      const ok = D.syncState().status === 'ok';
      toast(ok ? 'Данные загружены' : 'Сервер на связи');
      setTimeout(() => go('/chat'), 600);
    } catch (e) {
      status.textContent = API.errorText(e);
    }
  } });
  return screen({
    nav: navBar({ title: 'Сервер', back: D.server.ready ? back('/profile') : null }),
    body: h('main', { class: 'content tight' },
      h('label', { class: 'field-label' }, 'Адрес сервера (Cloudflare Worker)', url),
      h('label', { class: 'field-label' }, 'Пароль приложения', key), status),
    bottom: save,
  });
}

// ---------- Start ----------
document.addEventListener('visibilitychange', () => { if (document.hidden && !R.recording()) R.release(); });
// Opening the app always starts on the chat screen; an unfinished conversation is one tap away there.
if (/^#\/(c|s)\//.test(location.hash) || !location.hash) history.replaceState(null, '', '#/chat');
render();
flushQueue();
resumeAnswers();

// Keep the data on the server: on start, when the network returns and when the app comes back.
// After new data arrives from the server, redraw list screens (never an open conversation).
const SYNC_REDRAW = /^#\/(chat\/?$|history|errors|words|profile|past\/)/;
D.onSync(() => {
  const st = D.syncState();
  if (location.hash === '#/profile' && st.status !== 'syncing') return render();
  if (st.status === 'ok' && st.pulled && SYNC_REDRAW.test(location.hash) && !document.querySelector('.sheet')) render();
});
D.syncNow();
window.addEventListener('online', () => D.syncNow());
document.addEventListener('visibilitychange', () => { if (!document.hidden) D.syncNow(); });
