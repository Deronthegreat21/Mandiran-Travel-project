import { buildDashboard } from "./dashboard";
import { ensureFreshToken } from "./google-auth";
import { seal, unseal } from "./crypto";
import type { Connections, Session } from "./session";
import type { DashboardData } from "./types";

/**
 * A remote MCP server ("connector") so Claude, and Claude pages, can read a student's
 * schoolwork. Each user gets a private connector URL whose last path segment is an
 * encrypted key holding their Google sign-in and school connections. Anyone with the
 * URL can read that student's data, so it must be kept private like a password.
 */

const ONE_YEAR = 60 * 60 * 24 * 365;

export interface ConnectorKey {
  kind: "schoolhub-mcp";
  session: Session;
  conn: Connections;
}

export async function makeConnectorKey(session: Session, conn: Connections): Promise<string> {
  return seal({ kind: "schoolhub-mcp", session, conn } satisfies ConnectorKey, ONE_YEAR);
}

export async function readConnectorKey(key: string): Promise<ConnectorKey | null> {
  const data = await unseal<ConnectorKey>(key);
  return data?.kind === "schoolhub-mcp" ? data : null;
}

// Access tokens refreshed from a connector key, cached per server instance.
const tokenCache = new Map<string, { accessToken: string; expiresAt: number }>();

async function load(key: ConnectorKey): Promise<DashboardData> {
  const id = key.session.user.email;
  const cached = tokenCache.get(id);
  let session = key.session;
  if (cached && cached.expiresAt > session.google.expiresAt) {
    session = { ...session, google: { ...session.google, ...cached } };
  }
  const fresh = await ensureFreshToken(session);
  if (fresh.refreshed) {
    tokenCache.set(id, { accessToken: fresh.session.google.accessToken, expiresAt: fresh.session.google.expiresAt });
  }
  return buildDashboard(fresh.session, key.conn);
}

const STATUS_FILTER = ["missing", "upcoming", "done", "all"] as const;

export const TOOLS = [
  {
    name: "get_school_overview",
    title: "School overview",
    description:
      "Summary of the student's schoolwork across all connected systems: number of missing assignments, work due in the next 7 days, average grade, and any connection problems.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "list_grades",
    title: "List grades",
    description:
      "Every class with its current grade (percent and letter), teacher and source system (Canvas, Google Classroom, Aeries, manual). Google Classroom grades are estimates from graded work.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "list_assignments",
    title: "List assignments",
    description:
      "Assignments from Canvas, Google Classroom and calendar feeds with due dates and status (missing, upcoming, submitted, late, graded), sorted missing first then soonest due.",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: STATUS_FILTER,
          description: "missing, upcoming, done (submitted/late/graded) or all. Default: all.",
        },
        course: { type: "string", description: "Only assignments whose class name contains this text." },
        limit: { type: "integer", minimum: 1, maximum: 200, description: "Maximum items. Default 50." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  {
    name: "list_school_emails",
    title: "List school emails",
    description: "Recent school-related Gmail messages (teachers, Canvas, Classroom, grades, homework) from the last 2 weeks.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
];

type ToolResult = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

function result(data: Record<string, unknown>): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data };
}

export async function callTool(key: ConnectorKey, name: string, args: Record<string, unknown>): Promise<ToolResult> {
  if (!TOOLS.some((t) => t.name === name)) {
    return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
  const d = await load(key);
  const problems = d.errors;
  switch (name) {
    case "get_school_overview": {
      const week = Date.now() + 7 * 864e5;
      const graded = d.courses.filter((c) => c.percent !== undefined);
      return result({
        connected: d.connected,
        missing: d.assignments.filter((a) => a.status === "missing").length,
        dueNext7Days: d.assignments.filter((a) => a.status === "upcoming" && a.due && Date.parse(a.due) <= week).length,
        averagePercent: graded.length
          ? Math.round((graded.reduce((s, c) => s + c.percent!, 0) / graded.length) * 10) / 10
          : null,
        classes: d.courses.length,
        problems,
      });
    }
    case "list_grades":
      return result({ classes: d.courses, problems });
    case "list_assignments": {
      const status = STATUS_FILTER.includes(args.status as never) ? (args.status as string) : "all";
      const course = typeof args.course === "string" ? args.course.toLowerCase() : "";
      const limit = Math.min(200, Math.max(1, Number(args.limit) || 50));
      const items = d.assignments
        .filter((a) =>
          status === "all" ? true : status === "done" ? ["submitted", "late", "graded"].includes(a.status) : a.status === status,
        )
        .filter((a) => !course || a.courseName.toLowerCase().includes(course))
        .slice(0, limit);
      return result({ assignments: items, problems });
    }
    case "list_school_emails":
      return result({ emails: d.emails, problems: problems.filter((p) => p.source === "Gmail") });
  }
  throw new Error("unreachable");
}

// ---- JSON-RPC / MCP Streamable HTTP (stateless, JSON responses) ----

const SUPPORTED_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

interface RpcRequest { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> }

export async function handleRpc(key: ConnectorKey, msg: RpcRequest): Promise<Record<string, unknown> | null> {
  const isNotification = msg.id === undefined || msg.id === null;
  const ok = (res: unknown) => ({ jsonrpc: "2.0", id: msg.id, result: res });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });

  if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string") return err(-32600, "Invalid request");
  if (isNotification) return null;

  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "schoolhub", title: "SchoolHub", version: "0.1.0" },
        instructions:
          `Read-only access to ${key.session.user.email}'s schoolwork: grades, assignments and school emails from Canvas, Google Classroom, Aeries, calendar feeds and Gmail.`,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const args = (msg.params?.arguments as Record<string, unknown>) ?? {};
      try {
        return ok(await callTool(key, name, args));
      } catch (e) {
        return ok({ content: [{ type: "text", text: e instanceof Error ? e.message : "Tool failed" }], isError: true });
      }
    }
    case "resources/list":
      return ok({ resources: [] });
    case "prompts/list":
      return ok({ prompts: [] });
    default:
      return err(-32601, `Method not found: ${msg.method}`);
  }
}
