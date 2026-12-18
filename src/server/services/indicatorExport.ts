import { randomUUID } from "node:crypto";

/**
 * Indicator export for hunting and blocking in other tools: CSV for spreadsheets, SIEM lookups
 * and EDR block lists, STIX 2.1 for threat-intel platforms. Values are exported as stored (not
 * defanged) because the consumers are machines.
 */
type IndicatorRow = Record<string, unknown>;

const CSV_COLUMNS = ["indicator_type", "value", "confidence", "source", "first_seen_at", "last_seen_at", "description"] as const;

export function indicatorsToCsv(rows: IndicatorRow[]) {
  const lines = [CSV_COLUMNS.join(",")];
  for (const row of rows) {
    lines.push(CSV_COLUMNS.map((column) => csvCell(row[column])).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

function csvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  // A leading = + - @ makes spreadsheets evaluate the cell; indicators come from attacker-controlled data.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const STIX_CONFIDENCE: Record<string, number> = { low: 15, medium: 50, high: 85 };

export function indicatorsToStixBundle(rows: IndicatorRow[], incident: { name?: unknown }) {
  const objects: Record<string, unknown>[] = [];
  const skipped: Array<{ indicatorType: string; value: string }> = [];
  for (const row of rows) {
    const type = String(row.indicator_type ?? "");
    const value = String(row.value ?? "");
    const pattern = stixPattern(type, value);
    if (!pattern) {
      skipped.push({ indicatorType: type, value });
      continue;
    }
    const created = isoTime(row.created_at) ?? new Date().toISOString();
    const object: Record<string, unknown> = {
      type: "indicator",
      spec_version: "2.1",
      id: `indicator--${uuidOrRandom(row.id)}`,
      created,
      modified: isoTime(row.updated_at) ?? created,
      name: `${type}: ${value}`,
      pattern,
      pattern_type: "stix",
      valid_from: isoTime(row.first_seen_at) ?? created,
      indicator_types: ["malicious-activity"],
      labels: [`forenotes:${type}`]
    };
    const validUntil = isoTime(row.last_seen_at);
    if (validUntil && validUntil > String(object.valid_from)) object.valid_until = validUntil;
    if (row.description) object.description = String(row.description);
    const confidence = STIX_CONFIDENCE[String(row.confidence ?? "")];
    if (confidence !== undefined) object.confidence = confidence;
    if (incident.name) object.x_forenotes_incident = String(incident.name);
    if (row.source) object.x_forenotes_source = String(row.source);
    objects.push(object);
  }
  return { bundle: { type: "bundle", id: `bundle--${randomUUID()}`, objects }, skipped };
}

/** STIX 2.1 pattern for one indicator, or null when the type has no sound mapping (host, other). */
export function stixPattern(type: string, rawValue: string): string | null {
  const value = rawValue.trim();
  if (!value) return null;
  const escaped = value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const quoted = `'${escaped}'`;
  switch (type) {
    case "ip":
      return value.includes(":") ? `[ipv6-addr:value = ${quoted}]` : `[ipv4-addr:value = ${quoted}]`;
    case "domain":
      return `[domain-name:value = ${quoted}]`;
    case "url":
      return `[url:value = ${quoted}]`;
    case "email":
      return `[email-addr:value = ${quoted}]`;
    case "file_hash": {
      const algorithm = hashAlgorithm(value);
      return algorithm ? `[file:hashes.'${algorithm}' = ${quoted.toLowerCase()}]` : null;
    }
    case "registry":
      return `[windows-registry-key:key = ${quoted}]`;
    case "mutex":
      return `[mutex:name = ${quoted}]`;
    case "process":
      return `[process:command_line LIKE '%${escaped}%']`;
    case "user_agent":
      return `[network-traffic:extensions.'http-request-ext'.request_header.'User-Agent' = ${quoted}]`;
    default:
      return null;
  }
}

function hashAlgorithm(value: string) {
  if (!/^[0-9a-fA-F]+$/.test(value)) return null;
  switch (value.length) {
    case 32: return "MD5";
    case 40: return "SHA-1";
    case 64: return "SHA-256";
    case 128: return "SHA-512";
    default: return null;
  }
}

function isoTime(value: unknown) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function uuidOrRandom(value: unknown) {
  const text = String(value ?? "");
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text) ? text.toLowerCase() : randomUUID();
}
