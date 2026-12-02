import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backoff, ChatSession, MAX_RETRIES } from '../../src/store/session.ts';
import { ChatError, Listeners, type CloseReason, type Transport, type TransportState } from '../../src/protocol/transport.ts';
import type { ChatEvent } from '../../src/protocol/events.ts';
import { LOCAL_GATEWAY } from '../../src/store/servers.ts';

/** A scripted transport: each instance's behaviour comes from the test. */
class FakeTransport implements Transport {
  readonly kind = 'openbnet' as const;
  state: TransportState = 'idle';
  readonly events = new Listeners<ChatEvent>();
  readonly closes = new Listeners<CloseReason>();
  readonly said: string[] = [];
  readonly joined: string[] = [];
  closedByUs = false;
  connectResult: ChatError | null = null;
  loginResult: ChatError | string = 'Jaina';
  async connect() {
    if (this.connectResult) {
      this.state = 'closed';
      throw this.connectResult;
    }
    this.state = 'connected';
  }
  async login() {
    if (typeof this.loginResult !== 'string') throw this.loginResult;
    this.state = 'ready';
    return this.loginResult;
  }
  join(channel: string) {
    this.joined.push(channel);
  }
  say(text: string) {
    this.said.push(text);
  }
  close() {
    this.closedByUs = true;
    this.state = 'closed';
    this.closes.emit({ kind: 'clean' });
  }
  onEvent(l: (e: ChatEvent) => void) {
    return this.events.add(l);
  }
  onClose(l: (r: CloseReason) => void) {
    return this.closes.add(l);
  }
  drop(kind: CloseReason['kind'], detail?: string) {
    this.state = 'closed';
    this.closes.emit(detail ? { kind, detail } : { kind });
  }
}

let made: FakeTransport[];
let next: (t: FakeTransport) => void;
let session: ChatSession;

beforeEach(() => {
  vi.useFakeTimers();
  made = [];
  next = () => {};
  session = new ChatSession({
    createTransport: () => {
      const t = new FakeTransport();
      next(t);
      made.push(t);
      return t;
    },
    random: () => 1,
  });
});
afterEach(() => vi.useRealTimers());

async function chatting() {
  await session.connect(LOCAL_GATEWAY);
  await session.login('jaina', 'pw', 'War2BNE');
  made[0]!.events.emit({ type: 'channel', channel: 'War2BNE-1' });
}

describe('ChatSession', () => {
  it('logs in and joins the channel', async () => {
    await chatting();
    expect(session.status.phase).toBe('chatting');
    expect(made[0]!.joined).toEqual(['War2BNE']);
    expect(session.name).toBe('Jaina');
    expect(session.lastChannel).toBe('War2BNE-1');
  });

  it('reconnects after a network drop and rejoins the channel', async () => {
    await chatting();
    made[0]!.drop('network');
    expect(session.status).toMatchObject({ phase: 'reconnecting', attempt: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(made).toHaveLength(2);
    expect(made[1]!.joined).toEqual(['War2BNE-1']);
    expect(session.status.phase).toBe('chatting');
  });

  it('stops after 3 failed tries and asks', async () => {
    await chatting();
    next = (t) => (t.connectResult = new ChatError('unreachable'));
    made[0]!.drop('network');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(made).toHaveLength(1 + MAX_RETRIES);
    expect(session.status).toMatchObject({ phase: 'ended', canRetry: true });
    next = () => {};
    session.retry();
    await vi.advanceTimersByTimeAsync(1000);
    expect(session.status.phase).toBe('chatting');
  });

  it('never reconnects after a server close or logged_in_elsewhere', async () => {
    await chatting();
    made[0]!.drop('server', 'logged_in_elsewhere');
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(made).toHaveLength(1);
    expect(session.status).toMatchObject({ phase: 'ended', canRetry: false });
    expect(session.status.message).toMatch(/logged in elsewhere \(your game\?\)/);
  });

  it('stops reconnecting when the reconnect login is refused (game online on PvPGN)', async () => {
    await chatting();
    next = (t) => (t.loginResult = new ChatError('already_logged_in'));
    made[0]!.drop('network');
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(made).toHaveLength(2);
    expect(session.status).toMatchObject({ phase: 'ended', canRetry: false });
  });

  it('a server close while reconnecting is final, and forgets the password', async () => {
    await chatting();
    next = (t) => (t.connectResult = new ChatError('server_closed'));
    made[0]!.drop('network');
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(made).toHaveLength(2);
    expect(session.status).toMatchObject({ phase: 'ended', canRetry: false });
    session.retry();
    expect(session.status.phase).toBe('ended');
  });

  it('logout closes the socket, forgets the password and stops all timers', async () => {
    await chatting();
    made[0]!.drop('network');
    session.logout();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(made).toHaveLength(1);
    expect(session.status.phase).toBe('idle');
    session.retry();
    expect(session.status.phase).toBe('idle');
  });

  it('log out to play: nothing reconnects for 5 minutes', async () => {
    await chatting();
    session.logout();
    expect(made[0]!.closedByUs).toBe(true);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(made).toHaveLength(1);
  });

  it('nudge retries at once while waiting', async () => {
    await chatting();
    made[0]!.drop('network');
    session.nudge();
    await vi.advanceTimersByTimeAsync(0);
    expect(made).toHaveLength(2);
  });

  it('connects again if the socket closed while the player was on the login screen', async () => {
    await session.connect(LOCAL_GATEWAY);
    made[0]!.drop('server');
    expect(session.status.phase).toBe('idle');
    await session.login('jaina', 'pw', 'War2BNE');
    expect(made).toHaveLength(2);
    expect(session.status.phase).toBe('chatting');
  });

  it('keeps the connection after a wrong password, for another try', async () => {
    next = (t) => (t.loginResult = new ChatError('wrong_name_or_password'));
    await session.connect(LOCAL_GATEWAY);
    await expect(session.login('jaina', 'bad', 'War2BNE')).rejects.toEqual(new ChatError('wrong_name_or_password'));
    expect(session.status.phase).toBe('connected');
  });

  it('sends input through the command rules', async () => {
    await chatting();
    session.say('/r hi');
    expect(made[0]!.said).toEqual([]);
    expect(session.chat.log.at(-1)?.kind).toBe('error');
    made[0]!.events.emit({ type: 'whisper', name: 'Thrall', text: 'yo' });
    session.say('/r hi');
    session.whisper('Arthas', 'hello');
    expect(made[0]!.said).toEqual(['/w Thrall hi', '/w Arthas hello']);
  });

  it('backs off from 1 s to 30 s with jitter', () => {
    expect(backoff(1, () => 1)).toBe(1000);
    expect(backoff(2, () => 0)).toBe(1000);
    expect(backoff(10, () => 1)).toBe(30_000);
  });
});
