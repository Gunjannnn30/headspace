import type { PresetScenario } from './types';

function generateSreLogs(): string {
  const services = ['api-gateway', 'auth-worker', 'billing-svc', 'edge-proxy', 'order-router'];
  const routes = ['/v2/sessions', '/v2/orders', '/v2/health', '/v2/invoices', '/v2/catalog'];
  const lines: string[] = [];

  // Advance from a single UTC epoch so every emitted timestamp is strictly monotonic.
  let epochMs = Date.UTC(2026, 11, 24, 2, 0, 0, 114);
  const iso = (ms: number) => new Date(ms).toISOString();

  for (let i = 0; i < 65; i++) {
    if (i > 0) {
      epochMs += 7_000 + (i % 5) * 350;
    }
    const svc = services[i % services.length];
    const route = routes[i % routes.length];
    const latency = 18 + (i % 14);
    lines.push(
      `${iso(epochMs)} INFO [${svc}] request completed method=GET route=${route} status=200 latency=${latency}ms pod=prod-eu-${(i % 4) + 1}`
    );
    if (i % 3 === 0) {
      epochMs += 91;
      lines.push(
        `${iso(epochMs)} DEBUG [cache-layer] redis hit key=session:pool:${i % 9} ttl=299s`
      );
    }
    if (i === 42) {
      epochMs += 204;
      lines.push(
        `${iso(epochMs)} WARN [db-pool] primary replica saturation at 89% active_conns=94/100`
      );
    }
    if (i === 51) {
      epochMs += 473;
      lines.push(
        `${iso(epochMs)} FATAL [billing-svc] UnhandledPanic: PostgreSQL connection pool exhausted during invoice commit tx=inv_994812`
      );
      lines.push(`    at PostgresPool.acquire (src/db/pool.ts:184:15)`);
      lines.push(`    at InvoiceService.finalizeCommit (src/billing/invoice.ts:92:28)`);
      lines.push(`    at async QueueConsumer.handleJob (src/workers/queue.ts:47:11)`);
      lines.push(`Caused by: Error: timeout expired waiting for client slot after 15000ms`);
    }
  }

  // Recovery health-check burst continues monotonically forward after the main loop.
  for (let i = 0; i < 17; i++) {
    epochMs += 5_000;
    lines.push(
      `${iso(epochMs)} INFO [api-gateway] request completed method=GET route=/v2/health status=200 latency=4ms pod=prod-eu-1`
    );
  }

  return lines.join('\n');
}

function generateJsonPayload(): string {
  const items = Array.from({ length: 28 }, (_, i) => {
    const isAnomaly = i === 17;
    const isSlowOutlier = i === 22;
    return {
      id: `node_${1000 + i}`,
      region: 'us-east-1',
      cluster: 'inference-prod-a',
      runtime: 'headspace-edge-2.4',
      status: isAnomaly ? 'error' : 'healthy',
      httpStatus: isAnomaly ? 503 : 200,
      latencyMs: isSlowOutlier ? 2840 : 42 + (i % 9) * 3,
      tokensPerSec: isSlowOutlier ? 12 : 148 + (i % 7) * 4,
      cacheHitRate: isAnomaly ? 0.04 : 0.91,
      error: isAnomaly
        ? 'Upstream TLS handshake timeout while reaching primary shard'
        : null,
    };
  });

  return JSON.stringify(
    {
      query: 'cluster_health_snapshot',
      totalNodes: items.length,
      results: items,
    },
    null,
    2
  );
}

const CODE_SAMPLE = `import { createHash } from 'crypto';
import type { RequestContext, RateLimitResult, MetricsSink } from './types';

export interface GatewayConfig {
  maxRequestsPerMinute: number;
  burstAllowance: number;
  enableBurstTelemetry: boolean;
  trustedProxies: string[];
  redisKeyPrefix: string;
}

/**
 * Evaluates sliding-window rate limits for an incoming agent proxy call.
 */
export function evaluateRateLimit(
  ctx: RequestContext,
  config: GatewayConfig,
  store: Map<string, number[]>
): RateLimitResult {
  // Validate caller identity before hashing the bucket key.
  if (!ctx.clientKey) {
    throw new Error('Missing clientKey header in proxy request');
  }
  const now = Date.now();
  const windowStart = now - 60_000;
  const bucketKey = \`\${config.redisKeyPrefix}:\${createHash('sha256').update(ctx.clientKey).digest('hex').slice(0, 12)}\`;
  const existing = store.get(bucketKey) ?? [];
  const active = existing.filter((ts) => ts > windowStart);
  const limit = config.maxRequestsPerMinute + config.burstAllowance;
  if (active.length >= limit) {
    return { allowed: false, remaining: 0, resetAt: active[0] + 60_000, bucketKey };
  }
  active.push(now);
  store.set(bucketKey, active);
  return {
    allowed: true,
    remaining: Math.max(0, limit - active.length),
    resetAt: now + 60_000,
    bucketKey,
  };
}

export class TelemetryDispatcher {
  private buffer: Array<Record<string, unknown>> = [];

  constructor(private readonly sink: MetricsSink, private readonly flushSize = 50) {}

  public recordCompressionEvent(event: Record<string, unknown>): void {
    const normalized = {
      ...event,
      recordedAt: new Date().toISOString(),
      version: '1.0.0',
      environment: 'production',
    };
    this.buffer.push(normalized);
    if (this.buffer.length >= this.flushSize) {
      this.flush();
    }
  }

  public flush(): void {
    if (this.buffer.length === 0) return;
    const batch = this.buffer.splice(0, this.buffer.length);
    try {
      this.sink.emitBatch(batch);
    } catch (err) {
      throw new Error(\`Telemetry flush failed for \${batch.length} events: \${String(err)}\`);
    }
  }

  public estimateMonthlySavings(avgTokensSaved: number, callsPerDay: number, pricePerMillion: number): number {
    const monthlyCalls = callsPerDay * 30;
    const totalTokensSaved = monthlyCalls * avgTokensSaved;
    const rawSavings = (totalTokensSaved / 1_000_000) * pricePerMillion;
    return Math.round(rawSavings * 100) / 100;
  }
}`;

