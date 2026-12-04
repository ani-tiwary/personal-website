const form = document.getElementById('match-form');
const link = document.getElementById('link');
const score = document.getElementById('score');
const format = document.getElementById('format');
const copy = document.getElementById('copy');
const output = document.getElementById('output');
const notice = document.getElementById('notice');
const error = document.getElementById('error');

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

function setLoading(loading) {
    form.setAttribute('aria-busy', String(loading));
    link.readOnly = loading;
    score.readOnly = loading;
    format.disabled = loading;
    format.textContent = loading ? 'Loading scoreboard…' : 'Format match';
}

form.addEventListener('input', clearResult);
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
            return;
        }
        output.value = data.output;
        copy.disabled = false;
        notice.textContent = 'Stats ready to copy.';
    } catch {
        showError('Could not load the match. Try again.');
    } finally {
        setLoading(false);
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
