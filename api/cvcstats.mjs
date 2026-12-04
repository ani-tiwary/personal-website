import { formatMatch } from '../lib/cvcstats-match.mjs';
import { MatchError } from '../cvcstats/scoreboard.mjs';

export const config = { runtime: 'edge' };

const headers = {
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
};

export default async function handleCvcStats(request) {
    if (request.method !== 'POST') {
        return Response.json({ error: 'Submit a match link and round score.' }, {
            status: 405,
            headers: { ...headers, Allow: 'POST' },
        });
    }

    try {
        if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json') ||
            Number(request.headers.get('Content-Length')) > 1024) {
            throw new MatchError('Enter a match link and round score.', 400);
        }
        const fields = await request.json().catch(() => null);
        if (typeof fields?.link !== 'string' || fields.link.length > 350 ||
            typeof fields?.score !== 'string' || fields.score.length > 30) {
            throw new MatchError('Enter a match link and round score.', 400);
        }
        const output = await formatMatch(fields.link, fields.score);
        return Response.json({ output }, { headers });
    } catch (error) {
        const message = error instanceof MatchError ? error.message : 'Could not format the match.';
        const status = error instanceof MatchError ? error.status : 500;
        return Response.json({ error: message }, { status, headers });
    }
}
