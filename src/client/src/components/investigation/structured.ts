/** Returns the object or array held by a JSON string (optionally fenced), otherwise null. */
export function parseJsonText(text: string): object | null {
  const body = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, "$1");
  if (!/^[[{]/.test(body)) return null;
  try {
    const parsed: unknown = JSON.parse(body);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function humanizeKey(key: string) {
  const words = key.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One-line list preview: JSON becomes "Key: value · Key: value". */
export function previewText(text: string) {
  const parsed = parseJsonText(text);
  if (!parsed) return text;
  return Object.entries(parsed)
    .map(([key, value]) => {
      const shown = value && typeof value === "object" ? JSON.stringify(value) : String(value);
      return Array.isArray(parsed) ? shown : `${humanizeKey(key)}: ${shown}`;
    })
    .join(" · ");
}

export type Segment = { text: string } | { json: object };

/** Index just past the bracket that closes the one at `start`, or -1. Brackets inside strings are ignored. */
function closingIndex(text: string, start: number) {
  let depth = 0;
  let inString = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (char === "\\") index += 1;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === "[" || char === "{") depth += 1;
    else if ((char === "]" || char === "}") && --depth === 0) return index + 1;
  }
  return -1;
}

/** Splits prose that embeds JSON blocks (each starting on its own line) into text and parsed parts. */
export function splitSegments(input: string): Segment[] {
  // A fence around valid JSON is dropped so the block is laid out like unfenced JSON.
  const source = input.replace(/^[ \t]*```(?:json)?[ \t]*\n([\s\S]*?)\n[ \t]*```[ \t]*$/gm, (block, body: string) => (parseJsonText(body) ? body : block));
  const segments: Segment[] = [];
  let done = 0;
  for (const match of source.matchAll(/^[ \t]*(?=[[{])/gm)) {
    const start = match.index + match[0].length;
    if (start < done) continue;
    const end = closingIndex(source, start);
    const json = end < 0 ? null : parseJsonText(source.slice(start, end));
    if (!json) continue;
    if (source.slice(done, start).trim()) segments.push({ text: source.slice(done, start).trim() });
    segments.push({ json });
    done = end;
  }
  if (source.slice(done).trim()) segments.push({ text: source.slice(done).trim() });
  return segments;
}

/** Gives each "Label: value" line its own bold-labelled paragraph; markdown would otherwise merge them. */
export function labelLines(text: string) {
  return text.replace(/^([A-Z][A-Za-z ]{2,30}(?: \([a-z_]+\))?):(?=\s|$)[ \t]*/gm, "\n**$1:** ");
}
