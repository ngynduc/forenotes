import { fetchWithSession } from "./session-state";
import type { TimeFilterRequest } from "@/lib/timeFilters";
import type { IncidentReport, LlmSettingsStatus, PdfTemplate, ReportContext, ReportTemplate } from "@shared/reportTypes";

const BASE = "/api";

export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  globalRole: string;
  status: string;
  mustChangePassword: boolean;
  isBootstrapAdmin: boolean;
}

export interface UserItem {
  id: string;
  username: string;
  email: string;
  displayName: string;
  globalRole: string;
  status: string;
  mustChangePassword?: boolean;
  isBootstrapAdmin?: boolean;
  lastLoginAt?: string;
}

export interface CreateUserInput {
  username?: string;
  email: string;
  displayName: string;
  globalRole: string;
  password?: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface MemberItem {
  userId: string;
  displayName: string;
  email: string;
  caseRole?: string;
  incidentRole?: string;
}

export interface CaseItem {
  id: string;
  caseName: string;
  clientName?: string;
  startDate?: string;
  endDate?: string;
  status: string;
  summary?: string;
  userCaseRole?: string;
  activeIncidents?: number;
  updatedAt?: string;
  createdAt?: string;
}

export interface CaseMemberCandidateItem {
  id: string;
  username: string;
  email: string;
  displayName: string;
}

export interface CreateCaseInput {
  caseName: string;
  clientName?: string;
  startDate?: string | null;
  endDate?: string | null;
  status: string;
  summary?: string;
  members?: Array<{ userId: string; caseRole: string }>;
}

export interface IncidentMilestones {
  detectedAt?: string | null;
  reportedAt?: string | null;
  containedAt?: string | null;
  eradicatedAt?: string | null;
  recoveredAt?: string | null;
  closedAt?: string | null;
}

export interface IncidentItem extends IncidentMilestones {
  id: string;
  caseId: string;
  name: string;
  summary?: string;
  severity: string;
  status: string;
  lessonsLearned?: string | null;
  updatedAt?: string;
  createdAt?: string;
}

export interface CreateIncidentInput extends IncidentMilestones {
  name: string;
  summary?: string;
  severity?: string;
  status: string;
  lessonsLearned?: string | null;
}

export interface ResponseActionItem {
  id: string;
  actionType: string;
  title: string;
  description?: string | null;
  target?: string | null;
  status: string;
  performedAt?: string | null;
  performedByUserId?: string | null;
  performedByDisplayName?: string | null;
  creatorDisplayName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateResponseActionInput {
  actionType: string;
  title: string;
  description?: string;
  target?: string;
  status: string;
  performedAt?: string | null;
  performedByUserId?: string | null;
}

export interface TagItem {
  id: string;
  name: string;
  color?: string;
}

export interface AttackTagItem {
  id: string;
  attackId: string;
  name: string;
  type: string;
  tactic?: string;
}

export interface EvidenceLinkItem {
  id: string;
  evidenceType: string;
  evidenceId: string;
  linkedByUserId: string;
  createdAt: string;
}

export interface FindingItem {
  id: string;
  title: string;
  description?: string;
  severity?: string;
  status: string;
  confidence?: string;
  impact?: string;
  recommendation?: string;
  occurredAt?: string | null;
  ownerUserId?: string;
  ownerDisplayName?: string;
  ownerStatus?: string;
  createdByUserId?: string;
  creatorDisplayName?: string;
  creatorEmail?: string;
  creatorStatus?: string;
  customTags?: TagItem[];
  attackTags?: AttackTagItem[];
  evidenceLinks?: EvidenceLinkItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateFindingInput {
  title: string;
  description?: string;
  severity?: string;
  status: string;
  confidence?: string;
  impact?: string;
  recommendation?: string;
  occurredAt?: string | null;
  ownerUserId?: string;
}

export interface TimelineEventItem {
  id: string;
  eventTime: string;
  title: string;
  description?: string;
  source?: string;
  rawEvidenceRef?: string;
  systemId?: string;
  accountId?: string;
  ownerUserId?: string;
  eventRole?: "primary" | "supporting";
  primaryEventId?: string | null;
  primaryEventTitle?: string;
  sourceFindingId?: string | null;
  timeBasis?: "evidence" | "derived" | "unverified" | null;
  ownerDisplayName?: string;
  ownerStatus?: string;
  createdByUserId?: string;
  creatorDisplayName?: string;
  creatorEmail?: string;
  creatorStatus?: string;
  customTags?: TagItem[];
  attackTags?: AttackTagItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTimelineEventInput {
  title: string;
  eventTime: string;
  description?: string;
  source?: string;
  rawEvidenceRef?: string;
  systemId?: string;
  accountId?: string;
  ownerUserId?: string;
  eventRole?: "primary" | "supporting";
  primaryEventId?: string | null;
}

export interface TaskItem {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  ownerUserId?: string;
  assigneeUserId?: string;
  dueAt?: string;
  updatedAt?: string;
}

export interface TaskNote {
  content: string;
  updatedAt?: string;
}

export interface UploadedTaskNoteImage {
  id: string;
  url: string;
  filename: string;
}

export interface UploadedReportImage {
  id: string;
  url: string;
  filename: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status: string;
  priority: string;
  ownerUserId?: string;
  assigneeUserId?: string;
  dueAt?: string | null;
}

export interface QueryItem {
  id: string;
  name: string;
  language: string;
  description?: string;
  queryBody: string;
  ownerUserId?: string;
  updatedAt?: string;
}

export interface CreateQueryInput {
  name: string;
  language: string;
  description?: string;
  queryBody: string;
  ownerUserId?: string;
}

export interface IndicatorItem {
  id: string;
  indicatorType: string;
  value: string;
  description?: string;
  confidence?: string;
  source?: string;
  firstSeenAt?: string;
  lastSeenAt?: string;
  updatedAt?: string;
}

export interface CreateIndicatorInput {
  indicatorType: string;
  value: string;
  description?: string;
  confidence?: string;
  source?: string;
  firstSeenAt?: string | null;
  lastSeenAt?: string | null;
}

export interface SystemItem {
  id: string;
  hostname: string;
  ipAddress?: string;
  os?: string;
  status?: string;
  owner?: string;
  notes?: string;
  updatedAt?: string;
}

export interface CreateSystemInput {
  hostname: string;
  ipAddress?: string;
  os?: string;
  status?: string;
  owner?: string;
  notes?: string;
}

export interface AccountItem {
  id: string;
  username: string;
  domain?: string;
  status?: string;
  owner?: string;
  notes?: string;
  updatedAt?: string;
}

export interface CreateAccountInput {
  username: string;
  domain?: string;
  status?: string;
  owner?: string;
  notes?: string;
}

export interface CustomTagItem {
  id: string;
  name: string;
  color?: string;
  updatedAt?: string;
}

export interface EntityLinkItem {
  id: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  linkType: string;
}

export interface CreateEntityLinkInput {
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  linkType: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body?: string;
  eventType: string;
  entityType: string;
  entityId: string;
  unseen: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  afterJson?: unknown;
  source?: string;
  createdAt: string;
}

export interface SearchResultItem {
  entityType: string;
  entityId: string;
  title: string;
  caseName: string;
  incidentName: string;
  snippet?: string;
}

export interface SearchResponse {
  results: SearchResultItem[];
}

export interface McpTokenItem {
  id: string;
  label: string;
  scope: "read_only" | "read_write";
  tokenPrefix: string;
  expiresAt: string;
  revokedAt?: string | null;
  lastUsedAt?: string | null;
  createdAt: string;
}

export interface InvestigationRecord {
  id: string;
  caseId?: string;
  incidentId?: string | null;
  runId?: string;
  title?: string;
  description?: string | null;
  severity?: string | null;
  objective?: string;
  summary?: string | null;
  status?: string;
  evidenceType?: string;
  evidenceIds?: string[];
  observationIds?: string[];
  toolName?: string;
  outcome?: string;
  errorSummary?: string | null;
  clientName?: string | null;
  sourceLocator?: string | null;
  observedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateReportTemplateInput {
  name: string;
  reportType: "daily" | "incident";
  content: string;
}

export interface GenerateReportInput {
  templateId: string;
  reportType: "daily" | "incident";
  date?: string;
  timezone?: string;
  useLlm?: boolean;
}

export type ReportChatEvent =
  | { type: "text"; delta: string }
  | { type: "tool"; id: string; name: string; args: unknown; status: "done" | "error"; summary: string }
  | { type: "done" }
  | { type: "error"; message: string };

export interface CreateReportInput {
  templateId?: string;
  title: string;
  reportType: "daily" | "incident";
  reportDate?: string | null;
  timezone?: string | null;
  markdown: string;
  generationMode: "deterministic" | "llm";
  generatedContext?: ReportContext;
  unresolvedPlaceholders?: string[];
}

export interface SaveLlmSettingsInput {
  provider: string;
  baseUrl?: string;
  model: string;
  systemPrompt?: string;
  apiKey?: string;
  customHeaders?: Array<{ name: string; value: string }>;
}

export interface CreatePdfTemplateInput {
  name: string;
  description?: string;
  scope: "global" | "incident";
  incidentId?: string | null;
  htmlTemplate: string;
  css?: string;
  isDefault?: boolean;
}

interface RawCurrentUser {
  id: string;
  username?: string;
  email: string;
  displayName?: string;
  display_name?: string;
  globalRole?: string;
  global_role?: string;
  status: string;
  mustChangePassword?: boolean;
  must_change_password?: boolean;
  isBootstrapAdmin?: boolean;
  is_bootstrap_admin?: boolean;
}

interface RawUserItem {
  id: string;
  username?: string;
  email: string;
  display_name?: string;
  global_role?: string;
  status: string;
  must_change_password?: boolean;
  is_bootstrap_admin?: boolean;
  last_login_at?: string;
}

interface RawMemberItem {
  user_id: string;
  display_name?: string;
  email: string;
  case_role?: string;
  incident_role?: string;
}

interface RawCaseItem {
  id: string;
  case_name: string;
  client_name?: string;
  start_date?: string;
  end_date?: string;
  status: string;
  summary?: string;
  user_case_role?: string;
  active_incidents?: number;
  updated_at?: string;
  created_at?: string;
}

interface RawIncidentItem {
  id: string;
  case_id: string;
  name: string;
  summary?: string;
  severity: string;
  status: string;
  detected_at?: string | null;
  reported_at?: string | null;
  contained_at?: string | null;
  eradicated_at?: string | null;
  recovered_at?: string | null;
  closed_at?: string | null;
  lessons_learned?: string | null;
  updated_at?: string;
  created_at?: string;
}

interface RawResponseActionItem {
  id: string;
  action_type: string;
  title: string;
  description?: string | null;
  target?: string | null;
  status: string;
  performed_at?: string | null;
  performed_by_user_id?: string | null;
  performed_by_display_name?: string | null;
  creator_display_name?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface RawTagItem {
  id: string;
  name: string;
  color?: string;
}

interface RawAttackTagItem {
  id: string;
  attack_id: string;
  name: string;
  type: string;
  tactic?: string;
}

interface RawFindingItem {
  id: string;
  title: string;
  description?: string;
  severity?: string;
  status: string;
  confidence?: string;
  impact?: string;
  recommendation?: string;
  occurred_at?: string | null;
  owner_user_id?: string;
  owner_display_name?: string;
  owner_status?: string;
  created_by_user_id?: string;
  creator_display_name?: string;
  creator_email?: string;
  creator_status?: string;
  custom_tags?: RawTagItem[];
  attack_tags?: RawAttackTagItem[];
  evidence_links?: Array<{
    id: string;
    evidence_type: string;
    evidence_id: string;
    linked_by_user_id: string;
    created_at: string;
  }>;
  created_at?: string;
  updated_at?: string;
}

interface RawTimelineEventItem {
  id: string;
  event_time: string;
  title: string;
  description?: string;
  source?: string;
  raw_evidence_ref?: string;
  system_id?: string;
  account_id?: string;
  owner_user_id?: string;
  event_role?: "primary" | "supporting";
  primary_event_id?: string | null;
  primary_event_title?: string;
  source_finding_id?: string | null;
  time_basis?: "evidence" | "derived" | "unverified" | null;
  owner_display_name?: string;
  owner_status?: string;
  created_by_user_id?: string;
  creator_display_name?: string;
  creator_email?: string;
  creator_status?: string;
  custom_tags?: RawTagItem[];
  attack_tags?: RawAttackTagItem[];
  created_at?: string;
  updated_at?: string;
}

interface RawTaskItem {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  owner_user_id?: string;
  assignee_user_id?: string;
  due_at?: string;
  updated_at?: string;
}

interface RawQueryItem {
  id: string;
  name: string;
  language: string;
  description?: string;
  query_body: string;
  owner_user_id?: string;
  updated_at?: string;
}

interface RawIndicatorItem {
  id: string;
  indicator_type: string;
  value: string;
  description?: string;
  confidence?: string;
  source?: string;
  first_seen_at?: string;
  last_seen_at?: string;
  updated_at?: string;
}

interface RawSystemItem {
  id: string;
  hostname: string;
  ip_address?: string;
  os?: string;
  status?: string;
  owner?: string;
  notes?: string;
  updated_at?: string;
}

interface RawAccountItem {
  id: string;
  username: string;
  domain?: string;
  status?: string;
  owner?: string;
  notes?: string;
  updated_at?: string;
}

interface RawCustomTagItem {
  id: string;
  name: string;
  color?: string;
  updated_at?: string;
}

interface RawEntityLinkItem {
  id: string;
  source_type: string;
  source_id: string;
  target_type: string;
  target_id: string;
  link_type: string;
}

interface RawEntityLinksResponse {
  entityLinks?: RawEntityLinkItem[];
  links?: RawEntityLinkItem[];
}

interface RawNotificationItem {
  id: string;
  title: string;
  body?: string | null;
  event_type: string;
  entity_type: string;
  entity_id: string;
  unseen: boolean;
  created_at: string;
}

interface RawAuditLogItem {
  id: string;
  actor_user_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  after_json?: unknown;
  source?: string;
  created_at: string;
}

interface RawSearchResultItem {
  entity_type: string;
  entity_id: string;
  title: string;
  case_name: string;
  incident_name: string;
  snippet?: string;
}

interface RawReportTemplate {
  id: string;
  incident_id: string;
  name: string;
  report_type: "daily" | "incident";
  content: string;
  created_by_user_id: string;
  created_at: string;
  updated_at: string;
}

interface RawIncidentReport {
  id: string;
  incident_id: string;
  template_id?: string | null;
  title: string;
  report_type: "daily" | "incident";
  report_date?: string | null;
  timezone?: string | null;
  markdown: string;
  generation_mode: "deterministic" | "llm";
  generated_context: ReportContext;
  unresolved_placeholders?: string[];
  created_by_user_id: string;
  updated_by_user_id?: string | null;
  created_at: string;
  updated_at: string;
}

interface RawPdfTemplate {
  id: string;
  name: string;
  description?: string | null;
  scope: "global" | "incident";
  incidentId?: string | null;
  incident_id?: string | null;
  htmlTemplate?: string;
  html_template?: string;
  css: string;
  isDefault?: boolean;
  is_default?: boolean;
  createdBy?: string;
  created_by?: string;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

function normalizeCurrentUser(user: RawCurrentUser): CurrentUser {
  return {
    id: user.id,
    username: user.username ?? user.email,
    email: user.email,
    displayName: user.displayName ?? user.display_name ?? user.email,
    globalRole: user.globalRole ?? user.global_role ?? "analyst",
    status: user.status,
    mustChangePassword: user.mustChangePassword ?? user.must_change_password ?? false,
    isBootstrapAdmin: user.isBootstrapAdmin ?? user.is_bootstrap_admin ?? false,
  };
}

function normalizeUser(user: RawUserItem): UserItem {
  return {
    id: user.id,
    username: user.username ?? user.email,
    email: user.email,
    displayName: user.display_name ?? user.email,
    globalRole: user.global_role ?? "analyst",
    status: user.status,
    mustChangePassword: user.must_change_password,
    isBootstrapAdmin: user.is_bootstrap_admin,
    lastLoginAt: user.last_login_at,
  };
}

function normalizeMember(member: RawMemberItem): MemberItem {
  return {
    userId: member.user_id,
    displayName: member.display_name ?? member.email,
    email: member.email,
    caseRole: member.case_role,
    incidentRole: member.incident_role,
  };
}

function normalizeCase(item: RawCaseItem): CaseItem {
  return {
    id: item.id,
    caseName: item.case_name,
    clientName: item.client_name,
    startDate: item.start_date,
    endDate: item.end_date,
    status: item.status,
    summary: item.summary,
    userCaseRole: item.user_case_role,
    activeIncidents: item.active_incidents,
    updatedAt: item.updated_at,
    createdAt: item.created_at,
  };
}

function normalizeIncident(item: RawIncidentItem): IncidentItem {
  return {
    id: item.id,
    caseId: item.case_id,
    name: item.name,
    summary: item.summary,
    severity: item.severity,
    status: item.status,
    detectedAt: item.detected_at,
    reportedAt: item.reported_at,
    containedAt: item.contained_at,
    eradicatedAt: item.eradicated_at,
    recoveredAt: item.recovered_at,
    closedAt: item.closed_at,
    lessonsLearned: item.lessons_learned,
    updatedAt: item.updated_at,
    createdAt: item.created_at,
  };
}

function normalizeResponseAction(item: RawResponseActionItem): ResponseActionItem {
  return {
    id: item.id,
    actionType: item.action_type,
    title: item.title,
    description: item.description,
    target: item.target,
    status: item.status,
    performedAt: item.performed_at,
    performedByUserId: item.performed_by_user_id,
    performedByDisplayName: item.performed_by_display_name,
    creatorDisplayName: item.creator_display_name,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function normalizeTag(item: RawTagItem): TagItem {
  return {
    id: item.id,
    name: item.name,
    color: item.color,
  };
}

function normalizeAttackTag(item: RawAttackTagItem): AttackTagItem {
  return {
    id: item.id,
    attackId: item.attack_id,
    name: item.name,
    type: item.type,
    tactic: item.tactic,
  };
}

function normalizeFinding(item: RawFindingItem): FindingItem {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    severity: item.severity,
    status: item.status,
    confidence: item.confidence,
    impact: item.impact,
    recommendation: item.recommendation,
    occurredAt: item.occurred_at,
    ownerUserId: item.owner_user_id,
    ownerDisplayName: item.owner_display_name,
    ownerStatus: item.owner_status,
    createdByUserId: item.created_by_user_id,
    creatorDisplayName: item.creator_display_name,
    creatorEmail: item.creator_email,
    creatorStatus: item.creator_status,
    customTags: item.custom_tags?.map(normalizeTag),
    attackTags: item.attack_tags?.map(normalizeAttackTag),
    evidenceLinks: item.evidence_links?.map((link) => ({
      id: link.id,
      evidenceType: link.evidence_type,
      evidenceId: link.evidence_id,
      linkedByUserId: link.linked_by_user_id,
      createdAt: link.created_at,
    })),
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function normalizeTimelineEvent(item: RawTimelineEventItem): TimelineEventItem {
  return {
    id: item.id,
    eventTime: item.event_time,
    title: item.title,
    description: item.description,
    source: item.source,
    rawEvidenceRef: item.raw_evidence_ref,
    systemId: item.system_id,
    accountId: item.account_id,
    ownerUserId: item.owner_user_id,
    eventRole: item.event_role ?? "primary",
    primaryEventId: item.primary_event_id,
    primaryEventTitle: item.primary_event_title,
    sourceFindingId: item.source_finding_id,
    timeBasis: item.time_basis,
    ownerDisplayName: item.owner_display_name,
    ownerStatus: item.owner_status,
    createdByUserId: item.created_by_user_id,
    creatorDisplayName: item.creator_display_name,
    creatorEmail: item.creator_email,
    creatorStatus: item.creator_status,
    customTags: item.custom_tags?.map(normalizeTag),
    attackTags: item.attack_tags?.map(normalizeAttackTag),
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function normalizeTask(item: RawTaskItem): TaskItem {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    status: item.status,
    priority: item.priority,
    ownerUserId: item.owner_user_id,
    assigneeUserId: item.assignee_user_id,
    dueAt: item.due_at,
    updatedAt: item.updated_at,
  };
}

function normalizeQuery(item: RawQueryItem): QueryItem {
  return {
    id: item.id,
    name: item.name,
    language: item.language,
    description: item.description,
    queryBody: item.query_body,
    ownerUserId: item.owner_user_id,
    updatedAt: item.updated_at,
  };
}

function normalizeIndicator(item: RawIndicatorItem): IndicatorItem {
  return {
    id: item.id,
    indicatorType: item.indicator_type,
    value: item.value,
    description: item.description,
    confidence: item.confidence,
    source: item.source,
    firstSeenAt: item.first_seen_at,
    lastSeenAt: item.last_seen_at,
    updatedAt: item.updated_at,
  };
}

function normalizeSystem(item: RawSystemItem): SystemItem {
  return {
    id: item.id,
    hostname: item.hostname,
    ipAddress: item.ip_address,
    os: item.os,
    status: item.status,
    owner: item.owner,
    notes: item.notes,
    updatedAt: item.updated_at,
  };
}

function normalizeAccount(item: RawAccountItem): AccountItem {
  return {
    id: item.id,
    username: item.username,
    domain: item.domain,
    status: item.status,
    owner: item.owner,
    notes: item.notes,
    updatedAt: item.updated_at,
  };
}

function normalizeCustomTag(item: RawCustomTagItem): CustomTagItem {
  return {
    id: item.id,
    name: item.name,
    color: item.color,
    updatedAt: item.updated_at,
  };
}

function normalizeEntityLink(item: RawEntityLinkItem): EntityLinkItem {
  return {
    id: item.id,
    sourceType: item.source_type,
    sourceId: item.source_id,
    targetType: item.target_type,
    targetId: item.target_id,
    linkType: item.link_type,
  };
}

function normalizeNotification(item: RawNotificationItem): NotificationItem {
  return {
    id: item.id,
    title: item.title,
    body: item.body ?? undefined,
    eventType: item.event_type,
    entityType: item.entity_type,
    entityId: item.entity_id,
    unseen: item.unseen,
    createdAt: item.created_at,
  };
}

function normalizeAuditLog(item: RawAuditLogItem): AuditLogItem {
  return {
    id: item.id,
    actorUserId: item.actor_user_id,
    action: item.action,
    entityType: item.entity_type,
    entityId: item.entity_id,
    afterJson: item.after_json,
    source: item.source,
    createdAt: item.created_at,
  };
}

function normalizeSearchResult(item: RawSearchResultItem): SearchResultItem {
  return {
    entityType: item.entity_type,
    entityId: item.entity_id,
    title: item.title,
    caseName: item.case_name,
    incidentName: item.incident_name,
    snippet: item.snippet,
  };
}

function normalizeReportTemplate(item: RawReportTemplate): ReportTemplate {
  return {
    id: item.id,
    incidentId: item.incident_id,
    name: item.name,
    reportType: item.report_type,
    content: item.content,
    createdByUserId: item.created_by_user_id,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function normalizeReport(item: RawIncidentReport): IncidentReport {
  return {
    id: item.id,
    incidentId: item.incident_id,
    templateId: item.template_id,
    title: item.title,
    reportType: item.report_type,
    reportDate: item.report_date,
    timezone: item.timezone,
    markdown: item.markdown,
    generationMode: item.generation_mode,
    generatedContext: item.generated_context,
    unresolvedPlaceholders: item.unresolved_placeholders ?? [],
    createdByUserId: item.created_by_user_id,
    updatedByUserId: item.updated_by_user_id,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

function normalizePdfTemplate(item: RawPdfTemplate): PdfTemplate {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    scope: item.scope,
    incidentId: item.incidentId ?? item.incident_id,
    htmlTemplate: item.htmlTemplate ?? item.html_template ?? "",
    css: item.css,
    isDefault: item.isDefault ?? item.is_default ?? false,
    createdBy: item.createdBy ?? item.created_by ?? "",
    createdAt: item.createdAt ?? item.created_at ?? "",
    updatedAt: item.updatedAt ?? item.updated_at ?? "",
  };
}

class ApiClient {
  private headers(): Record<string, string> {
    return {};
  }

  private withQueryParams(path: string, params?: Record<string, string | undefined>) {
    if (!params) {
      return path;
    }

    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) {
        query.set(key, value);
      }
    }

    const serialized = query.toString();
    return serialized ? `${path}?${serialized}` : path;
  }

  private async request<T>(url: string, method: string = "GET", body?: unknown): Promise<T> {
    const headers: Record<string, string> = { ...this.headers() };
    if (body) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetchWithSession(`${BASE}${url}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "include",
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      const msg = payload?.error ?? `${method} ${url} failed`;
      throw new Error(msg);
    }
    if (res.status === 204) return {} as T;
    return res.json();
  }

  getMe = async () => {
    const payload = await this.request<{ user: RawCurrentUser; permissions: string[] }>("/auth/me");
    return { user: normalizeCurrentUser(payload.user), permissions: payload.permissions };
  };

  login = async (data: LoginInput) => {
    const payload = await this.request<{ user: RawCurrentUser }>("/auth/login", "POST", data);
    return { user: normalizeCurrentUser(payload.user) };
  };

  logout = async () => {
    await this.request<void>("/auth/logout", "POST");
  };

  listUsers = async () => {
    const payload = await this.request<{ users: RawUserItem[] }>("/users");
    return { users: payload.users.map(normalizeUser) };
  };

  listCaseMemberCandidates = async (caseId: string): Promise<{ users: CaseMemberCandidateItem[] }> => {
    const payload = await this.request<{
      users: Array<{ id: string; username: string; email: string; display_name: string }>;
    }>(`/cases/${caseId}/member-candidates`);
    return {
      users: payload.users.map((user) => ({
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.display_name,
      })),
    };
  };

  createUser = async (data: CreateUserInput) => {
    const payload = await this.request<{ user: RawUserItem }>("/users", "POST", data);
    return { user: normalizeUser(payload.user) };
  };

  listCases = async () => {
    const payload = await this.request<{ cases: RawCaseItem[] }>("/cases");
    return { cases: payload.cases.map(normalizeCase) };
  };

  createCase = async (data: CreateCaseInput) => {
    const payload = await this.request<{ case: RawCaseItem }>("/cases", "POST", data);
    return { case: normalizeCase(payload.case) };
  };

  updateCase = async (id: string, data: Partial<CreateCaseInput>) => {
    const payload = await this.request<{ case: RawCaseItem }>(`/cases/${id}`, "PATCH", data);
    return { case: normalizeCase(payload.case) };
  };

  getCaseMembers = async (caseId: string) => {
    const payload = await this.request<{ members: RawMemberItem[] }>(`/cases/${caseId}/members`);
    return { members: payload.members.map(normalizeMember) };
  };

  addCaseMember = (caseId: string, data: { userId: string; caseRole: string }) =>
    this.request(`/cases/${caseId}/members`, "POST", data);

  updateCaseMember = (caseId: string, userId: string, data: { caseRole: string }) =>
    this.request(`/cases/${caseId}/members/${userId}`, "PATCH", data);

  removeCaseMember = (caseId: string, userId: string) =>
    this.request(`/cases/${caseId}/members/${userId}`, "DELETE");

  changePassword = (data: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    this.request("/auth/change-password", "POST", data);

  resetUserPassword = (userId: string, data: { newPassword: string; confirmPassword: string }) =>
    this.request(`/users/${userId}/reset-password`, "POST", data);

  listIncidents = async (caseId: string) => {
    const payload = await this.request<{ incidents: RawIncidentItem[] }>(`/cases/${caseId}/incidents`);
    return { incidents: payload.incidents.map(normalizeIncident) };
  };

  createIncident = async (caseId: string, data: CreateIncidentInput) => {
    const payload = await this.request<{ incident: RawIncidentItem }>(`/cases/${caseId}/incidents`, "POST", data);
    return { incident: normalizeIncident(payload.incident) };
  };

  updateIncident = async (id: string, data: Partial<CreateIncidentInput>) => {
    const payload = await this.request<{ incident: RawIncidentItem }>(`/incidents/${id}`, "PATCH", data);
    return { incident: normalizeIncident(payload.incident) };
  };

  getIncidentMembers = async (incidentId: string) => {
    const payload = await this.request<{ members: RawMemberItem[] }>(`/incidents/${incidentId}/members`);
    return { members: payload.members.map(normalizeMember) };
  };

  listFindings = async (incidentId: string, filter?: TimeFilterRequest | null) => {
    const payload = await this.request<{ findings: RawFindingItem[] }>(
      this.withQueryParams(`/incidents/${incidentId}/findings`, {
        field: filter?.field,
        start: filter?.start,
        end: filter?.end,
      })
    );
    return { findings: payload.findings.map(normalizeFinding) };
  };

  createFinding = async (incidentId: string, data: CreateFindingInput) => {
    const payload = await this.request<{ finding: RawFindingItem }>(`/incidents/${incidentId}/findings`, "POST", data);
    return { finding: normalizeFinding(payload.finding) };
  };

  updateFinding = async (incidentId: string, id: string, data: Partial<CreateFindingInput>) => {
    const payload = await this.request<{ finding: RawFindingItem }>(`/incidents/${incidentId}/findings/${id}`, "PATCH", data);
    return { finding: normalizeFinding(payload.finding) };
  };

  deleteFinding = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/findings/${id}`, "DELETE");

  listTimelineEvents = async (incidentId: string, filter?: TimeFilterRequest | null) => {
    const payload = await this.request<{ timelineEvents: RawTimelineEventItem[] }>(
      this.withQueryParams(`/incidents/${incidentId}/timeline-events`, {
        field: filter?.field,
        start: filter?.start,
        end: filter?.end,
      })
    );
    return { timelineEvents: payload.timelineEvents.map(normalizeTimelineEvent) };
  };

  createTimelineEvent = async (incidentId: string, data: CreateTimelineEventInput) => {
    const payload = await this.request<{ timelineEvent: RawTimelineEventItem }>(`/incidents/${incidentId}/timeline-events`, "POST", data);
    return { timelineEvent: normalizeTimelineEvent(payload.timelineEvent) };
  };

  updateTimelineEvent = async (incidentId: string, id: string, data: Partial<CreateTimelineEventInput>) => {
    const payload = await this.request<{ timelineEvent: RawTimelineEventItem }>(`/incidents/${incidentId}/timeline-events/${id}`, "PATCH", data);
    return { timelineEvent: normalizeTimelineEvent(payload.timelineEvent) };
  };

  deleteTimelineEvent = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/timeline-events/${id}`, "DELETE");

  listTasks = async (incidentId: string) => {
    const payload = await this.request<{ tasks: RawTaskItem[] }>(`/incidents/${incidentId}/tasks`);
    return { tasks: payload.tasks.map(normalizeTask) };
  };

  createTask = async (incidentId: string, data: CreateTaskInput) => {
    const payload = await this.request<{ task: RawTaskItem }>(`/incidents/${incidentId}/tasks`, "POST", data);
    return { task: normalizeTask(payload.task) };
  };

  updateTask = async (incidentId: string, id: string, data: Partial<CreateTaskInput>) => {
    const payload = await this.request<{ task: RawTaskItem }>(`/incidents/${incidentId}/tasks/${id}`, "PATCH", data);
    return { task: normalizeTask(payload.task) };
  };

  deleteTask = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/tasks/${id}`, "DELETE");

  getTaskNote = (incidentId: string, taskId: string) =>
    this.request<TaskNote>(`/incidents/${incidentId}/tasks/${taskId}/notes`);

  updateTaskNote = (incidentId: string, taskId: string, content: string) =>
    this.request<TaskNote>(`/incidents/${incidentId}/tasks/${taskId}/notes`, "PUT", { content });

  uploadTaskNoteImage = async (incidentId: string, taskId: string, file: File) => {
    const res = await fetchWithSession(`${BASE}/incidents/${incidentId}/tasks/${taskId}/notes/images`, {
      method: "POST",
      credentials: "include",
      headers: {
        ...this.headers(),
        "Content-Type": file.type,
        "x-filename": file.name || "image",
      },
      body: file,
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      const msg = payload?.error ?? `POST /incidents/${incidentId}/tasks/${taskId}/notes/images failed`;
      throw new Error(msg);
    }
    return res.json() as Promise<UploadedTaskNoteImage>;
  };

  uploadReportImage = async (incidentId: string, file: File) => {
    const res = await fetchWithSession(`${BASE}/incidents/${incidentId}/report-images`, {
      method: "POST",
      credentials: "include",
      headers: {
        ...this.headers(),
        "Content-Type": file.type,
        "x-filename": file.name || "image",
      },
      body: file,
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      const msg = payload?.error ?? `POST /incidents/${incidentId}/report-images failed`;
      throw new Error(msg);
    }
    return res.json() as Promise<UploadedReportImage>;
  };

  listQueries = async (incidentId: string) => {
    const payload = await this.request<{ queries: RawQueryItem[] }>(`/incidents/${incidentId}/queries`);
    return { queries: payload.queries.map(normalizeQuery) };
  };

  createQuery = async (incidentId: string, data: CreateQueryInput) => {
    const payload = await this.request<{ query: RawQueryItem }>(`/incidents/${incidentId}/queries`, "POST", data);
    return { query: normalizeQuery(payload.query) };
  };

  updateQuery = async (incidentId: string, id: string, data: Partial<CreateQueryInput>) => {
    const payload = await this.request<{ query: RawQueryItem }>(`/incidents/${incidentId}/queries/${id}`, "PATCH", data);
    return { query: normalizeQuery(payload.query) };
  };

  deleteQuery = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/queries/${id}`, "DELETE");

  listResponseActions = async (incidentId: string) => {
    const payload = await this.request<{ responseActions: RawResponseActionItem[] }>(`/incidents/${incidentId}/response-actions`);
    return { responseActions: payload.responseActions.map(normalizeResponseAction) };
  };

  createResponseAction = async (incidentId: string, data: CreateResponseActionInput) => {
    const payload = await this.request<{ responseAction: RawResponseActionItem }>(`/incidents/${incidentId}/response-actions`, "POST", data);
    return { responseAction: normalizeResponseAction(payload.responseAction) };
  };

  updateResponseAction = async (incidentId: string, id: string, data: Partial<CreateResponseActionInput>) => {
    const payload = await this.request<{ responseAction: RawResponseActionItem }>(`/incidents/${incidentId}/response-actions/${id}`, "PATCH", data);
    return { responseAction: normalizeResponseAction(payload.responseAction) };
  };

  deleteResponseAction = (incidentId: string, id: string) =>
    this.request<void>(`/incidents/${incidentId}/response-actions/${id}`, "DELETE");

  /** Downloads the incident's indicators as CSV or a STIX 2.1 bundle. */
  downloadIndicators = async (incidentId: string, format: "csv" | "stix") => {
    const res = await fetchWithSession(`${BASE}/incidents/${incidentId}/indicators/export?format=${format}`, {
      headers: { ...this.headers() },
      credentials: "include",
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload?.error ?? "Indicator export failed");
    }
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `indicators.${format === "stix" ? "stix.json" : "csv"}`;
    return { blob: await res.blob(), fileName, skipped: Number(res.headers.get("X-Forenotes-Skipped-Indicators") ?? 0) };
  };

  createInvestigationRecord = (
    caseId: string,
    collection: "evidence" | "observations" | "hypotheses",
    data: Record<string, unknown>
  ) => this.request<Record<string, InvestigationRecord>>(`/cases/${caseId}/investigation/${collection}`, "POST", data);

  getFindingObservations = (incidentId: string, findingId: string) =>
    this.request<{ findingId: string; observationIds: string[] }>(`/incidents/${incidentId}/findings/${findingId}/observations`);

  setFindingObservations = (incidentId: string, findingId: string, observationIds: string[]) =>
    this.request<{ findingId: string; observationIds: string[] }>(`/incidents/${incidentId}/findings/${findingId}/observations`, "PUT", { observationIds });

  listIndicators = async (incidentId: string) => {
    const payload = await this.request<{ indicators: RawIndicatorItem[] }>(`/incidents/${incidentId}/indicators`);
    return { indicators: payload.indicators.map(normalizeIndicator) };
  };

  createIndicator = async (incidentId: string, data: CreateIndicatorInput) => {
    const payload = await this.request<{ indicator: RawIndicatorItem }>(`/incidents/${incidentId}/indicators`, "POST", data);
    return { indicator: normalizeIndicator(payload.indicator) };
  };

  updateIndicator = async (incidentId: string, id: string, data: Partial<CreateIndicatorInput>) => {
    const payload = await this.request<{ indicator: RawIndicatorItem }>(`/incidents/${incidentId}/indicators/${id}`, "PATCH", data);
    return { indicator: normalizeIndicator(payload.indicator) };
  };

  deleteIndicator = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/indicators/${id}`, "DELETE");

  listSystems = async (incidentId: string) => {
    const payload = await this.request<{ systems: RawSystemItem[] }>(`/incidents/${incidentId}/systems`);
    return { systems: payload.systems.map(normalizeSystem) };
  };

  createSystem = async (incidentId: string, data: CreateSystemInput) => {
    const payload = await this.request<{ system: RawSystemItem }>(`/incidents/${incidentId}/systems`, "POST", data);
    return { system: normalizeSystem(payload.system) };
  };

  updateSystem = async (incidentId: string, id: string, data: Partial<CreateSystemInput>) => {
    const payload = await this.request<{ system: RawSystemItem }>(`/incidents/${incidentId}/systems/${id}`, "PATCH", data);
    return { system: normalizeSystem(payload.system) };
  };

  deleteSystem = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/systems/${id}`, "DELETE");

  listAccounts = async (incidentId: string) => {
    const payload = await this.request<{ accounts: RawAccountItem[] }>(`/incidents/${incidentId}/accounts`);
    return { accounts: payload.accounts.map(normalizeAccount) };
  };

  createAccount = async (incidentId: string, data: CreateAccountInput) => {
    const payload = await this.request<{ account: RawAccountItem }>(`/incidents/${incidentId}/accounts`, "POST", data);
    return { account: normalizeAccount(payload.account) };
  };

  updateAccount = async (incidentId: string, id: string, data: Partial<CreateAccountInput>) => {
    const payload = await this.request<{ account: RawAccountItem }>(`/incidents/${incidentId}/accounts/${id}`, "PATCH", data);
    return { account: normalizeAccount(payload.account) };
  };

  deleteAccount = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/accounts/${id}`, "DELETE");

  listAttackTags = async () => {
    const payload = await this.request<{ attackTags: RawAttackTagItem[] }>("/attack-tags");
    return { attackTags: payload.attackTags.map(normalizeAttackTag) };
  };

  listCustomTags = async (caseId: string) => {
    const payload = await this.request<{ customTags: RawCustomTagItem[] }>(`/cases/${caseId}/custom-tags`);
    return { customTags: payload.customTags.map(normalizeCustomTag) };
  };

  listFindingTags = async (incidentId: string, findingId: string) => {
    const payload = await this.request<{ attackTags: RawAttackTagItem[]; customTags: RawTagItem[] }>(
      `/incidents/${incidentId}/findings/${findingId}/tags`
    );
    return {
      attackTags: payload.attackTags.map(normalizeAttackTag),
      customTags: payload.customTags.map(normalizeTag),
    };
  };

  detachEntityTag = (incidentId: string, sourceType: "finding" | "timeline_event" | "query", sourceId: string, kind: "attack" | "custom", tagId: string) => {
    const collection = { finding: "findings", timeline_event: "timeline-events", query: "queries" }[sourceType];
    return this.request(`/incidents/${incidentId}/${collection}/${sourceId}/${kind}-tags/${tagId}`, "DELETE");
  };

  attachAttackTagToQuery = (incidentId: string, queryId: string, attackTagId: string) =>
    this.request(`/incidents/${incidentId}/queries/${queryId}/attack-tags`, "POST", { attackTagId });

  listQueryTags = async (incidentId: string, queryId: string) => {
    const payload = await this.request<{ attackTags: RawAttackTagItem[] }>(`/incidents/${incidentId}/queries/${queryId}/tags`);
    return { customTags: [], attackTags: payload.attackTags.map(normalizeAttackTag) };
  };

  attachAttackTagToFinding = (incidentId: string, findingId: string, attackTagId: string) =>
    this.request(`/incidents/${incidentId}/findings/${findingId}/attack-tags`, "POST", { attackTagId });

  attachCustomTagToFinding = (incidentId: string, findingId: string, customTagId: string) =>
    this.request(`/incidents/${incidentId}/findings/${findingId}/custom-tags`, "POST", { customTagId });

  listTimelineEventTags = async (incidentId: string, timelineEventId: string) => {
    const payload = await this.request<{ attackTags: RawAttackTagItem[]; customTags: RawTagItem[] }>(
      `/incidents/${incidentId}/timeline-events/${timelineEventId}/tags`
    );
    return {
      attackTags: payload.attackTags.map(normalizeAttackTag),
      customTags: payload.customTags.map(normalizeTag),
    };
  };

  attachAttackTagToTimelineEvent = (incidentId: string, timelineEventId: string, attackTagId: string) =>
    this.request(`/incidents/${incidentId}/timeline-events/${timelineEventId}/attack-tags`, "POST", { attackTagId });

  attachCustomTagToTimelineEvent = (incidentId: string, timelineEventId: string, customTagId: string) =>
    this.request(`/incidents/${incidentId}/timeline-events/${timelineEventId}/custom-tags`, "POST", { customTagId });

  createCustomTag = (caseId: string, data: { name: string; color?: string }) =>
    this.request(`/cases/${caseId}/custom-tags`, "POST", data);

  updateCustomTag = (caseId: string, id: string, data: { name?: string; color?: string }) =>
    this.request(`/cases/${caseId}/custom-tags/${id}`, "PATCH", data);

  deleteCustomTag = (caseId: string, id: string) =>
    this.request(`/cases/${caseId}/custom-tags/${id}`, "DELETE");

  listEntityLinks = async (incidentId: string) => {
    const payload = await this.request<RawEntityLinksResponse>(`/incidents/${incidentId}/entity-links`);
    const links = payload.entityLinks ?? payload.links ?? [];
    return { links: links.map(normalizeEntityLink) };
  };

  createEntityLink = async (incidentId: string, data: CreateEntityLinkInput) => {
    const payload = await this.request<{ entityLink: RawEntityLinkItem }>(`/incidents/${incidentId}/entity-links`, "POST", data);
    return { entityLink: normalizeEntityLink(payload.entityLink) };
  };

  deleteEntityLink = (incidentId: string, id: string) =>
    this.request(`/incidents/${incidentId}/entity-links/${id}`, "DELETE");

  getGraph = (incidentId: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request<import("@shared/graph-types").GraphResponse>(`/incidents/${incidentId}/graph${qs}`);
  };

  getMitreMatrix = (incidentId: string, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request<import("@shared/graph-types").MitreMatrixResponse>(`/incidents/${incidentId}/mitre-matrix${qs}`);
  };

  getDashboard = () =>
    this.request<import("@shared/graph-types").DashboardResponse>("/dashboard");

  getDashboardSummary = () =>
    this.request<{ summary: import("@shared/graph-types").DashboardSummary }>("/dashboard/summary");

  getDashboardCharts = () =>
    this.request<import("@shared/graph-types").DashboardCharts>("/dashboard/charts");

  getDashboardSla = () =>
    this.request<import("@shared/graph-types").DashboardSlaResponse>("/dashboard/sla");

  getDashboardActivity = () =>
    this.request<import("@shared/graph-types").DashboardActivityResponse>("/dashboard/activity");

  getDashboardWorkload = () =>
    this.request<import("@shared/graph-types").DashboardWorkloadResponse>("/dashboard/workload");

  getDashboardCases = () =>
    this.request<import("@shared/graph-types").DashboardCasesResponse>("/dashboard/cases");

  listNotifications = async () => {
    const payload = await this.request<{ notifications: RawNotificationItem[] }>("/notifications");
    return { notifications: payload.notifications.map(normalizeNotification) };
  };

  openNotificationStream = () =>
    new EventSource(`${BASE}/notifications/stream`);

  markNotificationRead = (id: string) =>
    this.request(`/notifications/${id}/read`, "POST");

  listAuditLogs = async (params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    const payload = await this.request<{ logs: RawAuditLogItem[] }>(`/audit-logs${qs}`);
    return { logs: payload.logs.map(normalizeAuditLog) };
  };

  search = async (q: string, caseId?: string, incidentId?: string) => {
    const params = new URLSearchParams({ q });
    if (caseId) params.set("caseId", caseId);
    if (incidentId) params.set("incidentId", incidentId);
    const payload = await this.request<{ results: RawSearchResultItem[] }>(`/search/search?${params}`);
    return { results: payload.results.map(normalizeSearchResult) };
  };

  listReportTemplates = async (incidentId: string) => {
    const payload = await this.request<{ templates: RawReportTemplate[] }>(`/incidents/${incidentId}/report-templates`);
    return { templates: payload.templates.map(normalizeReportTemplate) };
  };

  createReportTemplate = async (incidentId: string, data: CreateReportTemplateInput) => {
    const payload = await this.request<{ template: RawReportTemplate }>(`/incidents/${incidentId}/report-templates`, "POST", data);
    return { template: normalizeReportTemplate(payload.template) };
  };

  updateReportTemplate = async (incidentId: string, templateId: string, data: Partial<CreateReportTemplateInput>) => {
    const payload = await this.request<{ template: RawReportTemplate }>(`/incidents/${incidentId}/report-templates/${templateId}`, "PATCH", data);
    return { template: normalizeReportTemplate(payload.template) };
  };

  duplicateReportTemplate = async (incidentId: string, templateId: string, name?: string) => {
    const payload = await this.request<{ template: RawReportTemplate }>(
      `/incidents/${incidentId}/report-templates/${templateId}/duplicate`,
      "POST",
      { name }
    );
    return { template: normalizeReportTemplate(payload.template) };
  };

  deleteReportTemplate = (incidentId: string, templateId: string) =>
    this.request(`/incidents/${incidentId}/report-templates/${templateId}`, "DELETE");

  generateReport = async (incidentId: string, data: GenerateReportInput) =>
    this.request<{ preview: CreateReportInput }>(`/incidents/${incidentId}/reports/generate`, "POST", data);

  getReportChatPrompt = () => this.request<{ prompt: string; builtIn: string }>("/me/report-chat-prompt");

  saveReportChatPrompt = (prompt: string) =>
    this.request<{ prompt: string; builtIn: string }>("/me/report-chat-prompt", "PUT", { prompt });

  getReportContext = async (incidentId: string) =>
    (await this.request<{ context: ReportContext }>(`/incidents/${incidentId}/reports/context?type=incident`)).context;

  /** Streams SSE events from the report chat agent; resolves when the stream ends. */
  streamReportChat = async (
    incidentId: string,
    messages: Array<{ role: "user" | "assistant"; content: string }>,
    onEvent: (event: ReportChatEvent) => void,
    signal: AbortSignal
  ) => {
    const res = await fetchWithSession(`${BASE}/incidents/${incidentId}/reports/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...this.headers() },
      credentials: "include",
      body: JSON.stringify({ messages }),
      signal,
    });
    if (!res.ok || !res.body) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload?.error ?? "Report chat failed");
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      let end: number;
      while ((end = buffer.indexOf("\n\n")) >= 0) {
        const line = buffer.slice(0, end).replace(/^data: /, "");
        buffer = buffer.slice(end + 2);
        if (line) onEvent(JSON.parse(line) as ReportChatEvent);
      }
    }
  };

  listReports = async (incidentId: string) => {
    const payload = await this.request<{ reports: RawIncidentReport[] }>(`/incidents/${incidentId}/reports`);
    return { reports: payload.reports.map(normalizeReport) };
  };

  getReport = async (incidentId: string, reportId: string) => {
    const payload = await this.request<{ report: RawIncidentReport }>(`/incidents/${incidentId}/reports/${reportId}`);
    return { report: normalizeReport(payload.report) };
  };

  createReport = async (incidentId: string, data: CreateReportInput) => {
    const payload = await this.request<{ report: RawIncidentReport }>(`/incidents/${incidentId}/reports`, "POST", data);
    return { report: normalizeReport(payload.report) };
  };

  updateReport = async (incidentId: string, reportId: string, data: { title?: string; markdown?: string }) => {
    const payload = await this.request<{ report: RawIncidentReport }>(`/incidents/${incidentId}/reports/${reportId}`, "PATCH", data);
    return { report: normalizeReport(payload.report) };
  };

  deleteReport = (incidentId: string, reportId: string) =>
    this.request(`/incidents/${incidentId}/reports/${reportId}`, "DELETE");

  exportReportHtml = async (incidentId: string, reportId: string, data?: { pdfTemplateId?: string }) => {
    const res = await fetchWithSession(`${BASE}/incidents/${incidentId}/reports/${reportId}/export/html`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...this.headers() },
      credentials: "include",
      body: JSON.stringify(data ?? {}),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload?.error ?? "HTML export failed");
    }
    const blob = await res.blob();
    if (blob.size === 0) {
      throw new Error("HTML export returned an empty file.");
    }
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const match = /filename="([^"]+)"/.exec(disposition);
    const fileName = match?.[1] ?? "incident-report.html";
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return { fileName, size: blob.size };
  };

  listPdfTemplates = async (incidentId?: string | null) => {
    const qs = incidentId ? `?${new URLSearchParams({ incidentId }).toString()}` : "";
    const payload = await this.request<{ templates: RawPdfTemplate[] }>(`/pdf-templates${qs}`);
    return { templates: payload.templates.map(normalizePdfTemplate) };
  };

  createPdfTemplate = async (data: CreatePdfTemplateInput) => {
    const payload = await this.request<{ template: RawPdfTemplate }>("/pdf-templates", "POST", data);
    return { template: normalizePdfTemplate(payload.template) };
  };

  updatePdfTemplate = async (templateId: string, data: Partial<CreatePdfTemplateInput>) => {
    const payload = await this.request<{ template: RawPdfTemplate }>(`/pdf-templates/${templateId}`, "PATCH", data);
    return { template: normalizePdfTemplate(payload.template) };
  };

  duplicatePdfTemplate = async (templateId: string, name?: string) => {
    const payload = await this.request<{ template: RawPdfTemplate }>(`/pdf-templates/${templateId}/duplicate`, "POST", { name });
    return { template: normalizePdfTemplate(payload.template) };
  };

  deletePdfTemplate = (templateId: string) =>
    this.request(`/pdf-templates/${templateId}`, "DELETE");

  previewPdfTemplate = (data: { pdfTemplateId?: string; htmlTemplate?: string; css?: string; sampleMarkdown?: string }) =>
    this.request<{ html: string }>("/pdf-templates/preview", "POST", data);

  getLlmSettings = () =>
    this.request<LlmSettingsStatus>("/me/llm-settings");

  saveLlmSettings = (data: SaveLlmSettingsInput) =>
    this.request<LlmSettingsStatus>("/me/llm-settings", "PUT", data);

  deleteLlmSettings = () =>
    this.request("/me/llm-settings", "DELETE");

  testLlmSettings = () =>
    this.request<{ ok: boolean; model?: string; source?: "user" | "env"; error?: string }>("/me/llm-settings/test", "POST");

  listMcpTokens = () => this.request<{ tokens: McpTokenItem[] }>("/mcp-tokens");

  createMcpToken = (data: { label: string; scope: "read_only" | "read_write"; expiresAt?: string | null }) =>
    this.request<{ token: string; accessToken: McpTokenItem }>("/mcp-tokens", "POST", data);

  revokeMcpToken = (tokenId: string) =>
    this.request<{ accessToken: McpTokenItem }>(`/mcp-tokens/${tokenId}`, "DELETE");

  listInvestigationRecords = (
    caseId: string,
    collection: "runs" | "evidence" | "observations" | "hypotheses" | "findings" | "actions",
    filters?: { incidentId?: string; runId?: string; limit?: string }
  ) => this.request<{ items: InvestigationRecord[]; limit: number; offset: number }>(
    this.withQueryParams(`/cases/${caseId}/investigation/${collection}`, filters)
  );

  updateInvestigationRecord = (
    collection: "evidence" | "observations" | "hypotheses",
    recordId: string,
    data: Record<string, unknown>
  ) => this.request<Record<string, InvestigationRecord>>(`/investigation/${collection}/${recordId}`, "PATCH", data);

}

export const api = new ApiClient();
