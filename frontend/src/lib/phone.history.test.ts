import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Old conversations (history sessions) in the shared phone/PC history.
// The helpers are pure enough to test under node with a localStorage stub.

class MemoryStorage {
  private store = new Map<string, string>();
  getItem(k: string): string | null {
    return this.store.has(k) ? (this.store.get(k) as string) : null;
  }
  setItem(k: string, v: string): void {
    this.store.set(k, String(v));
  }
  removeItem(k: string): void {
    this.store.delete(k);
  }
  clear(): void {
    this.store.clear();
  }
}

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
  (globalThis as unknown as { localStorage: MemoryStorage }).localStorage =
    new MemoryStorage();
});

afterEach(() => {
  (globalThis as unknown as { localStorage?: MemoryStorage }).localStorage =
    undefined;
});

async function freshPhone() {
  return await import('./phone');
}

function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  } as Response;
}

describe('history session token', () => {
  it('starts empty and creates a stable token on demand', async () => {
    const { savedHistorySession, currentHistorySession, newHistorySession } =
      await freshPhone();
    expect(savedHistorySession()).toBe('');
    const first = currentHistorySession();
    expect(first).toMatch(/^s-/);
    expect(savedHistorySession()).toBe(first);
    expect(currentHistorySession()).toBe(first);

    const second = newHistorySession();
    expect(second).not.toBe(first);
    expect(savedHistorySession()).toBe(second);
  });
});

describe('history session API', () => {
  it('lists and fetches old conversations', async () => {
    const { fetchHistorySessions, fetchSessionHistory } = await freshPhone();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        sessions: [
          { id: 's-1', started_at: 1, updated_at: 2, count: 2, preview: 'oi' },
        ],
      }),
    );
    const sessions = await fetchHistorySessions(50);
    expect(sessions).toHaveLength(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/v1/ultron/history/sessions?limit=50',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 's/1',
        entries: [{ id: 'e1', ts: 1, role: 'user', text: 'oi' }],
      }),
    );
    const entries = await fetchSessionHistory('s/1', 20);
    expect(entries[0].text).toBe('oi');
    expect(fetchMock.mock.calls[1][0]).toBe(
      '/v1/ultron/history/sessions/s%2F1?limit=20',
    );
  });

  it('surfaces errors instead of pretending the list is empty', async () => {
    const { fetchHistorySessions } = await freshPhone();
    fetchMock.mockResolvedValueOnce(jsonResponse({}, false));
    await expect(fetchHistorySessions()).rejects.toThrow('histórico 500');
  });

  it('deletes one conversation or clears all', async () => {
    const { deleteHistorySession, clearHistory } = await freshPhone();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ deleted: 2 }))
      .mockResolvedValueOnce(jsonResponse({ deleted: 5 }));
    await deleteHistorySession('s-1');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'DELETE' });
    expect(fetchMock.mock.calls[0][0]).toBe(
      '/v1/ultron/history/sessions/s-1',
    );
    await clearHistory();
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'DELETE' });
    expect(fetchMock.mock.calls[1][0]).toBe('/v1/ultron/history');
  });

  it('tags logged turns with the current conversation token', async () => {
    const { logTurn } = await freshPhone();
    fetchMock.mockResolvedValueOnce(jsonResponse({ added: 2 }));
    await logTurn('pergunta', 'resposta');
    const init = fetchMock.mock.calls[0][1];
    const body = JSON.parse(String(init?.body)) as {
      entries: Array<{ role: string; session?: string }>;
    };
    expect(body.entries.map((e) => e.role)).toEqual(['user', 'ultron']);
    expect(body.entries[0].session).toMatch(/^s-/);
    expect(body.entries[1].session).toBe(body.entries[0].session);
  });
});
