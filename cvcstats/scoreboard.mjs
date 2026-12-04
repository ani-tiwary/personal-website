const usernames = /^[A-Za-z0-9_]{1,16}$/;
const gameHeading = /^Cops (?:and|vs\.?) Crims$/i;
export const missing = "No scoreboard found. Check that the match link still opens on Hypixel.";
export class MatchError extends Error {
    status;
    constructor(message, status = 422) {
        super(message);
        this.status = status;
    }
}
export function matchUrl(input) {
    const clean = input.trim().replace(/^<|>$/g, "").replace("\\:", ":").replace(/^(https?:\/\/)\s+/i, "$1");
    const match = /^(?:https?:\/\/)?stats\.hypixel\.net\/?\?id=([a-f0-9]{24}|[a-f0-9]{32})(?:#\S*)?$/i.exec(clean);
    if (!match)
        throw new MatchError("Enter a stats.hypixel.net match link.", 400);
    return "https://stats.hypixel.net/?id=" + match[1];
}
export function parseScore(input) {
    const match = /^([0-9]+)\s*[-–—:]\s*([0-9]+)$/.exec(input.trim());
    const winner = Number(match?.[1]);
    const loser = Number(match?.[2]);
    if (!Number.isSafeInteger(winner) || !Number.isSafeInteger(loser) || winner <= loser) {
        throw new MatchError("Enter the winning score first, for example 12-10.", 400);
    }
    return [winner, loser];
}
const entities = { amp: "&", apos: "'", quot: '"', nbsp: " ", lt: "<", gt: ">" };
function plainText(html) {
    return html.replace(/<[^>]*>/g, "")
        .replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, entity) => {
        const key = entity.toLowerCase();
        if (!key.startsWith("#"))
            return Object.hasOwn(entities, key) ? entities[key] : whole;
        const hex = key.startsWith("#x");
        const value = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
        return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : whole;
    }).replace(/\s+/g, " ").trim();
}
function readPlayers(html) {
    for (const [, table] of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi)) {
        const rows = Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi), ([, row]) => Array.from(row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi), ([, cell]) => plainText(cell)));
        const columns = ["player", "kills", "deaths"];
        const heading = rows.findIndex((row) => columns.every((name) => row.some((value) => value.toLowerCase() === name)));
        if (heading === -1)
            continue;
        const [nameIndex, killsIndex, deathsIndex] = columns.map((name) => rows[heading].findIndex((value) => value.toLowerCase() === name));
        const names = new Set();
        return rows.slice(heading + 1).map((row) => {
            const name = row[nameIndex] ?? "";
            const kills = row[killsIndex] ?? "";
            const deaths = row[deathsIndex] ?? "";
            const key = name.toLowerCase();
            if (!usernames.test(name) || names.has(key) || !/^\d+$/.test(kills) || !/^\d+$/.test(deaths) ||
                !Number.isSafeInteger(Number(kills)) || !Number.isSafeInteger(Number(deaths))) {
                throw new MatchError("A player row in the scoreboard could not be read.");
            }
            names.add(key);
            return { name, kills: Number(kills), deaths: Number(deaths) };
        });
    }
    throw new MatchError("The scoreboard is missing the player, kills or deaths columns.");
}
export function formatScoreboard(html, scores) {
    const game = /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(html)?.[1];
    if (!game)
        throw new MatchError(missing, 404);
    if (!gameHeading.test(plainText(game))) {
        throw new MatchError("The link must open a Cops and Crims match scoreboard.");
    }
    const map = plainText(/<h2\b[^>]*>\s*Map:\s*([\s\S]*?)<\/h2\s*>/i.exec(html)?.[1] ?? "");
    const winnersBlock = /<h2\b[^>]*>\s*Winners\s*<\/h2\s*>([\s\S]*?)(?=<br\s*\/?>\s*<br\b|<\/?div\b)/i.exec(html)?.[1] ?? "";
    const winners = winnersBlock.split(/<br\s*\/?>/i).map(plainText).filter(Boolean);
    const total = /\bPlayers:\s*(\d+)\s*<br\b/i.exec(html)?.[1];
    return formatTeams(map, winners, total, readPlayers(html), scores);
}

