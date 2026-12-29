/**
 * The Android app's link to the desktop Ultron.
 *
 * Synced: the PC answered at the saved Tailscale address with the pairing key,
 * so the phone uses the PC's brain, tools, voice and shared history.
 * Standalone: no PC in reach, so the phone talks to a cloud model with the
 * user's own key, speaks with Android's voice, and queues chat lines to upload
 * to the PC's history on the next sync.
 *
 * On the PC (browser HUD or desktop app) none of this applies: hub() is '' and
 * every call stays same-origin, exactly as before.
 */
import { invoke } from '@tauri-apps/api/core';
import { authHeaders, isTauri } from './api';

export type PhoneLink = {
  address: string; // https://my-pc.tail1234.ts.net (from Settings on the PC)
  key: string; // pairing key shown on the PC
  cloudBase: string; // OpenAI-compatible endpoint for standalone mode
  cloudKey: string;
  cloudModel: string;
};

const LINK = 'ultron.phone';
const QUEUE = 'ultron.phone.queue';
const DEFAULTS: PhoneLink = {
  address: '',
  key: '',
  cloudBase: 'https://openrouter.ai/api/v1',
  cloudKey: '',
  cloudModel: 'google/gemini-2.5-flash',
};

export const onPhone = (): boolean => isTauri() && /Android/i.test(navigator.userAgent);

export function loadLink(): PhoneLink {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(LINK) || '{}') };
  } catch {
    return DEFAULTS;
  }
}

export function saveLink(l: PhoneLink): void {
  localStorage.setItem(LINK, JSON.stringify({ ...l, address: l.address.trim().replace(/\/+$/, '') }));
}

let synced = false;
export const isSynced = (): boolean => !onPhone() || synced;

/** Prefix for Ultron API calls: '' on the PC, the PC's address on a synced phone. */
export const hub = (): string => (onPhone() && synced ? loadLink().address : '');

/** Is the PC reachable right now? Updates hub(). On sync, uploads queued chat. */
export async function checkLink(): Promise<boolean> {
  if (!onPhone()) return true;
  const { address, key } = loadLink();
  let ok = false;
  if (address && key) {
    try {
      const r = await fetch(`${address}/v1/ultron/phone`, {
        headers: { 'X-Ultron-Phone': key },
        signal: AbortSignal.timeout(3000),
      });
      ok = r.ok;
    } catch {
      ok = false;
    }
  }
  const was = synced;
  synced = ok;
  if (ok && !was) await flushQueue();
  return ok;
}

// ------------------------------------------------------------- shared history
export type HistoryEntry = { id: string; ts: number; role: 'user' | 'ultron'; text: string; from?: string; session?: string };
export type HistorySession = { id: string; started_at: number; updated_at: number; count: number; preview: string };

const SESSION_KEY = 'ultron.session';

/** Token of the current conversation, or '' when none was chosen yet. */
export function savedHistorySession(): string {
  try {
    return localStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}

/** Token of the conversation new turns belong to. */
export function currentHistorySession(): string {
  const saved = savedHistorySession();
  return saved || newHistorySession();
}

/** Start a new conversation token (old ones stay in the history list). */
export function newHistorySession(): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const id = `s-${rand}`;
  setHistorySession(id);
  return id;
}

export function setHistorySession(id: string): void {
  try {
    localStorage.setItem(SESSION_KEY, id);
  } catch { /* private mode */ }
}

function readQueue(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE) || '[]');
  } catch {
    return [];
  }
}

async function postHistory(entries: HistoryEntry[], headers: Record<string, string>): Promise<boolean> {
  try {
    const r = await fetch(`${hub()}/v1/ultron/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ entries }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

async function flushQueue(): Promise<void> {
  const q = readQueue();
  if (q.length && (await postHistory(q, authHeaders()))) localStorage.removeItem(QUEUE);
}

/** Store one exchange in the shared history (or queue it until the PC is back). */
export async function logTurn(user: string, reply: string): Promise<void> {
  const ts = Date.now() / 1000;
  const from = onPhone() ? 'phone' : 'pc';
  const session = currentHistorySession();
  const id = () => `${from}-${crypto.randomUUID()}`;
  const entries: HistoryEntry[] = [
    { id: id(), ts, role: 'user', text: user, from, session },
    { id: id(), ts: ts + 0.001, role: 'ultron', text: reply, from, session },
  ];
  if (isSynced() && (await postHistory(entries, authHeaders()))) return;
  if (onPhone()) localStorage.setItem(QUEUE, JSON.stringify([...readQueue(), ...entries].slice(-400)));
}

export async function fetchHistory(limit = 30): Promise<HistoryEntry[]> {
  if (!isSynced()) return readQueue().slice(-limit);
  try {
    const r = await fetch(`${hub()}/v1/ultron/history?limit=${limit}`, { headers: authHeaders() });
    return r.ok ? ((await r.json()).entries as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

/** Old conversations stored on the PC, newest first. */
export async function fetchHistorySessions(limit = 30): Promise<HistorySession[]> {
  if (!isSynced()) return [];
  const r = await fetch(`${hub()}/v1/ultron/history/sessions?limit=${limit}`, { headers: authHeaders() });
  if (!r.ok) throw new Error(`histórico ${r.status}`);
  const d = (await r.json()) as { sessions?: HistorySession[] };
  return d.sessions ?? [];
}

/** One old conversation's messages (oldest first). */
export async function fetchSessionHistory(sessionId: string, limit = 500): Promise<HistoryEntry[]> {
  if (!isSynced()) return [];
  const r = await fetch(
    `${hub()}/v1/ultron/history/sessions/${encodeURIComponent(sessionId)}?limit=${limit}`,
    { headers: authHeaders() },
  );
  if (!r.ok) throw new Error(`sessão ${r.status}`);
  const d = (await r.json()) as { entries?: HistoryEntry[] };
  return d.entries ?? [];
}

export async function deleteHistorySession(sessionId: string): Promise<void> {
  if (!isSynced()) throw new Error('sem PC vinculado');
  const r = await fetch(`${hub()}/v1/ultron/history/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(`apagar ${r.status}`);
}

export async function clearHistory(): Promise<void> {
  if (!isSynced()) throw new Error('sem PC vinculado');
  const r = await fetch(`${hub()}/v1/ultron/history`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!r.ok) throw new Error(`limpar ${r.status}`);
}

// ------------------------------------------------- Android speech in and out
// Android's WebView has no Web Speech API, so the app's VoicePlugin (Kotlin)
// uses the phone's own recognizer and text-to-speech.

/** Listen for one sentence. Resolves '' on silence or no match. */
export async function listenOnce(lang: string): Promise<string> {
  const r = await invoke<{ text?: string }>('plugin:ultronvoice|listen', { lang });
  return r?.text ?? '';
}

export async function speakNative(text: string, lang: string): Promise<void> {
  await invoke('plugin:ultronvoice|speak', { text, lang });
}

export function stopNative(): void {
  void invoke('plugin:ultronvoice|stop').catch(() => undefined);
}
