import { formatPastedScoreboard, matchUrl, parseScore, MatchError } from './scoreboard.mjs';

const form = document.getElementById('match-form');
const link = document.getElementById('link');
const score = document.getElementById('score');
const format = document.getElementById('format');
const copy = document.getElementById('copy');
const output = document.getElementById('output');
const notice = document.getElementById('notice');
const error = document.getElementById('error');
const paste = document.getElementById('paste');
const matchPage = document.getElementById('match-page');
const pastedScoreboard = document.getElementById('pasted-scoreboard');
const formatPaste = document.getElementById('format-paste');

function clearResult() {
    output.value = '';
    copy.disabled = true;
    notice.textContent = '';
    error.textContent = '';
    error.hidden = true;
}

function showError(message) {
    error.hidden = false;
    error.textContent = message;
}

function showResult(result) {
    output.value = result;
    copy.disabled = false;
    notice.textContent = 'Stats ready to copy.';
}

function setLoading(loading) {
    form.setAttribute('aria-busy', String(loading));
    link.readOnly = loading;
    score.readOnly = loading;
    format.disabled = loading;
    formatPaste.disabled = loading;
    format.textContent = loading ? 'Loading scoreboard…' : 'Format match';
}

form.addEventListener('input', clearResult);
link.addEventListener('input', () => {
    try {
        matchPage.href = matchUrl(link.value);
        matchPage.hidden = false;
    } catch {
        matchPage.removeAttribute('href');
        matchPage.hidden = true;
    }
});
pastedScoreboard.addEventListener('input', clearResult);

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearResult();
    setLoading(true);
    try {
        const response = await fetch(form.action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ link: link.value, score: score.value }),
        });
        const data = await response.json();
        if (!response.ok || typeof data?.output !== 'string') {
            showError(typeof data?.error === 'string' ? data.error : 'Could not format the match. Try again.');
            if (response.status >= 500) paste.open = true;
            return;
        }
        showResult(data.output);
    } catch {
        showError('Could not load the match. Paste the scoreboard to continue.');
        paste.open = true;
    } finally {
        setLoading(false);
    }
});

formatPaste.addEventListener('click', () => {
    clearResult();
    try {
        showResult(formatPastedScoreboard(pastedScoreboard.value, parseScore(score.value)));
    } catch (cause) {
        showError(cause instanceof MatchError ? cause.message : 'Could not read the pasted scoreboard.');
    }
});

copy.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(output.value);
        notice.textContent = 'Copied to clipboard.';
    } catch {
        output.focus();
        output.select();
        notice.textContent = 'Stats selected. Use your device’s copy command.';
    }
});
