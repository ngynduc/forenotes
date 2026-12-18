import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { newDb } from "pg-mem";
import { runMigrations } from "../db/setup.js";
import type { Database } from "../db/types.js";
import type { AuthenticatedUser } from "../services/authService.js";
import { createFinding, updateFinding } from "../services/findingService.js";
import { createTimelineEvent } from "../services/timelineEventService.js";
import { createEvidenceLink } from "../services/evidenceLinkService.js";
import { createIncident, resolveIncidentMilestones, updateIncident } from "../services/incidentService.js";
import { createResponseAction, listResponseActions, updateResponseAction } from "../services/responseActionService.js";
import { indicatorsToCsv, indicatorsToStixBundle, stixPattern } from "../services/indicatorExport.js";
import {
  createObservation, getOrCreateManualRun, registerEvidence, setFindingObservations, MANUAL_RUN_CLIENT
} from "../services/investigationService.js";
import { incidentMetricRows } from "../services/reportService.js";

describe("incident response lifecycle", () => {
  let pool: Database;
  let analyst: AuthenticatedUser;
  let commander: AuthenticatedUser;
  let caseId: string;
  let incidentId: string;

  beforeEach(async () => {
    const memory = newDb();
    const adapter = memory.adapters.createPg();
    pool = new adapter.Pool();
    await runMigrations(pool);
    analyst = makeUser("analyst");
    commander = makeUser("commander");
    caseId = randomUUID();
    incidentId = randomUUID();
    for (const user of [analyst, commander]) {
      await pool.query(
        "insert into users (id, username, email, display_name, global_role, status) values ($1, $2, $3, $4, $5, 'active')",
        [user.id, user.username, user.email, user.displayName, user.globalRole]
      );
    }
    await pool.query("insert into cases (id, case_name, status, created_by_user_id) values ($1, 'Case A', 'open', $2)", [caseId, commander.id]);
    for (const user of [analyst, commander]) {
      await pool.query(
        "insert into case_members (case_id, user_id, case_role, added_by_user_id) values ($1, $2, $3, $4)",
        [caseId, user.id, user.globalRole, commander.id]
      );
    }
    await pool.query(
      "insert into incidents (id, case_id, name, status, created_by_user_id) values ($1, $2, 'Incident A', 'open', $3)",
      [incidentId, caseId, commander.id]
    );
    for (const user of [analyst, commander]) {
      await pool.query(
        "insert into incident_members (incident_id, user_id, incident_role, added_by_user_id) values ($1, $2, $3, $4)",
        [incidentId, user.id, user.globalRole, commander.id]
      );
    }
  });

  async function promotedEvent(findingId: string) {
    const result = await pool.query("select * from timeline_events where source_finding_id = $1", [findingId]);
    return result.rows[0];
  }

  describe("confirmed finding timeline time", () => {
    it("uses the finding's occurredAt, not the confirmation time", async () => {
      const finding = await createFinding(pool, analyst, {
        incidentId, title: "Phishing mail opened", status: "draft", occurredAt: "2026-03-01T08:15:00.000Z"
      });
      await updateFinding(pool, analyst, incidentId, finding.id, { status: "confirmed" });

      const event = await promotedEvent(finding.id);
      expect(new Date(event.event_time).toISOString()).toBe("2026-03-01T08:15:00.000Z");
      expect(event.time_basis).toBe("evidence");
    });

    it("falls back to the earliest linked timeline event", async () => {
      const finding = await createFinding(pool, analyst, { incidentId, title: "Lateral movement", status: "draft" });
      for (const eventTime of ["2026-03-02T10:00:00.000Z", "2026-03-02T09:00:00.000Z"]) {
        const event = await createTimelineEvent(pool, analyst, { incidentId, eventTime, title: `Logon ${eventTime}`, eventRole: "primary" });
        await createEvidenceLink(pool, analyst, { incidentId, findingId: finding.id, evidenceType: "timeline_event", evidenceId: String(event.id) });
      }
      await updateFinding(pool, analyst, incidentId, finding.id, { status: "confirmed" });

      const event = await promotedEvent(finding.id);
      expect(new Date(event.event_time).toISOString()).toBe("2026-03-02T09:00:00.000Z");
      expect(event.time_basis).toBe("derived");
    });

    it("marks the time unverified when nothing dates the activity, and corrects it later", async () => {
      const finding = await createFinding(pool, analyst, { incidentId, title: "Unknown persistence", status: "confirmed" });
      expect((await promotedEvent(finding.id)).time_basis).toBe("unverified");

      await updateFinding(pool, analyst, incidentId, finding.id, { occurredAt: "2026-02-27T23:59:00.000Z" });
      const event = await promotedEvent(finding.id);
      expect(new Date(event.event_time).toISOString()).toBe("2026-02-27T23:59:00.000Z");
      expect(event.time_basis).toBe("evidence");
    });

    it("uses observed_at from supporting observations recorded by hand", async () => {
      const run = await getOrCreateManualRun(pool, analyst, caseId);
      expect(run.clientName).toBe(MANUAL_RUN_CLIENT);
      expect((await getOrCreateManualRun(pool, analyst, caseId)).id).toBe(run.id);

      const evidence = await registerEvidence(pool, analyst, { runId: run.id, incidentId, evidenceType: "log", title: "Security.evtx" });
      const observation = await createObservation(pool, analyst, {
        runId: run.id, incidentId, title: "4624 type 10", description: "RDP logon", observedAt: "2026-03-03T01:02:03.000Z", evidenceIds: [evidence.id]
      });
      const finding = await createFinding(pool, analyst, { incidentId, title: "RDP access", status: "draft" });
      await setFindingObservations(pool, analyst, incidentId, finding.id, [observation.id]);
      await updateFinding(pool, analyst, incidentId, finding.id, { status: "confirmed" });

      const event = await promotedEvent(finding.id);
      expect(new Date(event.event_time).toISOString()).toBe("2026-03-03T01:02:03.000Z");
      expect(event.time_basis).toBe("derived");
    });
  });

  describe("incident milestones", () => {
    it("stamps detection on creation and each phase on its status change", async () => {
      const incident = await createIncident(pool, commander, { caseId, name: "Ransomware", status: "open" });
      expect(incident.detected_at).toBeTruthy();
      expect(incident.contained_at).toBeNull();

      const recovered = await updateIncident(pool, commander, incident.id, { status: "recovered" });
      expect(recovered.contained_at).toBeTruthy();
      expect(recovered.eradicated_at).toBeTruthy();
      expect(recovered.recovered_at).toBeTruthy();
      expect(recovered.closed_at).toBeNull();
    });

    it("keeps times that responders entered", () => {
      const values = resolveIncidentMilestones(
        { status: "open", contained_at: null, detected_at: "2026-01-01T00:00:00.000Z" },
        { containedAt: "2026-01-02T00:00:00.000Z" },
        "contained",
        "2026-01-05T00:00:00.000Z"
      );
      expect(values.contained_at).toBe("2026-01-02T00:00:00.000Z");
      expect(values.detected_at).toBe("2026-01-01T00:00:00.000Z");
    });

    it("reports detection-to-phase durations", () => {
      const rows = incidentMetricRows({ detected_at: "2026-01-01T00:00:00.000Z", contained_at: "2026-01-02T03:30:00.000Z" });
      expect(rows[0]).toEqual({ metric: "Time to contain", value: "1d 3h 30m" });
      expect(rows[1].value).toBe("Not recorded");
    });
  });

  describe("response actions", () => {
    it("records who performed a completed action and when", async () => {
      const planned = await createResponseAction(pool, analyst, incidentId, {
        actionType: "containment", title: "Isolate WS-01", target: "WS-01", status: "planned"
      });
      expect(planned.performed_at).toBeNull();

      const done = await updateResponseAction(pool, analyst, incidentId, String(planned.id), { status: "done" });
      expect(done.performed_at).toBeTruthy();
      expect(done.performed_by_user_id).toBe(analyst.id);
      expect(await listResponseActions(pool, analyst.id, incidentId)).toHaveLength(1);
    });

    it("rejects an invalid action type at the database", async () => {
      await expect(createResponseAction(pool, analyst, incidentId, { actionType: "hack-back", title: "No", status: "planned" }))
        .rejects.toBeTruthy();
    });
  });

  describe("indicator export", () => {
    it("neutralises spreadsheet formulas and quotes CSV cells", () => {
      const csv = indicatorsToCsv([
        { indicator_type: "other", value: "=HYPERLINK(\"http://x\")", description: "a,b" }
      ]);
      expect(csv.split("\r\n")[1]).toBe('other,"\'=HYPERLINK(""http://x"")",,,,,"a,b"');
    });

    it("maps indicator types to STIX 2.1 patterns and skips unmappable ones", () => {
      expect(stixPattern("ip", "10.0.0.5")).toBe("[ipv4-addr:value = '10.0.0.5']");
      expect(stixPattern("ip", "2001:db8::1")).toBe("[ipv6-addr:value = '2001:db8::1']");
      expect(stixPattern("file_hash", "D41D8CD98F00B204E9800998ECF8427E")).toBe("[file:hashes.'MD5' = 'd41d8cd98f00b204e9800998ecf8427e']");
      expect(stixPattern("registry", "HKLM\\Software\\Run")).toBe("[windows-registry-key:key = 'HKLM\\\\Software\\\\Run']");
      expect(stixPattern("domain", "it's.example")).toBe("[domain-name:value = 'it\\'s.example']");
      expect(stixPattern("host", "WS-01")).toBeNull();

      const id = randomUUID();
      const { bundle, skipped } = indicatorsToStixBundle([
        { id, indicator_type: "domain", value: "evil.example", confidence: "high", created_at: "2026-01-01T00:00:00.000Z" },
        { id: randomUUID(), indicator_type: "host", value: "WS-01" }
      ], { name: "Incident A" });
      expect(bundle.objects).toHaveLength(1);
      expect(bundle.objects[0]).toMatchObject({ id: `indicator--${id}`, spec_version: "2.1", confidence: 85, pattern_type: "stix" });
      expect(skipped).toEqual([{ indicatorType: "host", value: "WS-01" }]);
    });
  });
});

function makeUser(role: "analyst" | "commander"): AuthenticatedUser {
  return {
    id: randomUUID(), username: role, email: `${role}@local`, displayName: role[0].toUpperCase() + role.slice(1),
    globalRole: role, status: "active", mustChangePassword: false, isBootstrapAdmin: false
  };
}
