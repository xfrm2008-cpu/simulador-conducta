/**
 * Minimal Markdown for the study guide (no dependencies).
 *
 * Supported: ## / ### headings with an optional {pp. X} page tag, paragraphs,
 * **bold**, *italic*, `code`, "- " and "1. " lists, pipe tables, and blocks
 * that start with ":::kind arguments" and end with ":::". Block bodies are
 * returned raw so the builder can give each kind its own layout.
 */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);

export function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\{pp?\. ([^}]+)\}/g, '<span class="pp">p. $1</span>');
}

/** Split a document into tokens: heading, para, list, table, block. */
export function tokenize(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const block = line.match(/^:::(\w[\w-]*)\s*(.*)$/);
    if (block) {
      const body = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') body.push(lines[i++]);
      i++;
      out.push({ type: 'block', kind: block[1], args: block[2].trim(), body: body.join('\n') });
      continue;
    }
    const h = line.match(/^(#{2,3})\s+(.*?)\s*(?:\{(pp?\.\s*[^}]+)\})?\s*$/);
    if (h) {
      out.push({ type: 'heading', level: h[1].length, text: h[2], pages: h[3] ? h[3].replace(/^pp?\.\s*/, '') : null });
      i++;
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && lines[i].trim()) {
        const m = lines[i].match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
        if (m) items.push(m[1]);
        else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      out.push({ type: 'list', ordered, items });
      continue;
    }
    if (line.trim().startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      out.push({ type: 'table', rows });
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(:::|#{2,3}\s|\s*([-*]|\d+\.)\s+|\|)/.test(lines[i])) para.push(lines[i++].trim());
    out.push({ type: 'para', text: para.join(' ') });
  }
  return out;
}

/** Render simple tokens (no blocks) to HTML. */
export function renderSimple(tokens) {
  return tokens
    .map((t) => {
      if (t.type === 'para') return `<p>${inline(t.text)}</p>`;
      if (t.type === 'list') {
        const tag = t.ordered ? 'ol' : 'ul';
        return `<${tag}>${t.items.map((x) => `<li>${inline(x)}</li>`).join('')}</${tag}>`;
      }
      if (t.type === 'table') {
        const [head, ...rows] = t.rows;
        // Long tables may continue on the next page (the header repeats); short ones stay whole.
        return `<table${rows.length > 5 ? ' class="long"' : ''}><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`;
      }
      if (t.type === 'heading') return `<h${t.level + 1}>${inline(t.text)}</h${t.level + 1}>`;
      return '';
    })
    .join('\n');
}

export const md = (text) => renderSimple(tokenize(text));
