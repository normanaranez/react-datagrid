/**
 * Tab-separated values that paste cleanly into Excel and Google Sheets.
 * Fields containing tabs, newlines or quotes are quoted, with quotes doubled.
 */
export function toTsvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[\t\n\r"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toTsv(rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  const text = rows.map((r) => r.map(toTsvField).join('\t')).join('\n');
  // parseTsv drops one trailing newline (Excel adds one), so when the last row is
  // blank, end with a newline to keep that row.
  const last = rows.at(-1);
  return rows.length > 1 && last !== undefined && last.every((v) => toTsvField(v) === '') ? `${text}\n` : text;
}

/** Parses TSV from the clipboard (Excel quoting rules) into a matrix of strings. */
export function parseTsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const input = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === '\t') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  row.push(field);
  rows.push(row);
  return rows;
}

export async function writeClipboard(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // fall through to the legacy path (e.g. insecure context)
    }
  }
  if (typeof document === 'undefined') return;
  const el = document.createElement('textarea');
  el.value = text;
  el.setAttribute('readonly', '');
  el.style.position = 'fixed';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  el.remove();
}
