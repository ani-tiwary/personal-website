import { formatScoreboard, matchUrl, parseScore, MatchError, missing } from '../cvcstats/scoreboard.mjs';

export async function formatMatch(link, score) {
    const url = matchUrl(link);
    const scores = parseScore(score);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
        const response = await fetch(url, {
            headers: { Accept: "text/html", "User-Agent": "CvC-Stats/1.0" },
            redirect: "manual",
            signal: controller.signal,
        });
        if (response.status === 404 || (response.status >= 300 && response.status < 400)) {
            throw new MatchError(missing, 404);
        }
        if (!response.ok)
            throw new MatchError("Hypixel returned HTTP " + response.status + ". Paste the scoreboard to continue.", 502);
        return formatScoreboard(await response.text(), scores);
    }
    catch (error) {
        if (error instanceof MatchError)
            throw error;
        if (controller.signal.aborted)
            throw new MatchError("Hypixel took too long to respond. Try again.", 504);
        throw new MatchError("Could not reach Hypixel. Try again.", 502);
    }
    finally {
        clearTimeout(timer);
    }
}
