/**
 * "Did it print OK?" - turning a print into a report others can use
 *
 * Nothing is sent from here. A report is a GitHub address with the details
 * filled in, which opens as a form the user reads, edits and submits or not.
 * It never includes what is on the label, and device names are cut short
 * because some printers advertise their serial number.
 */

const REPO_URL = 'https://github.com/cypher2001/LabelForge';
const ANSWERS_KEY = 'phomymo_print_feedback';

/**
 * Enough of a device name to recognise the model, not the unit
 * @param {string} name - e.g. "Q199E3420570031"
 * @returns {string} - e.g. "Q199..."
 */
export function maskDeviceName(name) {
  const text = String(name || '').trim();
  return text.length > 4 ? `${text.slice(0, 4)}...` : text;
}

/** "Chrome 143 on Windows", as far as the browser says */
export function describeBrowser(userAgent) {
  const browser = [['Edg', 'Edge'], ['OPR', 'Opera'], ['Chrome', 'Chrome'], ['Firefox', 'Firefox'], ['Version', 'Safari']]
    .map(([token, name]) => [name, userAgent.match(new RegExp(`${token}\\w*/(\\d+)`))?.[1]])
    .find(([, version]) => version);
  const system = [['Android', 'Android'], ['CrOS', 'ChromeOS'], ['Windows', 'Windows'], ['iPhone|iPad', 'iOS'], ['Mac OS X', 'macOS'], ['Linux', 'Linux']]
    .find(([pattern]) => new RegExp(pattern).test(userAgent))?.[1];
  return `${browser ? browser.join(' ') : 'Unknown browser'} on ${system || 'an unknown system'}`;
}

/**
 * A GitHub address that opens a filled-in report
 * @param {boolean|null} worked - null when there has been no print to judge
 * @param {Object} details - { model, rows: [[name, value]] }
 * @returns {string}
 */
export function reportUrl(worked, { model, rows }) {
  const title = worked ? `Printer report: ${model} works` : `Printer report: problem with ${model}`;
  const intro = worked
    ? 'It printed correctly.\n\n**Anything worth knowing?** (paper used, settings that helped)\n\n'
    : '**What went wrong?**\n\n\n**What did you expect?**\n\n\nA photo of the label helps a lot. Drag one in here.\n\n';
  const table = ['| Setting | Value |', '|---|---|',
    ...rows.map(([name, value]) => `| ${name} | ${String(value).replace(/[|\r\n]/g, ' ')} |`)].join('\n');
  return `${REPO_URL}/issues/new?${new URLSearchParams({ title, body: `${intro}${table}\n` })}`;
}

function readAnswers() {
  try {
    return JSON.parse(localStorage.getItem(ANSWERS_KEY)) || {};
  } catch {
    return {};
  }
}

/** Whether this printer model still needs asking about */
export function shouldAsk(model) {
  return !readAnswers()[model];
}

/** Do not ask about this printer model again */
export function rememberAnswer(model, answer) {
  try {
    localStorage.setItem(ANSWERS_KEY, JSON.stringify({ ...readAnswers(), [model]: answer }));
  } catch { /* storage blocked: it will ask again, which is harmless */ }
}
