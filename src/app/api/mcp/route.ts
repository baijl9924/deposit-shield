import { NextRequest, NextResponse } from 'next/server';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  createDepositShieldMcpServer,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
} from '@/lib/mcp/server';
import {
  CONTRACT_AUDIT_CARD_URI,
  COUNTER_STRATEGY_CARD_URI,
  EVIDENCE_CHECKLIST_CARD_URI,
} from '@/lib/mcp/uiCards';

export const runtime = 'nodejs';

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function GET() {
  return NextResponse.json({
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
    protocolVersion: '2024-11-05',
    protocol: 'MCP Streamable HTTP / JSON-RPC 2.0 + SEP-1865 MCP Apps (Alipay Abao & AHA Compatible)',
    capabilities: { tools: {}, resources: {}, prompts: {} },
    tools: ['audit_rental_contract', 'counter_deposit_dispute', 'quick_tariff_and_statute_check'],
    ui_resources: [
      CONTRACT_AUDIT_CARD_URI,
      COUNTER_STRATEGY_CARD_URI,
      EVIDENCE_CHECKLIST_CARD_URI,
    ],
  });
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    'mcp-client';
  if (!checkRateLimit(`mcp:${ip}`, 60, 30)) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: 'Rate limit exceeded. Please retry shortly.' },
      },
      { status: 429 }
    );
  }

  let parsedBody: Record<string, unknown> | undefined;
  try {
    parsedBody = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: invalid JSON' } },
      { status: 400 }
    );
  }

  // 兼容极简 initialize 请求体（缺失 clientInfo / protocolVersion 时自动补齐）
  if (parsedBody && parsedBody.method === 'initialize') {
    const rawParams = (parsedBody.params as Record<string, unknown> | undefined) || {};
    parsedBody = {
      ...parsedBody,
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'compat-mcp-client', version: '1.0.0' },
        ...rawParams,
      },
    };
  }

  // 兼容未显式携带 Accept: application/json, text/event-stream 的简化 HTTP 调用方
  const headers = new Headers(req.headers);
  const accept = headers.get('accept') || '';
  if (!accept.includes('application/json') || !accept.includes('text/event-stream')) {
    headers.set('accept', 'application/json, text/event-stream');
  }
  const normalizedReq = new Request(req.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(parsedBody),
  });

  const server = createDepositShieldMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    return await transport.handleRequest(normalizedReq, { parsedBody });
  } catch (err) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: (parsedBody?.id as string | number | null | undefined) ?? null,
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : 'Internal MCP error',
        },
      },
      { status: 200 }
    );
  } finally {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  }
}