export function formatPastedScoreboard(text, scores) {
    const lines = text.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);
    const game = lines.findIndex((line) => gameHeading.test(line));
    const winnersHeading = lines.findIndex((line, index) => index > game && /^Winners$/i.test(line));
    const tableHeading = lines.findIndex((line, index) => index > winnersHeading &&
        (/^Player\s+Kills\b/i.test(line) || (/^Player$/i.test(line) && /^Kills$/i.test(lines[index + 1] ?? ""))));
    if (game < 0 || winnersHeading < 0 || tableHeading < 0) {
        throw new MatchError("Copy the full Hypixel match page, including its map, winners list and player table.");
    }

    const summary = lines.slice(game + 1, winnersHeading);
    const map = summary.find((line) => /^Map:/i.test(line))?.replace(/^Map:\s*/i, "");
    const total = summary.find((line) => /^Players:\s*\d+$/i.test(line))?.split(":")[1].trim();
    const winners = [];
    for (const line of lines.slice(winnersHeading + 1, tableHeading)) {
        if (!usernames.test(line)) break;
        winners.push(line);
    }

    const table = lines.slice(tableHeading);
    const playerRow = /^([A-Za-z0-9_]{1,16})[ \t]+(\d+)[ \t]+\d+[ \t]+(\d+)(?:[ \t]|$)/;
    const firstRow = table.findIndex((line) => playerRow.test(line));
    if (firstRow < 0 || !/^Player\s+Kills\s+Assists\s+Deaths\b/i.test(table.slice(0, firstRow).join(" "))) {
        throw new MatchError("The pasted page is missing the Hypixel kills and deaths columns.");
    }

    const players = [];
    for (const line of table.slice(firstRow)) {
        const match = playerRow.exec(line);
        if (!match) break;
        const [, name, kills, deaths] = match;
        players.push({ name, kills: Number(kills), deaths: Number(deaths) });
    }
    const names = new Set(players.map((player) => player.name.toLowerCase()));
    if (players.length !== names.size || players.some(({ kills, deaths }) =>
        !Number.isSafeInteger(kills) || !Number.isSafeInteger(deaths))) {
        throw new MatchError("A player row in the pasted scoreboard could not be read.");
    }
    return formatTeams(map, winners, total, players, scores);
}

function formatTeams(map, winners, total, players, scores) {
    const winningNames = new Set(winners.map((name) => name.toLowerCase()));
    if (!map || !winners.length || winners.some((name) => !usernames.test(name)) || winners.length !== winningNames.size) {
        throw new MatchError("The scoreboard is missing a map or a valid winners list.");
    }
    const activePlayers = players.filter(({ kills, deaths }) => kills !== 0 || deaths !== 0);
    if (total && Number(total) !== players.length && Number(total) !== activePlayers.length) {
        throw new MatchError("The player count does not match the scoreboard rows.");
    }
    const isWinner = (player) => winningNames.has(player.name.toLowerCase());
    const winnersInTable = players.filter(isWinner).length;
    if (winnersInTable !== winningNames.size || winnersInTable === players.length) {
        throw new MatchError("The winners list does not match a two-team scoreboard.");
    }
    const winningTeam = activePlayers.filter(isWinner);
    const losingTeam = activePlayers.filter((player) => !isWinner(player));
    const formatTeam = (team) => team.sort((first, second) => second.kills - first.kills)
        .map(({ name, kills, deaths }) => {
        const difference = kills - deaths;
        return name + " " + kills + "-" + deaths + " " + (difference >= 0 ? "+" : "") + difference + " 0.0% 0.00";
    });
    return ["Cops vs Crims - " + map, "A " + scores[0], ...formatTeam(winningTeam),
        "", "B " + scores[1], ...formatTeam(losingTeam)].join("\n");
}
