import { NextResponse, type NextRequest } from "next/server";
import { handleRpc, readConnectorKey } from "@/lib/mcp";

export const dynamic = "force-dynamic";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

// Stateless server: no server-to-client stream and no sessions to end.
export function GET() {
  return new NextResponse("Method Not Allowed", { status: 405, headers: { ...CORS, Allow: "POST" } });
}
export const DELETE = GET;

export async function POST(req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const conn = await readConnectorKey(key);
  if (!conn) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "This connector link is invalid or expired. Get a new one from SchoolHub → Connections." } },
      { status: 401, headers: CORS },
    );
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400, headers: CORS });
  }
  const batch = Array.isArray(body) ? body : [body];
  const replies = (await Promise.all(batch.map((m) => handleRpc(conn, m)))).filter((r) => r !== null);
  if (!replies.length) return new NextResponse(null, { status: 202, headers: CORS });
  return NextResponse.json(Array.isArray(body) ? replies : replies[0], { headers: { ...CORS, "Cache-Control": "no-store" } });
}
