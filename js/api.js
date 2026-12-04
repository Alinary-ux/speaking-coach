// Talking to our Cloudflare Worker: Groq transcription and Claude Haiku conversation.
import { server } from './data.js?v=202612032051';

export class ApiError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

async function call(path, body, type = 'application/json') {
  if (!server.ready) throw new ApiError('no_server');
  if (!navigator.onLine) throw new ApiError('offline');
  let res;
  try {
    res = await fetch(server.url + path, {
      method: 'POST',
      headers: { 'Content-Type': type, 'X-App-Key': server.key },
      body: type === 'application/json' ? JSON.stringify(body) : body,
    });
  } catch (err) {
    const e = new ApiError(navigator.onLine ? 'network' : 'offline'); e.detail = String(err?.message || '').slice(0, 120); throw e;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new ApiError(data.error || 'http_' + res.status, res.status); e.detail = [data.status, data.message, data.detail].filter(Boolean).join(' ').slice(0, 160); throw e; }
  return data;
}

// ctx: the colleague's last line and her practice phrases, a hint for the transcriber.
// Returns { text, unsure }: unsure = phrases the transcriber was not sure about.
export const transcribe = async (blob, ctx = '') => {
  const out = await call('/transcribe' + (ctx ? '?ctx=' + encodeURIComponent(ctx.slice(0, 500)) : ''), blob, blob.type || 'audio/mp4');
  return { text: out.text || '', unsure: Array.isArray(out.unsure) ? out.unsure : [] };
};
export const turn = (body) => call('/turn', body);
export const summarize = (body) => call('/summary', body);
export const ping = () => call('/ping', {});

export function errorText(e) {
  switch (e?.code) {
    case 'offline': return 'Нет интернета';
    case 'unauthorized': return 'Пароль приложения не совпадает с сервером. Проверь его в Профиле';
    case 'no_server': return 'Укажи адрес сервера и пароль в Профиле';
    case 'rate_limited': return 'Сервер занят, попробуй через минуту';
    case 'no_groq_key': return 'На сервере нет ключа Groq';
    default: return `Сервер не ответил (${[e?.code, e?.detail].filter(Boolean).join(': ') || 'нет связи'})`;
  }
}
