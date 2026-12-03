import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NamesContext, RecordView } from "./RecordView";
import { previewText, splitSegments } from "./structured";

describe("investigation record view", () => {
  it("formats JSON notes and keeps every finding field", () => {
    const html = renderToStaticMarkup(createElement(RecordView, {
      record: {
        id: "f1",
        description: '```json\n{"source_ip":"10.0.0.1","hits":[{"user":"bob"}]}\n```',
        recommendation: "![x](http://evil.test/p.png) **reset**",
        severity: "high"
      } as never
    }));
    for (const text of ["Source ip", "10.0.0.1", "User", "bob", "<strong>reset</strong>", "Severity", "high"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("<img");
  });

  it("previews JSON as key/value text and leaves prose alone", () => {
    expect(previewText('{"sourceIp":"1.2.3.4","n":2}')).toBe("Source ip: 1.2.3.4 · N: 2");
    expect(previewText("{not json")).toBe("{not json");
  });
});

describe("prose with embedded JSON", () => {
  it("lays out agent notes and never links agent URLs", () => {
    const html = renderToStaticMarkup(createElement(RecordView, {
      record: {
        id: "o1",
        description: 'Served from http://evil.test/a.js\nUncertainty: low\nProvenance:\n[\n  {"record_or_offset": "ID ]1", "stream": "stdout"}\n]\nQuestion: q2'
      } as never
    }));
    for (const text of ["<strong>Uncertainty:</strong>", "Record or offset", "ID ]1", "<strong>Question:</strong>", "http://evil.test/a.js"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("record_or_offset");
  });
});

describe("technical details", () => {
  it("shows names for known IDs and keeps unknown ones", () => {
    const record = { id: "f1", createdByUserId: "u-1", caseId: "c-1", incidentId: "i-unknown" } as never;
    const html = renderToStaticMarkup(
      createElement(NamesContext.Provider, { value: { "u-1": "Alice", "c-1": "Case A" } }, createElement(RecordView, { record }))
    );
    for (const text of ["Created by<", "Alice", "Case<", "Case A", "Incident id", "i-unknown"]) expect(html).toContain(text);
    expect(html).not.toContain("u-1");
  });
});

describe("fenced JSON inside prose", () => {
  it("drops the fence around JSON and keeps other code blocks", () => {
    expect(splitSegments('Entities:\n```json\n[{"a":1}]\n```\nDone')).toEqual([{ text: "Entities:" }, { json: [{ a: 1 }] }, { text: "Done" }]);
    expect(splitSegments("```\nwhoami\n```")).toEqual([{ text: "```\nwhoami\n```" }]);
  });
});
