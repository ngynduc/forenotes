import { describe, expect, it, vi } from "vitest";
import type { Database } from "../db/types.js";
import { listTimelineEvents } from "../services/timelineEventService.js";

describe("listTimelineEvents", () => {
  it("loads tags in a constant number of queries regardless of event count", async () => {
    const events = Array.from({ length: 25 }, (_, index) => ({ id: `event-${index}` }));
    const query = vi.fn(async (text: string) => {
      if (text.includes("from incidents i")) return { rows: [{ "?column?": 1 }], rowCount: 1 };
      if (text.includes("from timeline_events te")) return { rows: events, rowCount: events.length };
      if (text.includes("timeline_event_attack_tags")) return { rows: [{ timeline_event_id: "event-3", id: "t1", attack_id: "T1059" }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });

    const result = await listTimelineEvents({ query } as unknown as Database, "user", "incident");

    expect(query).toHaveBeenCalledTimes(4);
    expect(result).toHaveLength(25);
    expect(result[3].attack_tags).toEqual([{ id: "t1", attack_id: "T1059" }]);
    expect(result[0].custom_tags).toEqual([]);
  });
});
