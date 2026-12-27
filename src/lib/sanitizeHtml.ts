const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'S',
  'STRIKE',
  'BR',
  'DIV',
  'P',
  'OL',
  'UL',
  'LI',
]);

/**
 * Strictly sanitizes Scratchbook rich-text HTML.
 * Allows ONLY basic inline formatting tags (b, strong, i, em, u, s, strike, br, div, p)
 * with zero attributes, preventing XSS while enabling Bold/Italic/Underline/Strikethrough.
 */
export function sanitizeNoteHtml(input: string): string {
  if (!input) return '';
  if (typeof DOMParser === 'undefined') {
    return input.replace(/<[^>]*>/g, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${input}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT') {
      return '';
    }

    const inner = Array.from(el.childNodes).map(walk).join('');
    if (tag === 'BR') return '<br>';
    if (tag === 'SPAN') {
      const todoVal = el.getAttribute('data-todo');
      if (todoVal === '0' || todoVal === '1') {
        return `<span data-todo="${todoVal}" contenteditable="false">${todoVal === '1' ? '☑' : '☐'}</span>`;
      }
      const numVal = el.getAttribute('data-num');
      if (numVal && /^\d{1,4}$/.test(numVal)) {
        return `<span data-num="${numVal}" contenteditable="false">${numVal}.</span>`;
      }
      return inner;
    }
    if (ALLOWED_TAGS.has(tag)) {
      const lower = tag.toLowerCase();
      return `<${lower}>${inner}</${lower}>`;
    }
    return inner;
  };

  return Array.from(root.childNodes).map(walk).join('');
}

export function extractPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  return (doc.body.textContent ?? '').trim();
}
