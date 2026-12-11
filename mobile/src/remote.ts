export type Mode = 'sleep' | 'shutdown';

export type Action = 'play-pause' | 'vol-up' | 'vol-down' | 'mute' | 'skip' | 'sleep' | 'shutdown' | 'cancel';

export type State = {
    ok: boolean;
    timer: { mode: Mode; endsAt: string } | null;
};

export type Problem = 'offline' | 'wrong-pin' | 'throttled' | 'server' | 'bad-address';

export class RemoteError extends Error {
    constructor(
        readonly problem: Problem,
        message: string,
    ) {
        super(message);
    }
}

export type Connection = { address: string; pin: string };

export const DEFAULT_PORT = 8000;
export const TIMER_CHOICES = [15, 30, 45, 60, 90] as const;

const TIMEOUT_MS = 5000;

/**
 * Turns what the user typed ("192.168.0.12", "192.168.0.12:8000/remote", "http://pc.local:9000")
 * into the server's base URL, or null when it isn't a usable address.
 */
export function normalizeAddress(input: string): string | null {
    let value = input.trim();
    if (value === '') return null;

    if (!/^https?:\/\//i.test(value)) value = `http://${value}`;

    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return null;
    }

    if (url.hostname === '') return null;

    const port = url.port === '' && url.protocol === 'http:' ? `:${DEFAULT_PORT}` : url.port ? `:${url.port}` : '';

    return `${url.protocol}//${url.hostname}${port}`;
}

export function statusPath(): string {
    return '/remote/status';
}

export function actionPath(action: Action): string {
    return `/remote/${action}`;
}

export function timerPath(mode: Mode, minutes: number): string {
    return `/remote/timer/${mode}/${minutes}`;
}

export async function request(
    connection: Connection,
    method: 'GET' | 'POST',
    path: string,
    fetcher: typeof fetch = fetch,
): Promise<{ state: State; serverTime: number | null }> {
    const base = normalizeAddress(connection.address);
    if (base === null) throw new RemoteError('bad-address', 'Check the PC address in settings.');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    let response: Response;
    try {
        response = await fetcher(base + path, {
            method,
            headers: { 'X-Pin': connection.pin, Accept: 'application/json' },
            signal: controller.signal,
        });
    } catch {
        throw new RemoteError('offline', 'PC is offline.');
    } finally {
        clearTimeout(timeout);
    }

    if (response.status === 401) throw new RemoteError('wrong-pin', 'Wrong PIN.');
    if (response.status === 429) throw new RemoteError('throttled', 'Too many wrong PINs. Wait a minute.');
    if (!response.ok) throw new RemoteError('server', `Something went wrong (${response.status}).`);

    const date = Date.parse(response.headers.get('Date') ?? '');

    return { state: (await response.json()) as State, serverTime: Number.isNaN(date) ? null : date };
}

/** Formats the time left as mm:ss, or h:mm:ss from an hour up. */
export function formatRemaining(ms: number): string {
    const total = Math.ceil(Math.max(0, ms) / 1000);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');

    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export const actionMessages: Record<Action, string> = {
    'play-pause': 'Play / Pause',
    'vol-up': 'Volume up',
    'vol-down': 'Volume down',
    mute: 'Mute toggled',
    skip: 'Skipping intro',
    sleep: 'Going to sleep',
    shutdown: 'Shutting down in 10s. Tap Cancel to stop it.',
    cancel: 'Cancelled',
};
