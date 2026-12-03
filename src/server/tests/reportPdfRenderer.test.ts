import { describe, expect, it } from "vitest";
import { renderPdfHtml } from "../services/reportPdfRenderer.js";

describe("renderPdfHtml", () => {
  it("keeps template layout markup, strips active content, formats metadata", () => {
    const html = renderPdfHtml({
      report: { title: "t", type: "incident", generatedAt: "2026-12-03T13:33:13.226Z", markdown: "body" },
      incident: { name: "n", clientName: "c", status: "open" },
      htmlTemplate:
        '<!doctype html><html><body><header aria-hidden="true">{{report.type}} {{incident.status}} {{report.generatedAt}}</header>' +
        '<svg viewBox="0 0 10 10" onload="x()"><circle r="1"/><script>x()</script><foreignObject>f</foreignObject></svg>{{content}}</body></html>',
      css: ""
    });

    expect(html.match(/<!doctype html>/gi)).toHaveLength(1);
    expect(html).toContain('<header aria-hidden="true">Incident Open 2026-12-03 13:33 UTC</header>');
    expect(html).toContain('<svg viewbox="0 0 10 10"><circle r="1">');
    expect(html).not.toMatch(/onload|<script|foreignobject/i);
  });
});
