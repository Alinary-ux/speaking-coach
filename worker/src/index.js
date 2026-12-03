import Anthropic from '@anthropic-ai/sdk';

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
  form.append('prompt', FILLER_PROMPT);
  form.append('response_format', 'json');
  form.append('temperature', '0');
  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.GROQ_API_KEY },
    body: form,
  });
  if (!res.ok) return json({ error: 'groq_error', status: res.status, message: (await res.text()).slice(0, 300) }, 502, headers);
  const data = await res.json();
  return json({ text: String(data.text || '').trim() }, 200, headers);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = cors(env, origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    const url = new URL(request.url);
    if (request.method !== 'POST' || !['/analyze', '/transcribe'].includes(url.pathname)) return json({ error: 'not_found' }, 404, headers);
    if (!env.APP_KEY || request.headers.get('X-App-Key') !== env.APP_KEY) return json({ error: 'unauthorized' }, 401, headers);
    if (url.pathname === '/transcribe') return transcribe(request, env, headers);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400, headers); }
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