const DIFF_SAMPLE = `diff --git a/src/proxy/handler.ts b/src/proxy/handler.ts
index 4d9a12b..8f3c21e 100644
--- a/src/proxy/handler.ts
+++ b/src/proxy/handler.ts
@@ -12,24 +12,26 @@ import { compress } from '../engine/pipeline';
 const DEFAULT_TIMEOUT_MS = 30_000;
 const MAX_BODY_BYTES = 4 * 1024 * 1024;
 const ALLOWED_ORIGINS = ['https://app.headspace.dev'];
 const HEADER_VAULT_REF = 'x-headspace-vault-ref';
 const HEADER_TOKENS_SAVED = 'x-headspace-tokens-saved';
 export async function handleProxyRequest(req: Request): Promise<Response> {
   const start = performance.now();
   const body = await req.json();
-  const model = body.model ?? 'gpt-3.5-turbo';
+  const model = body.model ?? 'gpt-4o';
   const messages = body.messages ?? [];
   if (!Array.isArray(messages)) {
     return new Response('Invalid messages array', { status: 400 });
   }
   const lastMessage = messages[messages.length - 1];
   const payload = String(lastMessage?.content ?? '');
   const result = compress(payload, { modelId: model, mode: 'balanced' });
   const duration = performance.now() - start;
   const headers = new Headers({ 'content-type': 'application/json' });
-  headers.set('x-proxy-ms', duration.toFixed(1));
+  headers.set('x-proxy-ms', duration.toFixed(2));
+  headers.set(HEADER_TOKENS_SAVED, String(result.tokensSaved));
   return new Response(JSON.stringify({ ok: true, result }), { status: 200, headers });
 }
diff --git a/src/proxy/config.ts b/src/proxy/config.ts
index 1122aa0..9988bb1 100644
--- a/src/proxy/config.ts
+++ b/src/proxy/config.ts
@@ -1,14 +1,15 @@
 export interface ProxyRuntimeConfig {
   port: number;
   enableVault: boolean;
   vaultTtlSeconds: number;
   cacheMode: 'prefix' | 'token';
   logLevel: 'info' | 'warn' | 'error';
   maxConcurrentStreams: number;
+  enableOutputShaper: boolean;
   timeoutMs: number;
   retries: number;
   compressionMode: 'safe' | 'balanced' | 'aggressive';
 }`;

const RAG_SAMPLE = `--- Chunk #1 | Source: docs/caching.md | Score: 0.94
Prompt caching lets LLM providers reuse computed KV attention matrices across requests when the leading prefix tokens remain byte-identical. Inserting timestamps, request IDs, or random UUIDs near the top of the system prompt immediately invalidates the cache prefix and forces full prefill recomputation.

--- Chunk #2 | Source: docs/caching-faq.md | Score: 0.91
Prompt caching allows LLM providers to reuse computed KV attention matrices across requests when the leading prefix tokens stay byte-identical. Placing timestamps, request IDs, or random UUIDs at the start of the system prompt invalidates the cache prefix and forces full prefill recomputation.

--- Chunk #3 | Source: docs/caching-best-practices.md | Score: 0.89
Prompt caching lets LLM providers reuse computed KV attention matrices across requests when the leading prefix tokens remain byte-identical. Inserting dynamic timestamps, random UUIDs, or request IDs near the top of the system prompt busts the cache prefix.

--- Chunk #4 | Source: docs/vault-ccr.md | Score: 0.86
Reversible compression using the Compress-Cache-Retrieve (CCR) pattern guarantees zero permanent information loss. Before sending compressed tool outputs to the model, the original payload is persisted locally under a deterministic content-addressed key such as hs_9f2a4c1d88 so the agent can call retrieve_original on demand.

--- Chunk #5 | Source: docs/ccr-overview.md | Score: 0.84
Reversible compression with the Compress-Cache-Retrieve (CCR) pattern guarantees zero permanent information loss. Original payloads are stored under a deterministic content-addressed key such as hs_9f2a4c1d88 before reaching the model, enabling on-demand retrieval.`;

