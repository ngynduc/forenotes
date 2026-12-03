import { createContext, useContext } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { InvestigationRecord } from "@/lib/api";
import { humanizeKey, labelLines, parseJsonText, splitSegments } from "./structured";

const NARRATIVE = ["objective", "description", "summary", "errorSummary", "impact", "recommendation"];
const BADGES = ["severity", "status", "confidence", "outcome"];
const HIDDEN = ["title", "observationIds", "evidenceIds"];
const TECHNICAL = /(^id|Id|createdAt|updatedAt|createdByAgent)$/;
const LABEL = "text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]";

/** ID → human name (user, case, incident, run). Unknown IDs are shown as they are. */
export const NamesContext = createContext<Record<string, string>>({});

const isEmpty = (value: unknown) =>
  value === null || value === undefined || value === "" || (typeof value === "object" && Object.keys(value).length === 0);
const resolve = (value: unknown) => (typeof value === "string" ? parseJsonText(value) ?? value : value);
const isScalar = (value: unknown) => value === null || typeof value !== "object";
const isFlatObject = (value: unknown) => !isScalar(value) && !Array.isArray(value) && Object.values(value as object).every(isScalar);

function Scalar({ value }: { value: unknown }) {
  if (isEmpty(value)) return <span className="text-[var(--color-text-muted)]">—</span>;
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/.test(text)) return <time title={text}>{new Date(text).toLocaleString()}</time>;
  if (typeof value !== "string") return <span>{text}</span>;
  return (
    <div className="markdown-preview min-w-0 [overflow-wrap:anywhere] [&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_pre]:whitespace-pre-wrap [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-[var(--color-border)] [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:border-[var(--color-border)] [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_ul]:list-disc [&_ol]:list-decimal">
      {/* Images are dropped: agent text must not make the reviewer's browser fetch remote URLs. */}
      {splitSegments(value).map((segment, index) =>
        "json" in segment ? (
          <div key={index} className="my-2"><ValueView value={segment.json} /></div>
        ) : (
          // Links stay plain text: agent notes quote attacker URLs.
          <ReactMarkdown key={index} remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={{ a: ({ children }) => <span>{children}</span> }}>
            {labelLines(segment.text)}
          </ReactMarkdown>
        )
      )}
    </div>
  );
}

/** JSON as a reader would lay it out: label/value rows, tables for uniform lists, bullets for plain lists. */
export function ValueView({ value: raw }: { value: unknown }) {
  const value = resolve(raw);
  if (value === null || typeof value !== "object") return <Scalar value={value} />;

  if (Array.isArray(value)) {
    if (value.every(isScalar)) {
      return <ul className="list-disc space-y-1 pl-5">{value.map((item, index) => <li key={index}><ValueView value={item} /></li>)}</ul>;
    }
    const columns = [...new Set(value.flatMap((item) => (isFlatObject(item) ? Object.keys(item) : [])))];
    if (value.every(isFlatObject) && columns.length <= 5) {
      return (
        <div className="overflow-x-auto rounded border border-[var(--color-border)]">
          <table className="w-full text-left align-top">
            <thead className="bg-[var(--color-surface-muted)]">
              <tr>{columns.map((column) => <th key={column} className={`px-3 py-2 ${LABEL}`}>{humanizeKey(column)}</th>)}</tr>
            </thead>
            <tbody>
              {(value as Array<Record<string, unknown>>).map((item, index) => (
                <tr key={index} className="border-t border-[var(--color-border)]">
                  {columns.map((column) => <td key={column} className="px-3 py-2 align-top"><Scalar value={item[column]} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    return (
      <ol className="space-y-2">
        {value.map((item, index) => <li key={index} className="rounded border border-[var(--color-border)] p-3"><ValueView value={item} /></li>)}
      </ol>
    );
  }

  return (
    <dl className="divide-y divide-[var(--color-border)]">
      {Object.entries(value).map(([key, item]) => {
        // Short scalars sit beside their label; long text and nested data get the full width below it.
        const inline = isScalar(resolve(item)) && String(item ?? "").length <= 80;
        return (
          <div key={key} className={`py-2 first:pt-0 last:pb-0 ${inline ? "grid grid-cols-[9rem_minmax(0,1fr)] gap-3" : "space-y-1.5"}`}>
            <dt className={`${LABEL} pt-0.5`}>{humanizeKey(key)}</dt>
            <dd className="min-w-0 break-words">{isEmpty(item) ? <Scalar value={item} /> : <ValueView value={item} />}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Badges, then narrative sections, then data fields; identifiers stay folded away. */
export function RecordView({ record }: { record: InvestigationRecord }) {
  const names = useContext(NamesContext);
  const entries = Object.entries(record).filter(([key, value]) => !HIDDEN.includes(key) && !isEmpty(value));
  const badges = entries.filter(([key]) => BADGES.includes(key));
  const narrative = NARRATIVE.flatMap((name) => entries.filter(([key]) => key === name));
  const others = entries.filter(([key]) => !BADGES.includes(key) && !NARRATIVE.includes(key));
  const details = others.filter(([key]) => !TECHNICAL.test(key));
  const technical = others.filter(([key]) => TECHNICAL.test(key)).map(([key, value]) => {
    const name = key === "id" ? undefined : names[String(value)];
    // "createdByUserId" reads as "Created by" once the value is a name.
    return name ? [key.replace(/(User)?Id$/, ""), name] : [key, value];
  });
  const card = "rounded-[var(--radius-sm)] border border-[var(--color-border)] p-4";
  return (
    <div className="min-w-0 space-y-3 text-sm leading-6">
      {badges.length ? (
        <div className="flex flex-wrap gap-4">
          {badges.map(([key, value]) => (
            <div key={key} className="flex items-center gap-1.5">
              <span className={LABEL}>{humanizeKey(key)}</span>
              <StatusBadge value={String(value)} />
            </div>
          ))}
        </div>
      ) : null}
      {narrative.map(([key, value]) => (
        <section key={key} className={card}>
          <h4 className={`mb-2 ${LABEL}`}>{humanizeKey(key)}</h4>
          <ValueView value={value} />
        </section>
      ))}
      {details.length ? <section className={card}><ValueView value={Object.fromEntries(details)} /></section> : null}
      {technical.length ? (
        <details className="text-xs">
          <summary className={`cursor-pointer ${LABEL}`}>Technical details</summary>
          <div className="mt-2 break-all"><ValueView value={Object.fromEntries(technical)} /></div>
        </details>
      ) : null}
    </div>
  );
}
