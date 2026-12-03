// Talking to our Cloudflare Worker: Groq transcription and Claude Haiku conversation.
import { server } from './data.js?v=202612032000';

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
  } catch {
    throw new ApiError(navigator.onLine ? 'network' : 'offline');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'http_' + res.status, res.status);
  return data;
}

export const transcribe = async (blob) => (await call('/transcribe', blob, blob.type || 'audio/mp4')).text || '';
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
    default: return 'Сервер не ответил';
  }
}