const MIXED_SAMPLE = `Tool execution finished for incident triage pipeline. Inspect logs and telemetry JSON below.

2026-12-24T02:01:01.000Z INFO [worker] polling queue shard=eu-1 depth=0
2026-12-24T02:01:02.000Z INFO [worker] polling queue shard=eu-1 depth=0
2026-12-24T02:01:03.000Z INFO [worker] polling queue shard=eu-1 depth=0
2026-12-24T02:01:04.000Z INFO [worker] polling queue shard=eu-1 depth=0
2026-12-24T02:01:05.000Z INFO [worker] polling queue shard=eu-1 depth=0
2026-12-24T02:01:06.000Z FATAL [worker] failed to commit checkpoint offset=49182 reason=disk_quota_exceeded

\`\`\`json
${JSON.stringify(
  Array.from({ length: 12 }, (_, i) => ({
    shard: 'eu-west-1',
    replica: `r-${i}`,
    status: i === 8 ? 'error' : 'ok',
    diskPct: i === 8 ? 99 : 41,
  })),
  null,
  2
)}
\`\`\``;

const SHORT_PROSE = `Summarize why our checkout service experienced elevated latency on Tuesday and propose two concrete mitigation steps we can deploy before peak traffic tomorrow.`;

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'sre-logs',
    title: 'SRE Incident Logs',
    shortLabel: 'SRE Logs',
    description: '110-line monotonic incident log (INFO/DEBUG bursts, 1 WARN, 1 FATAL + stack trace).',
    expectedKind: 'logs',
    badge: 'LogSift',
    systemPrompt:
      'You are an expert SRE assistant. Analyze tool logs, identify the root cause, and cite exact line numbers.\nRequest generated at 2026-12-24T02:15:30Z | req_id=8f4a21c0-9b3e-4d1a-a720-5c11f90e8b12',
    payload: generateSreLogs(),
    defaultMode: 'balanced',
  },
  {
    id: 'json-array',
    title: 'Paginated API JSON',
    shortLabel: 'JSON Array',
    description: '28 uniform cluster telemetry records containing 1 HTTP 503 error and 1 latency outlier.',
    expectedKind: 'json',
    badge: 'ArrayForge',
    systemPrompt:
      'You are an infrastructure diagnostics agent. Inspect the returned JSON snapshot and report unhealthy nodes and anomalies.',
    payload: generateJsonPayload(),
    defaultMode: 'balanced',
  },
  {
    id: 'code-module',
    title: 'TypeScript Module',
    shortLabel: 'Code (AST)',
    description: 'Rate limiter & telemetry class folded structurally while keeping types, exports, and error guards.',
    expectedKind: 'code',
    badge: 'SyntaxFold',
    systemPrompt:
      'You are a senior TypeScript reviewer. Review public interfaces, error handling, and signatures without modifying behavior.',
    payload: CODE_SAMPLE,
    defaultMode: 'balanced',
  },
  {
    id: 'git-diff',
    title: 'Unified Git Diff',
    shortLabel: 'Git Diff',
    description: 'Multi-file patch with noisy unchanged context trimmed while keeping every +/- edit verbatim.',
    expectedKind: 'diff',
    badge: 'PatchTrim',
    systemPrompt:
      'You are a code review agent. Check the git diff for breaking changes, security issues, and missing tests.',
    payload: DIFF_SAMPLE,
    defaultMode: 'balanced',
  },
  {
    id: 'rag-chunks',
    title: 'RAG Knowledge Chunks',
    shortLabel: 'RAG Chunks',
    description: '5 retrieved vector-search chunks where 3 overlap heavily via unigram + bigram Jaccard similarity.',
    expectedKind: 'rag',
    badge: 'ChunkDedup',
    systemPrompt:
      'You are a technical documentation assistant. Answer questions accurately using the retrieved passages below.',
    payload: RAG_SAMPLE,
    defaultMode: 'balanced',
  },
  {
    id: 'mixed-turn',
    title: 'Mixed Agent Turn',
    shortLabel: 'Mixed Turn',
    description: 'Combined log stream + fenced JSON telemetry routed dynamically across multiple sub-engines.',
    expectedKind: 'mixed',
    badge: 'MixedRouter',
    systemPrompt:
      'You are an autonomous incident triage agent inspecting combined tool outputs.',
    payload: MIXED_SAMPLE,
    defaultMode: 'balanced',
  },
  {
    id: 'short-prose',
    title: 'Short Prose (Safety Floor)',
    shortLabel: 'Short Prose',
    description: 'Demonstrates honest safety limits: compact prompts stay byte-identical without wasting tokens.',
    expectedKind: 'prose',
    badge: 'PassThrough',
    systemPrompt: 'You are a concise engineering partner.',
    payload: SHORT_PROSE,
    defaultMode: 'balanced',
  },
];
