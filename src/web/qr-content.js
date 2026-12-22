/**
 * What a QR code says
 *
 * Phones act on a few written forms: a Wi-Fi network to join, a contact to
 * save, a number to call. These build that text from a form's answers, and
 * read it back so an existing code can be changed.
 */

// {{Field}} and [[expression]] are filled in at print time, so they pass
// through whole: escaping inside one would change which field it names
const PLACEHOLDER = /(\{\{[^{}]+\}\}|\[\[[^\]]+\]\])/;

/** Apply `escape` to everything except placeholders */
const outsidePlaceholders = (value, escape) => String(value ?? '')
  .split(PLACEHOLDER)
  .map((part, i) => (i % 2 ? part : escape(part)))
  .join('');

/** The parts of a value that are not placeholders */
const literalText = value => value.split(PLACEHOLDER).filter((_, i) => i % 2 === 0).join('');

const startsWithPlaceholder = value => PLACEHOLDER.test(value) && value.split(PLACEHOLDER)[0] === '';

const escapeWifi = value => outsidePlaceholders(value, s => s.replace(/[\\;,:"]/g, '\\$&'));
const escapeCard = value => outsidePlaceholders(value, s => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'));
const encode = value => outsidePlaceholders(value, encodeURIComponent);

function decode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Split at a separator that is not escaped, leaving the escapes in place */
function splitEscaped(value, separator) {
  const parts = [''];
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '\\' && i + 1 < value.length) parts[parts.length - 1] += value[i] + value[++i];
    else if (value[i] === separator) parts.push('');
    else parts[parts.length - 1] += value[i];
  }
  return parts;
}

const unescapeWifi = value => value.replace(/\\(.)/g, '$1');
const unescapeCard = value => value.replace(/\\(.)/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));

/**
 * The kinds of code on offer. `fields` drives the form: `optional` ones can
 * stay empty, and `build` only ever sees trimmed text.
 */
export const QR_KINDS = [
  {
    id: 'link',
    name: 'Link',
    fields: [{ key: 'url', label: 'Web address', placeholder: 'example.com/page', inputMode: 'url' }],
    build: ({ url }) => (/^[a-z][a-z0-9+.-]*:/i.test(url) || startsWithPlaceholder(url) ? url : `https://${url}`),
    parse: content => (/^https?:\/\/\S+$/i.test(content) ? { url: content } : null),
  },
  {
    id: 'wifi',
    name: 'Wi-Fi',
    fields: [
      { key: 'ssid', label: 'Network name', placeholder: 'Exactly as it appears', keepSpaces: true },
      { key: 'security', label: 'Security', options: [['WPA', 'WPA, WPA2 or WPA3'], ['WEP', 'WEP (old)'], ['nopass', 'No password']] },
      { key: 'password', label: 'Password', keepSpaces: true, needed: v => v.security !== 'nopass' },
      { key: 'hidden', label: 'Hidden network', checkbox: true, optional: true },
    ],
    build: ({ ssid, security, password, hidden }) => [
      `WIFI:T:${security};S:${escapeWifi(ssid)};`,
      security === 'nopass' ? '' : `P:${escapeWifi(password)};`,
      hidden ? 'H:true;' : '',
      ';',
    ].join(''),
    parse(content) {
      if (!/^WIFI:/i.test(content)) return null;
      const found = {};
      for (const part of splitEscaped(content.slice(5), ';')) {
        const colon = part.indexOf(':');
        if (colon > 0) found[part.slice(0, colon).toUpperCase()] = unescapeWifi(part.slice(colon + 1));
      }
      // Login networks carry more than this form asks for
      if (!found.S || Object.keys(found).some(key => !['T', 'S', 'P', 'H'].includes(key))) return null;
      const type = (found.T || 'nopass').toUpperCase();
      if (!['WPA', 'WPA2', 'WPA3', 'SAE', 'WEP', 'NOPASS'].includes(type)) return null;
      return {
        ssid: found.S,
        security: { WEP: 'WEP', NOPASS: 'nopass' }[type] || 'WPA',
        password: found.P || '',
        hidden: /^true$/i.test(found.H || ''),
      };
    },
  },
  {
    id: 'contact',
    name: 'Contact',
    fields: [
      { key: 'first', label: 'First name' },
      { key: 'last', label: 'Last name', optional: true },
      { key: 'company', label: 'Company', optional: true },
      { key: 'phone', label: 'Phone', optional: true, inputMode: 'tel' },
      { key: 'email', label: 'Email', optional: true, inputMode: 'email' },
      { key: 'website', label: 'Website', optional: true, inputMode: 'url' },
    ],
    build: ({ first, last, company, phone, email, website }) => [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${escapeCard(last)};${escapeCard(first)}`,
      `FN:${escapeCard([first, last].filter(Boolean).join(' '))}`,
      company && `ORG:${escapeCard(company)}`,
      phone && `TEL:${escapeCard(phone)}`,
      email && `EMAIL:${escapeCard(email)}`,
      website && `URL:${escapeCard(website)}`,
      'END:VCARD',
    ].filter(Boolean).join('\n'),
    parse(content) {
      if (!/^BEGIN:VCARD\s/i.test(content)) return null;
      const KEYS = { ORG: 'company', TEL: 'phone', EMAIL: 'email', URL: 'website' };
      const values = { first: '', last: '', company: '', phone: '', email: '', website: '' };
      let fullName = '';
      for (const line of content.split(/\r?\n/)) {
        const colon = line.indexOf(':');
        if (colon < 0) continue;
        const name = line.slice(0, colon).split(';')[0].toUpperCase();
        const value = line.slice(colon + 1);
        if (name === 'N') [values.last, values.first] = [...splitEscaped(value, ';'), ''].map(unescapeCard);
        else if (name === 'FN') fullName = unescapeCard(value);
        else if (KEYS[name]) {
          // A second number has no box to go in, and would be lost
          if (values[KEYS[name]]) return null;
          values[KEYS[name]] = unescapeCard(value);
        } else if (!['BEGIN', 'VERSION', 'END'].includes(name)) return null;
      }
      if (!values.first && !values.last) values.first = fullName;
      return values;
    },
  },
  {
    id: 'phone',
    name: 'Phone',
    fields: [{ key: 'number', label: 'Phone number', placeholder: '+1 555 010 0123', inputMode: 'tel' }],
    // Scanners dial digits; the spaces and brackets are only for reading
    build: ({ number }) => `tel:${outsidePlaceholders(number, s => s.replace(/[^\d+*#,;]/g, ''))}`,
    valid: ({ number }) => (/^[\d+*#,;().\s-]*$/.test(literalText(number)) && (PLACEHOLDER.test(number) || /\d/.test(number)))
      || 'Use only digits, spaces and + - ( )',
    parse: content => (/^tel:/i.test(content) ? { number: content.slice(4) } : null),
  },
  {
    id: 'email',
    name: 'Email',
    fields: [
      { key: 'to', label: 'Email address', placeholder: 'name@example.com', inputMode: 'email' },
      { key: 'subject', label: 'Subject', optional: true },
      { key: 'body', label: 'Message', optional: true, multiline: true },
    ],
    build({ to, subject, body }) {
      const extra = [subject && `subject=${encode(subject)}`, body && `body=${encode(body)}`].filter(Boolean).join('&');
      return `mailto:${encode(to).replace(/%40/g, '@')}${extra ? `?${extra}` : ''}`;
    },
    valid: ({ to }) => PLACEHOLDER.test(to) || /^\S+@\S+$/.test(to) || 'That is not an email address',
    parse(content) {
      if (!/^mailto:/i.test(content)) return null;
      const [to, query = ''] = content.slice(7).split(/\?(.*)/s);
      const values = { to: decode(to), subject: '', body: '' };
      for (const part of query.split('&').filter(Boolean)) {
        const [key, value = ''] = part.split(/=(.*)/s);
        if (key !== 'subject' && key !== 'body') return null;
        values[key] = decode(value);
      }
      return values;
    },
  },
  {
    id: 'text',
    name: 'Text',
    fields: [{ key: 'text', label: 'Text', multiline: true, keepSpaces: true }],
    build: ({ text }) => text,
    parse: content => ({ text: content }),
  },
];

const kindOf = id => QR_KINDS.find(kind => kind.id === id);

/**
 * Turn a form's answers into what the code should say
 * @param {string} id - One of QR_KINDS
 * @param {Object} answers - By field key
 * @returns {{content: string}|{error: string, field: string}}
 */
export function buildQRContent(id, answers) {
  const kind = kindOf(id);
  const values = {};
  for (const field of kind.fields) {
    const value = answers[field.key];
    if (field.checkbox) values[field.key] = value === true;
    else values[field.key] = field.keepSpaces ? String(value ?? '') : String(value ?? '').trim();
  }
  for (const field of kind.fields) {
    const needed = field.needed ? field.needed(values) : !field.optional;
    if (needed && !String(values[field.key]).trim()) return { error: `${field.label} is empty`, field: field.key };
  }
  const verdict = kind.valid ? kind.valid(values) : true;
  if (verdict !== true) return { error: verdict, field: kind.fields[0].key };
  return { content: kind.build(values) };
}

/**
 * Work out which form an existing code came from
 *
 * A form only claims a code it can show in full, so reopening one never
 * drops part of it. Anything else is plain text.
 *
 * @param {string} content
 * @returns {{kind: string, values: Object}}
 */
export function parseQRContent(content) {
  const source = String(content ?? '');
  for (const kind of QR_KINDS) {
    const values = kind.parse(kind.id === 'text' ? source : source.trim());
    if (values) return { kind: kind.id, values };
  }
  return { kind: 'text', values: { text: source } };
}
