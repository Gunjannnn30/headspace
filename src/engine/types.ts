/**
 * Headspace Core Types
 * Author: Gunjan Jain
 */

export type ContentKind =
  | 'json'
  | 'logs'
  | 'code'
  | 'diff'
  | 'rag'
  | 'prose'
  | 'mixed';

export type CompressionMode = 'safe' | 'balanced' | 'aggressive';

export type EngineName =
  | 'ArrayForge'
  | 'LogSift'
  | 'SyntaxFold'
  | 'PatchTrim'
  | 'ChunkDedup'
  | 'ProseDistill'
  | 'MixedRouter'
  | 'PassThrough';

export interface ModelPricing {
  id: string;
  provider: string;
  label: string;
  inputPerMillion: number;
  cachedInputPerMillion: number;
  outputPerMillion: number;
  tokenMultiplier: number;
  contextWindow: number;
  sourceUrl: string;
}

export interface CompressionOptions {
  mode?: CompressionMode;
  modelId?: string;
  /** Target ceiling in tokens; when exceeded, compression tightens automatically. */
  targetBudget?: number;
  /** When true, applies compression to user-authored text too. Default: false. */
  compressUserText?: boolean;
  /** Append a terse output-shaping instruction at the tail of the system prompt. */
  outputShaper?: boolean;
  /** Verbosity level for output shaping (1 = gentle, 2 = balanced, 3 = terse). */
  verbosityLevel?: 1 | 2 | 3;
  /** Force a specific content classifier instead of auto-detection. */
  forceKind?: ContentKind | 'auto';
  /** Store original text in the reversible CCR vault. Default: true. */
  enableVault?: boolean;
  /** Optional system prompt to inspect with CacheAligner. */
  systemPrompt?: string;
}

export interface PreservedSignal {
  kind: 'fatal' | 'error' | 'warning' | 'outlier' | 'boundary' | 'signature' | 'hunk' | 'key-fact';
  label: string;
  excerpt: string;
  lineNumber?: number;
}

export interface CacheIssue {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: 'timestamp' | 'uuid' | 'request-id' | 'counter' | 'volatile-block';
  description: string;
  match: string;
  byteOffset: number;
  recommendation: string;
}

export interface CacheAlignmentReport {
  isStable: boolean;
  cacheHitProbability: number;
  /** UTF-8 byte offset of earliest volatile match in trimmed prefix. */
  bustByteOffset: number | null;
  /** UTF-16 character index for safe JS string slicing of the prefix highlight. */
  bustCharOffset: number | null;
  frozenPrefixChars: number;
  frozenPrefixTokens: number;
  estimatedWastePerCallUsd: number;
  issues: CacheIssue[];
}

export interface OutputShaperReport {
  enabled: boolean;
  level: 1 | 2 | 3;
  appendedInstruction: string;
  addedTokens: number;
  estimatedReductionPct: [number, number];
  cacheSafe: boolean;
}

export interface PipelineStageTrace {
  stage: string;
  engine: string;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
  deltaTokens: number;
  status: 'applied' | 'skipped' | 'warning';
  detail: string;
}

export interface VaultReference {
  refId: string;
  checksum: string;
  originalBytes: number;
  compressedBytes: number;
  originalTokens: number;
  createdAt: string;
  ttlSeconds: number;
  contentKind: ContentKind;
  engine: EngineName;
}

export interface VaultEntry extends VaultReference {
  original: string;
  compressed: string;
  label?: string;
}

export interface CompressionResult {
  original: string;
  compressed: string;
  contentKind: ContentKind;
  detectionConfidence: number;
  detectionReason: string;
  engine: EngineName;
  mode: CompressionMode;
  modelId: string;
  tokensBefore: number;
  tokensAfter: number;
  tokensSaved: number;
  compressionPct: number;
  bytesBefore: number;
  bytesAfter: number;
  latencyMs: number;
  estimatedCostBeforeUsd: number;
  estimatedCostAfterUsd: number;
  estimatedSavedPer1kUsd: number;
  estimatedSavedPer1mUsd: number;
  preservedSignals: PreservedSignal[];
  cacheReport: CacheAlignmentReport;
  outputShaper: OutputShaperReport;
  vaultRef: VaultReference | null;
  stages: PipelineStageTrace[];
  skippedReason?: string;
}

export interface EngineSubResult {
  compressed: string;
  preservedSignals: PreservedSignal[];
  detail: string;
  applied: boolean;
  skippedReason?: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  toolCallId?: string;
  /** True when the turn is frozen in the KV-cache prefix zone. */
  frozen?: boolean;
}

export interface SessionHistoryItem {
  id: string;
  timestamp: string;
  label: string;
  contentKind: ContentKind;
  engine: EngineName | `LLM:${string}`;
  mode: CompressionMode;
  tokensBefore: number;
  tokensAfter: number;
  tokensSaved: number;
  compressionPct: number;
  latencyMs: number;
  savedUsdPer1k: number;
  vaultRefId: string | null;
}

export interface PresetScenario {
  id: string;
  title: string;
  shortLabel: string;
  description: string;
  expectedKind: ContentKind;
  badge: string;
  systemPrompt: string;
  payload: string;
  defaultMode?: CompressionMode;
}
