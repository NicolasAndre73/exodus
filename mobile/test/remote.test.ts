import { formatRemaining, normalizeAddress, RemoteError, request, timerPath } from '../src/remote';

function respond(status: number, body: unknown, headers: Record<string, string> = {}): typeof fetch {
    return jest.fn(async () => new Response(JSON.stringify(body), { status, headers })) as unknown as typeof fetch;
}

describe('normalizeAddress', () => {
    it.each([
        ['192.168.0.12', 'http://192.168.0.12:8000'],
        ['  192.168.0.12  ', 'http://192.168.0.12:8000'],
        ['192.168.0.12:9000', 'http://192.168.0.12:9000'],
        ['192.168.0.12:8000/remote', 'http://192.168.0.12:8000'],
        ['http://pc.local', 'http://pc.local:8000'],
        ['https://pc.example.com', 'https://pc.example.com'],
    ])('turns %p into %p', (input, expected) => {
        expect(normalizeAddress(input)).toBe(expected);
    });

    it.each(['', '   ', 'http://', 'not a host at all'])('rejects %p', (input) => {
        expect(normalizeAddress(input)).toBeNull();
    });
});

describe('request', () => {
    const connection = { address: '192.168.0.12', pin: '1234' };

    it('sends the PIN and returns the state', async () => {
        const fetcher = respond(200, { ok: true, timer: null }, { Date: 'Fri, 11 Dec 2026 04:00:00 GMT' });

        const result = await request(connection, 'POST', '/remote/skip', fetcher);

        expect(result.state).toEqual({ ok: true, timer: null });
        expect(result.serverTime).toBe(Date.parse('Fri, 11 Dec 2026 04:00:00 GMT'));
        expect(fetcher).toHaveBeenCalledWith(
            'http://192.168.0.12:8000/remote/skip',
            expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ 'X-Pin': '1234' }) }),
        );
    });

    it.each([
        [401, 'wrong-pin'],
        [429, 'throttled'],
        [500, 'server'],
    ])('maps a %p to %p', async (status, problem) => {
        await expect(request(connection, 'GET', '/remote/status', respond(status, {}))).rejects.toMatchObject({
            problem,
        });
    });

    it('reports an unreachable PC as offline', async () => {
        const fetcher = jest.fn(async () => {
            throw new TypeError('Network request failed');
        }) as unknown as typeof fetch;

        await expect(request(connection, 'GET', '/remote/status', fetcher)).rejects.toMatchObject({
            problem: 'offline',
        });
    });

    it('refuses a bad address without calling the PC', async () => {
        const fetcher = respond(200, {});

        await expect(request({ address: '', pin: '1' }, 'GET', '/remote/status', fetcher)).rejects.toBeInstanceOf(
            RemoteError,
        );
        expect(fetcher).not.toHaveBeenCalled();
    });
});

describe('formatRemaining', () => {
    it.each([
        [0, '00:00'],
        [-5000, '00:00'],
        [1, '00:01'],
        [59_000, '00:59'],
        [45 * 60_000, '45:00'],
        [90 * 60_000, '1:30:00'],
    ])('formats %p ms as %p', (ms, expected) => {
        expect(formatRemaining(ms)).toBe(expected);
    });
});

it('builds the timer path', () => {
    expect(timerPath('shutdown', 45)).toBe('/remote/timer/shutdown/45');
});
