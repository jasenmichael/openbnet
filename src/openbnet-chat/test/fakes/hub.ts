// A tiny in-memory chat server for tests: accounts, sessions, channels. It follows openbnet-server's rules
// (newest login wins) unless `refuseSecondLogin` is set, which follows PvPGN's.

export interface HubEvent {
  type: string;
  name?: string;
  flags?: number;
  product?: string;
  text?: string;
  channel?: string;
}

export interface Session {
  name: string;
  product: string;
  channel: string | null;
  flags: number;
  send(event: HubEvent): void;
  /** Ends the session from the server side. */
  kick(reason: string): void;
}

export interface HubOptions {
  accounts?: Record<string, string>;
  refuseSecondLogin?: boolean;
  /** Accounts that may use the bot protocol. Empty means none; '*' means all. */
  botAccess?: string[];
  allowSignup?: boolean;
}

export class Hub {
  readonly accounts = new Map<string, { name: string; password: string }>();
  readonly sessions = new Set<Session>();
  readonly options: HubOptions;

  constructor(options: HubOptions = {}) {
    this.options = options;
    for (const [name, password] of Object.entries(options.accounts ?? {})) this.addAccount(name, password);
  }

  addAccount(name: string, password: string): 'ok' | 'taken' | 'invalid' {
    if (!/^[A-Za-z0-9_\-[\].]{2,15}$/.test(name)) return 'invalid';
    if (this.accounts.has(name.toLowerCase())) return 'taken';
    this.accounts.set(name.toLowerCase(), { name, password: password.toLowerCase() });
    return 'ok';
  }

  check(name: string, password: string): string | null {
    const account = this.accounts.get(name.toLowerCase());
    return account && account.password === password.toLowerCase() ? account.name : null;
  }

  online(name: string): Session | undefined {
    return [...this.sessions].find((s) => s.name.toLowerCase() === name.toLowerCase());
  }

  /** Returns the account's real name, or why the login failed. */
  logIn(session: Session, name: string, password: string): string | { problem: string } {
    const real = this.check(name, password);
    if (!real) return { problem: 'wrong_name_or_password' };
    const older = this.online(real);
    if (older) {
      if (this.options.refuseSecondLogin) return { problem: 'already_logged_in' };
      this.leave(older);
      this.sessions.delete(older);
      older.kick('logged_in_elsewhere');
    }
    session.name = real;
    this.sessions.add(session);
    return real;
  }

  logOut(session: Session): void {
    if (!this.sessions.has(session)) return;
    this.leave(session);
    this.sessions.delete(session);
  }

  channels(): { name: string; users: number }[] {
    const counts = new Map<string, number>();
    for (const s of this.sessions) if (s.channel) counts.set(s.channel, (counts.get(s.channel) ?? 0) + 1);
    return [...counts].map(([name, users]) => ({ name, users }));
  }

  private inChannel(channel: string): Session[] {
    return [...this.sessions].filter((s) => s.channel?.toLowerCase() === channel.toLowerCase());
  }

  private person(s: Session, type: string): HubEvent {
    return { type, name: s.name, flags: s.flags, product: s.product };
  }

  leave(session: Session): void {
    const channel = session.channel;
    if (!channel) return;
    session.channel = null;
    for (const other of this.inChannel(channel)) other.send(this.person(session, 'leave'));
  }

  join(session: Session, requested: string): void {
    if (requested === '' || requested.length > 31) return session.send({ type: 'problem', text: 'bad_channel' });
    // Like openbnet's [[channel]] alias: "War2BNE" is "War2BNE-1".
    const channel = requested.toLowerCase() === 'war2bne' ? 'War2BNE-1' : requested;
    this.leave(session);
    const others = this.inChannel(channel);
    session.channel = others[0]?.channel ?? channel;
    session.flags = others.length === 0 ? session.flags | 0x02 : session.flags & ~0x02;
    session.send({ type: 'channel', channel: session.channel });
    for (const other of others) session.send(this.person(other, 'user'));
    session.send(this.person(session, 'user'));
    session.send({ type: 'entered', channel: session.channel });
    for (const other of others) other.send(this.person(session, 'join'));
  }

  say(session: Session, text: string): void {
    const [command = '', ...rest] = text.split(' ');
    const arg = rest.join(' ');
    switch (command.toLowerCase()) {
      case '/join':
      case '/j':
        return this.join(session, arg);
      case '/w':
      case '/m':
      case '/msg':
      case '/whisper': {
        const [to = '', ...words] = arg.split(' ');
        const target = this.online(to);
        if (!target) return session.send({ type: 'error', text: 'That user is not logged on.' });
        target.send({ type: 'whisper', name: session.name, text: words.join(' ') });
        return session.send({ type: 'whisper_sent', name: target.name, text: words.join(' ') });
      }
      case '/me':
      case '/emote':
        for (const s of session.channel ? this.inChannel(session.channel) : [])
          s.send({ type: 'emote', name: session.name, text: arg });
        return;
      case '/broadcast-test':
        for (const s of this.sessions) s.send({ type: 'broadcast', text: arg });
        return;
      case '/flood-test':
        for (let i = 0; i < Number(arg); i++) session.send({ type: 'info', text: `line ${i}` });
        return;
      default:
        if (text.startsWith('/')) return session.send({ type: 'error', text: 'Unknown command.' });
        for (const s of session.channel ? this.inChannel(session.channel) : [])
          if (s !== session) s.send({ type: 'talk', name: session.name, text });
    }
  }
}
