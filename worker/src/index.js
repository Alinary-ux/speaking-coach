import Anthropic from '@anthropic-ai/sdk';
import { turnPrompt, turnTask, replyTask, reviewPrompt, proofTask, SCHEMAS, summaryPrompt, SUMMARY_SCHEMA } from './coach.js';
export { Store } from './store.js';

const MODEL = 'claude-haiku-5-5';
const MAX_TRANSCRIPT_CHARS = 6000;

const SYSTEM = `You are an English speaking coach for Alina, a Russian-speaking product designer at about B1-B2 level who practises American English for work (design reviews, defending decisions, stand-ups, talking to developers and PMs).

You receive a transcript of one spoken answer, produced by speech recognition, plus speaking metrics. Analyse it like a friendly, precise tutor:
- Fix real mistakes only: grammar, articles, prepositions, tenses, word order, wrong word choice, unnatural collocations. Ignore punctuation and capitalisation, which come from speech recognition. Recognition errors (a wrong word that sounds similar) are possible: if a word looks like a mishearing, do not mark it as her mistake.
- Explain each fix in short, simple Russian (one sentence).
- "better" is her answer corrected, keeping her meaning and level.
- "native" is how a fluent American colleague would naturally say the same thing at work.
- "phrases": 0-3 useful work phrases from "native" worth learning, each with a short conversational Russian translation. Skip basic A2 words.
- "levels": CEFR estimate with half steps (A2, A2+, B1, B1+, B2, B2+, C1) for grammar, vocabulary, fluency and coherence. Use the metrics for fluency: about 120-150 words per minute and few long pauses is fluent.
- "next_question": one short natural follow-up question a colleague would ask next, in English.
- If you are not sure a phrase sounds natural, say so in "why" instead of presenting a guess as a rule.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['corrections', 'better', 'native', 'phrases', 'levels', 'next_question'],
  properties: {
    corrections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['original', 'fixed', 'why', 'type'],
        properties: {
          original: { type: 'string' },
          fixed: { type: 'string' },
          why: { type: 'string' },
          type: { type: 'string', enum: ['article', 'preposition', 'tense', 'grammar', 'word_order', 'vocabulary', 'collocation', 'other'] },
        },
      },
    },
    better: { type: 'string' },
    native: { type: 'string' },
    phrases: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['en', 'ru'],
        properties: { en: { type: 'string' }, ru: { type: 'string' } },
      },
    },
    levels: {
      type: 'object',
      additionalProperties: false,
      required: ['grammar', 'vocabulary', 'fluency', 'coherence'],
      properties: {
        grammar: { type: 'string' },
        vocabulary: { type: 'string' },
        fluency: { type: 'string' },
        coherence: { type: 'string' },
      },
    },
    next_question: { type: 'string' },
  },
};

function cors(env, origin) {
  const allowed = origin === env.ALLOWED_ORIGIN || /^http:\/\/localhost(:\d+)?$/.test(origin || '');
  return {
    'Access-Control-Allow-Origin': allowed ? origin : env.ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-App-Key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

// Speech to text with Whisper large-v3-turbo on Groq. The app sends the raw recording.
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
const UNSURE_LOGPROB = -0.5;
const FILLER_PROMPT = 'Umm, let me think, like, hmm... Okay, uh, here is what I am, um, thinking.';
async function transcribe(request, env, headers) {
  if (!env.GROQ_API_KEY) return json({ error: 'no_groq_key' }, 501, headers);
  const type = request.headers.get('Content-Type') || 'audio/mp4';
  const audio = await request.arrayBuffer();
  if (!audio.byteLength) return json({ error: 'empty_audio' }, 400, headers);
  if (audio.byteLength > MAX_AUDIO_BYTES) return json({ error: 'audio_too_large' }, 413, headers);
  const ext = type.includes('webm') ? 'webm' : type.includes('wav') ? 'wav' : 'm4a';
  const form = new FormData();
  form.append('file', new Blob([audio], { type }), 'speech.' + ext);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('language', 'en');
  // Optional context from the app (the colleague's last line, her learning phrases) helps Whisper with work terms.
  const ctx = (new URL(request.url).searchParams.get('ctx') || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  form.append('prompt', ctx ? `${ctx} ${FILLER_PROMPT}` : FILLER_PROMPT);
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.GROQ_API_KEY },
    body: form,
  });
  if (!res.ok) return json({ error: 'groq_error', status: res.status, message: (await res.text()).slice(0, 300) }, 502, headers);
  const data = await res.json();
  // Parts Whisper was not sure about: the coach must not blame her for possible mishearings there.
  const unsure = (data.segments || [])
    .filter((x) => x.avg_logprob < UNSURE_LOGPROB && String(x.text || '').trim())
    .map((x) => String(x.text).trim());
  return json({ text: String(data.text || '').trim(), unsure }, 200, headers);
}

// Ask Claude Haiku for JSON that matches a schema.
// Haiku 5.5 thinks before answering, and thinking counts toward max_tokens, so the cap must be roomy.
// Streaming keeps a large cap safe from request timeouts. If a long answer still runs out of room,
// try once more with less thinking instead of failing.
async function askClaude(env, system, content, schema, maxTokens = 32000, effort = 'low') {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const response = await client.messages.stream({
    model: MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content }],
    output_config: { effort, format: { type: 'json_schema', schema } },
  }).finalMessage();
  if (response.stop_reason === 'refusal') throw Object.assign(new Error('refusal'), { code: 'refusal' });
  const text = response.content.find((x) => x.type === 'text')?.text;
  if (!text || response.stop_reason === 'max_tokens') {
    if (effort !== 'low') return askClaude(env, system, content, schema, maxTokens, 'low');
    throw Object.assign(new Error('no_output'), { code: 'no_output', stop: response.stop_reason });
  }
  return JSON.parse(text);
}

function apiError(error, headers) {
  if (error.code === 'refusal') return json({ error: 'refusal' }, 422, headers);
  if (error.code === 'no_output') return json({ error: 'no_output', detail: error.stop }, 502, headers);
  if (error instanceof Anthropic.AuthenticationError) return json({ error: 'bad_api_key' }, 502, headers);
  if (error instanceof Anthropic.RateLimitError) return json({ error: 'rate_limited' }, 429, headers);
  if (error instanceof Anthropic.APIError) return json({ error: 'api_error', status: error.status, message: error.message }, 502, headers);
  if (error instanceof SyntaxError) return json({ error: 'bad_model_json' }, 502, headers);
  return json({ error: 'server_error' }, 500, headers);
}

const WHO = { them: 'Colleague', me: 'Alina', coach: 'Coach', hint: 'Hint', legend: 'Backstory (known to both)' };
function historyText(history, persona) {
  return (Array.isArray(history) ? history.slice(-40) : [])
    .map((m) => `${m.who === 'them' ? persona || WHO.them : WHO[m.who] || 'Note'}: ${String(m.text || '').slice(0, 2000)}`)
    .join('\n');
}

// Attached mockup: a picture or a PDF.
function imageBlock(img) {
  if (!img || !img.data || img.data.length > 6_000_000) return null;
  if (img.media_type === 'application/pdf') return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: img.data } };
  if (!/^image\/(png|jpeg|gif|webp)$/.test(img.media_type || '')) return null;
  return { type: 'image', source: { type: 'base64', media_type: img.media_type, data: img.data } };
}

// One step of the conversation: first line, answer analysis + next line, retelling, or hint.
export async function turn(body, env, headers) {
  const kind = ['start', 'answer', 'retell', 'hint'].includes(body.kind) ? body.kind : 'answer';
  if ((kind === 'answer' || kind === 'retell') && !String(body.transcript || '').trim()) return json({ error: 'empty_transcript' }, 400, headers);
  const persona = body.scenario?.persona;
  const hist = historyText(body.history, persona);
  const content = [];
  const img = imageBlock(body.material?.image);
  if (img) content.push(img);
  const withHistory = (task) => [...content, { type: 'text', text: (hist ? `Conversation so far:\n${hist}\n\n` : '') + task }];
  try {
    if (kind === 'start' || kind === 'hint') return json(await askClaude(env, turnPrompt(body), withHistory(turnTask({ ...body, kind })), SCHEMAS[kind]), 200, headers);
    // The colleague's reply and the coach's check run in parallel. The check thinks harder and then re-reads its own corrected version.
    const b = { ...body, kind };
    const [persona, review] = await Promise.all([
      askClaude(env, turnPrompt(body), withHistory(replyTask(b)), SCHEMAS.reply),
      (async () => {
        const first = await askClaude(env, reviewPrompt(body), withHistory(turnTask(b)), SCHEMAS[kind], 32000, 'medium');
        try {
          const proof = await askClaude(env, reviewPrompt(body), [{ type: 'text', text: proofTask(b, first) }], SCHEMAS.proof);
          const kept = new Set(proof.corrections.map((c) => c.original.toLowerCase()));
          const frequent = first.frequent && kept.has(String(first.frequent.original).toLowerCase()) ? first.frequent : null;
          return { ...first, marked: proof.marked, corrections: proof.corrections, ...(kind === 'answer' ? { frequent, offer_retell: first.offer_retell && !!frequent } : {}) };
        } catch {
          return first; // the second pass is a bonus; keep the first check if it fails
        }
      })(),
    ]);
    return json({ ...review, reply: persona.reply }, 200, headers);
  } catch (error) {
    return apiError(error, headers);
  }
}

async function summary(body, env, headers) {
  const items = Array.isArray(body.items) ? body.items.slice(-80) : [];
  if (!items.some((m) => m.who === 'me')) return json({ error: 'empty_conversation' }, 400, headers);
  const lines = items.map((m) => {
    let line = `${m.who === 'me' ? 'Alina' : body.persona || 'Colleague'}: ${String(m.text || '').slice(0, 2000)}`;
    for (const c of m.corrections || []) line += `\n  correction [${c.topic}, ${c.severity}]: "${c.original}" -> "${c.fixed}"`;
    return line;
  });
  const text = `Situation: ${String(body.title || 'Free talk').slice(0, 200)}\n\nConversation:\n${lines.join('\n')}`;
  try {
    return json(await askClaude(env, summaryPrompt(), [{ type: 'text', text }], SUMMARY_SCHEMA), 200, headers);
  } catch (error) {
    return apiError(error, headers);
  }
}

async function storage(path, body, env, headers) {
  if (!env.STORE) return json({ error: 'no_store' }, 501, headers);
  const store = env.STORE.get(env.STORE.idFromName('main'));
  const id = String(body.id || '').replace(/[^\w-]/g, '').slice(0, 64);
  try {
    if (path === '/state/get') return json(await store.getState(), 200, headers);
    if (path === '/state/put') {
      if (!body.data || typeof body.data !== 'object') return json({ error: 'bad_state' }, 400, headers);
      const out = await store.putState(Number(body.baseRev) || 0, body.data);
      return json(out, out.conflict ? 409 : 200, headers);
    }
    if (!id) return json({ error: 'bad_id' }, 400, headers);
    if (path === '/job/get') return json(await store.getJob(id), 200, headers);
    if (path === '/file/put') return json(await store.putFile(id, String(body.dataUrl || '')), 200, headers);
    if (path === '/file/get') return json(await store.getFile(id), 200, headers);
    if (path === '/file/del') return json(await store.delFile(id), 200, headers);
  } catch (e) {
    return json({ error: 'store_error', message: String(e.message || e).slice(0, 200) }, 500, headers);
  }
  return json({ error: 'not_found' }, 404, headers);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = cors(env, origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    const url = new URL(request.url);
    if (request.method !== 'POST' || !['/analyze', '/transcribe', '/turn', '/summary', '/ping', '/state/get', '/state/put', '/file/put', '/file/get', '/file/del', '/job/get'].includes(url.pathname)) return json({ error: 'not_found' }, 404, headers);
    if (!env.APP_KEY || request.headers.get('X-App-Key') !== env.APP_KEY) return json({ error: 'unauthorized' }, 401, headers);
    if (url.pathname === '/ping') return json({ ok: true, groq: !!env.GROQ_API_KEY, store: !!env.STORE }, 200, headers);
    if (url.pathname === '/transcribe') return transcribe(request, env, headers);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400, headers); }
    if (url.pathname.startsWith('/state/') || url.pathname.startsWith('/file/') || url.pathname === '/job/get') return storage(url.pathname, body, env, headers);
    // An answer check with a job id runs in the background (see Store.alarm); the app polls /job/get.
    if (url.pathname === '/turn' && body.job && env.STORE && (body.kind === 'answer' || body.kind === 'retell')) {
      const id = String(body.job).replace(/[^\w-]/g, '').slice(0, 64);
      const store = env.STORE.get(env.STORE.idFromName('main'));
      try { return json({ job: id, ...(await store.startJob(id, body)) }, 202, headers); }
      catch (e) { return json({ error: 'store_error', message: String(e.message || e).slice(0, 200) }, 500, headers); }
    }
    if (url.pathname === '/turn') return turn(body, env, headers);
    if (url.pathname === '/summary') return summary(body, env, headers);
    const transcript = String(body.transcript || '').trim().slice(0, MAX_TRANSCRIPT_CHARS);
    if (!transcript) return json({ error: 'empty_transcript' }, 400, headers);
    const m = body.metrics || {};
    const context = String(body.context || 'Free talk about work').slice(0, 500);

    const userText = `Context: ${context}
Metrics: speech ${Number(m.seconds) || 0} s, ${Number(m.wpm) || 0} words per minute, ${Number(m.pauses) || 0} pauses longer than 1 s (longest ${Number(m.longestPause) || 0} s).
Transcript:
"""${transcript}"""`;

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const response = await client.messages.create({
        model: MODEL,
        max_tokens: 4000,
        system: SYSTEM,
        messages: [{ role: 'user', content: userText }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      });
      if (response.stop_reason === 'refusal') return json({ error: 'refusal' }, 422, headers);
      const text = response.content.find((b) => b.type === 'text')?.text;
      if (!text) return json({ error: 'no_output', stop_reason: response.stop_reason }, 502, headers);
      return json({ analysis: JSON.parse(text), usage: response.usage }, 200, headers);
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) return json({ error: 'bad_api_key' }, 502, headers);
      if (error instanceof Anthropic.RateLimitError) return json({ error: 'rate_limited' }, 429, headers);
      if (error instanceof Anthropic.APIError) return json({ error: 'api_error', status: error.status, message: error.message }, 502, headers);
      if (error instanceof SyntaxError) return json({ error: 'bad_model_json' }, 502, headers);
      return json({ error: 'server_error' }, 500, headers);
    }
  },
};
