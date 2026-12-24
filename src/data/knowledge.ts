export interface GlossaryEntry {
  term: string;
  acronym?: string;
  category: 'Core' | 'Compression' | 'Caching' | 'Cost & Latency' | 'Protocols';
  definition: string;
  example: string;
}

export interface FaqEntry {
  q: string;
  a: string;
  category: 'General' | 'Safety & Accuracy' | 'Caching & Cost' | 'Integration';
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    term: 'Token',
    category: 'Core',
    definition:
      'The atomic sub-word unit billed and processed by Large Language Models (roughly 3.5–4 English characters on average, though JSON braces, UUIDs, and stack traces consume disproportionately more tokens).',
    example: '"FATAL" is 1–2 tokens, while a UUID like 8f4a21c0-... can burn 14–18 tokens.',
  },
  {
    term: 'Byte-Pair Encoding (BPE)',
    acronym: 'BPE',
    category: 'Core',
    definition:
      'A deterministic sub-word tokenization algorithm used by GPT, Claude, and Gemini families that merges frequent character pairs into vocabulary tokens. Headspace ships a fast zero-dependency BPE-calibrated estimator.',
    example: 'Identifiers, punctuation runs, and numbers are tokenized separately.',
  },
  {
    term: 'Context (Context Window)',
    category: 'Core',
    definition:
      'All the text sent to an AI model in one request—your instructions, chat history, pasted logs, code, and files—plus the space left for the model’s reply. Models have a maximum size limit (e.g., 128K tokens for GPT-4o, 200K for Claude Sonnet 4).',
    example: 'Shortening a large log dump leaves more room for the model to read your actual question.',
  },
  {
    term: 'Vault',
    category: 'Core',
    definition:
      'Headspace’s local backup shelf in your browser’s localStorage. When you save a run, the full unmodified original text is kept here under a short ID (like hs_a94c2e110b) so you can inspect or restore it if a shortened summary drops something important.',
    example: 'Open Saved → Original backups to view, copy, or reload your full original text.',
  },
  {
    term: 'Cache (Prompt / KV-Cache)',
    category: 'Caching',
    definition:
      'Temporary memory an AI provider keeps for the repeated beginning of your prompt. If the start of your prompt stays identical across requests, providers can reuse that work instead of re-reading it from scratch—often at a lower price.',
    example: 'Putting a changing date or request ID at the top of your system prompt stops reuse.',
  },
  {
    term: 'Benchmark',
    category: 'Cost & Latency',
    definition:
      'A repeatable test that runs the compressor across built-in sample texts and measures how much text is removed and how long it takes in your browser (using 2 warm-up runs plus the median of 9 timed runs).',
    example: 'Open Advanced tools → Local benchmarks to compare Safe, Balanced, and Aggressive modes.',
  },
  {
    term: 'API (Web API)',
    category: 'Protocols',
    definition:
      'A web address that lets other programs send text and receive shortened results automatically. Using Headspace in the browser does not need the API—only the header status check and the optional tester call /api/health or /api/compress.',
    example: 'A script can POST JSON text to /api/compress and get back compressed text and estimates.',
  },
  {
    term: 'Compress-Cache-Retrieve',
    acronym: 'CCR',
    category: 'Compression',
    definition:
      'A reversible compression pattern where the original raw payload is indexed locally under a content-addressed key before sending the compressed view to the LLM. If the model ever needs verbatim omitted lines, it calls the retrieval tool.',
    example: 'Vault key hs_a94c2e110b lets an agent inspect the exact original 82-line log.',
  },
  {
    term: 'Statistical Outlier Retention',
    category: 'Compression',
    definition:
      'ArrayForge computes mean, standard deviation (z-score), and Interquartile Range (IQR) fences across numeric JSON columns so latency spikes, HTTP 5xx errors, and rare anomalies survive compression without relying on brittle keyword lists.',
    example: 'Out of 28 cluster nodes averaging 48 ms, node_1022 (2840 ms) is retained automatically.',
  },
  {
    term: 'Template Normalization',
    category: 'Compression',
    definition:
      'LogSift strips volatile fields (timestamps, UUIDs, IPs, numeric metrics) to group identical repeating INFO/DEBUG log lines into a single template summary with exact count and time span.',
    example: '65 repetitive GET /v2/health INFO lines become 1 line prefixed with [×65 | 02:00 → 02:11].',
  },
  {
    term: 'Structural Body Folding',
    category: 'Compression',
    definition:
      'SyntaxFold keeps imports, exports, TypeScript interfaces, class/function signatures, doc comments, and explicit error guards while collapsing verbose inner implementations into concise line-range markers.',
    example: 'Preserves export function evaluateRateLimit(...) while folding 18 lines of body logic.',
  },
  {
    term: 'Jaccard Similarity Shingling',
    category: 'Compression',
    definition:
      'ChunkDedup strips metadata headers, splits RAG passages into overlapping unigram and bigram shingles, and measures |A ∩ B| / |A ∪ B| to detect and merge near-duplicate retrieved documents.',
    example: 'Three overlapping prompt-caching docs collapse into 1 canonical chunk.',
  },
  {
    term: 'Safety Word Floor',
    category: 'Compression',
    definition:
      'A minimum length gate preventing ProseDistill from touching short prompts or instructions where compression yields negligible savings and risks altering user intent.',
    example: 'A 24-word question is returned byte-identical (0 tokens modified).',
  },
  {
    term: 'KV-Cache Prefix',
    acronym: 'KV',
    category: 'Caching',
    definition:
      'Key-Value attention tensors cached server-side by LLM providers (Anthropic, OpenAI, Google) when the leading tokens of a prompt match a previous request byte-for-byte. Cached input tokens are often 50%–90% cheaper.',
    example: 'Claude Sonnet 4 charges $3.00/M uncached vs $0.30/M cached input tokens.',
  },
  {
    term: 'Cache Busting',
    category: 'Caching',
    definition:
      'An accidental byte change near the beginning of a prompt (such as injecting current timestamp or a random UUID into the system message) that forces the provider to discard and recompute the entire cached prefix.',
    example: 'Moving req_id=... out of the system prompt recovers up to 90% cache discount.',
  },
  {
    term: 'Live-Zone Compression',
    category: 'Caching',
    definition:
      'A caching-aware strategy that leaves earlier conversation turns ("frozen prefix") byte-identical while compressing only newly appended tool outputs or retrieved context ("live zone").',
    example: 'Turn 1–3 stay frozen for cache hits; Turn 4 tool dump is compressed by LogSift.',
  },
  {
    term: 'Output Shaping',
    category: 'Cost & Latency',
    definition:
      'Appending a concise verbosity steering instruction at the very tail of the system prompt to reduce expensive generated output tokens ("Great, let me..." preambles, redundant restatements) without busting the KV prefix cache.',
    example: 'On Claude Opus 4.0 ($75/M output vs $15/M input), trimming 30% output saves 5× more per token.',
  },
  {
    term: 'Time to First Token',
    acronym: 'TTFT',
    category: 'Cost & Latency',
    definition:
      'The latency between sending a request and receiving the first streamed output token. Fewer input tokens directly reduce prefill compute and lower TTFT.',
    example: 'Cutting a 40K prompt to 12K tokens substantially lowers prefill wait time.',
  },
  {
    term: 'Model Context Protocol',
    acronym: 'MCP',
    category: 'Protocols',
    definition:
      'An open standard enabling AI coding agents and hosts to invoke external tools (like headspace_compress, headspace_retrieve, and headspace_stats) through a unified JSON-RPC schema.',
    example: 'When an agent needs raw omitted lines, it invokes headspace_retrieve with refId.',
  },
  {
    term: 'Idempotency & Checksum',
    category: 'Protocols',
    definition:
      'Headspace computes a deterministic dual-hash fingerprint for every stored Vault payload so repeated identical tool outputs map to the exact same hs_... reference and integrity can be verified byte-for-byte.',
    example: 'Vault entry hs_4f12a8c091 verifies checksum equality on retrieval.',
  },
];

export const FAQ_ENTRIES: FaqEntry[] = [
  {
    category: 'General',
    q: 'Does Headspace call a real AI model (LLM)?',
    a: 'Yes — optionally! In Shorten, clicking "Shorten with AI" calls the server-side /api/shorten endpoint using whichever provider key (OpenAI, Anthropic, or Gemini) the site owner configured in Vercel Environment Variables. If no key is configured, the app says so clearly and never fakes a result. "Quick Local Trim" stays 100% in your browser using rule-based code and never sends your text anywhere.',
  },
  {
    category: 'General',
    q: 'What is Headspace and how is it different from Headroom?',
    a: 'Headspace is a clean-room, independently authored TypeScript context compression engine, interactive browser studio, and serverless API inspired by the problem space of local LLM context compression. Unlike proxy-only Python setups with basic static dashboards, Headspace runs zero-dependency directly in the browser and on Vercel Serverless Functions with real-time diffing, an interactive Vault (saved original texts), a live cache-reuse checker, live in-browser benchmarking, and original rule-based modules (ArrayForge, LogSift, SyntaxFold, PatchTrim, ChunkDedup, ProseDistill).',
  },
  {
    category: 'General',
    q: 'Does Headspace send my text or API keys to any external server?',
    a: 'Only if you explicitly click "Shorten with AI" (which sends the text in the editor and optional goals to /api/shorten and the server’s configured AI provider) or use the optional API Tester in Advanced tools → API & setup. "Quick Local Trim", Saved (Past runs & Original backups), Prompt caching check, and Local benchmarks run completely inside your browser. API keys live strictly on the server and are never exposed in client code or browser storage.',
  },
  {
    category: 'Safety & Accuracy',
    q: 'Will compressing logs or JSON hide the bug or FATAL error I am debugging?',
    a: 'Headspace uses rule-based heuristics designed to keep important clues: LogSift targets WARN (in safe/balanced), ERROR, FATAL, PANIC, and indented stack trace lines verbatim, and ArrayForge keeps HTTP 4xx/5xx records, error fields, first/last items, and numeric outliers. However, rule-based compression cannot guarantee full meaning preservation for every possible input—always review important outputs and keep originals in the Vault.',
  },
  {
    category: 'Safety & Accuracy',
    q: 'What if the LLM genuinely needs an omitted line or record?',
    a: 'That is why Headspace uses the Compress-Cache-Retrieve (CCR) Vault. Every compressed run indexes the exact unmodified payload under a deterministic reference ID (e.g., hs_8c1d4a22f0). You can expose headspace_retrieve(refId) as an MCP or function tool so the model can pull the full original whenever needed.',
  },
  {
    category: 'Safety & Accuracy',
    q: 'Why did Short Prose return 0% savings?',
    a: 'Honesty and safety! Short conversational prompts and dense prose contain very little repetitive entropy. Compressing a 25-word user question risks corrupting intent while saving almost nothing. Headspace intentionally applies a safety word floor and keeps short prose byte-identical.',
  },
  {
    category: 'Caching & Cost',
    q: 'Does compressing earlier messages break OpenAI or Anthropic prompt caching?',
    a: 'It would if you mutated old turns on every request! Headspace teaches and models Live-Zone Compression: older system + history turns remain frozen and byte-identical so providers keep returning cached KV prefixes (50%–90% cheaper). Only newly arriving tool outputs and fresh context are compressed. Our CacheAligner also flags volatile timestamps or UUIDs that silently bust your prefix.',
  },
  {
    category: 'Caching & Cost',
    q: 'How accurate are the token counts and cost savings?',
    a: 'To stay zero-dependency and run fast in any browser or edge runtime, Headspace uses a deterministic BPE-calibrated heuristic estimator adjusted per model family. Typical variance against tiktoken is roughly 3–8% on English/code/JSON. Cost figures use illustrative public list-price assumptions (snapshot 2026-12), not live vendor quotes — reconcile with provider usage fields for billing.',
  },
  {
    category: 'Caching & Cost',
    q: 'What is Output Shaping and why does it matter?',
    a: 'Input tokens are only half the bill — output tokens typically cost 3× to 5× more per million tokens (e.g., $75/M output vs $15/M input on Claude Opus 4.0). OutputShaper appends a concise verbosity directive strictly to the tail of your system prompt, keeping your earlier prefix cache intact while reducing ceremonial filler.',
  },
  {
    category: 'Integration',
    q: 'Can I call Headspace programmatically from cURL, Python, or Node.js?',
    a: 'Yes! Headspace deploys a live serverless endpoint at POST /api/compress and a health check at GET /api/health. You can also import the zero-dependency TypeScript engine directly from src/engine/pipeline.ts inside any Node, Bun, Deno, Cloudflare Worker, or Next.js project.',
  },
  {
    category: 'Integration',
    q: 'Why can Studio show a higher millisecond number than Benchmarks?',
    a: 'Studio displays a single render pass that can include V8 JIT warm-up, regex compilation, GC pauses, and browser paint contention. Benchmarks discards 2 warm-up passes and computes the median and p95 across 9 iterations. Click "Measure warm median" inside Studio for an apples-to-apples timing.',
  },
  {
    category: 'Integration',
    q: 'What happens if my browser localStorage fills up?',
    a: 'Headspace uses oldest-first eviction inside saveListWithQuota() when persisting Vault snapshots or Analytics history. If quota is reached, older entries are evicted automatically and a visible warning banner alerts you instead of failing silently.',
  },
  {
    category: 'Integration',
    q: 'What compression modes should I choose in production?',
    a: 'Use "safe" when reviewing critical production incidents or security patches (preserves WARN, extra diff context, docstrings, and 2 boundary items). Use "balanced" (default) for everyday coding agents and tool outputs. Use "aggressive" when pushing against a strict context window ceiling or handling massive repetitive telemetry dumps.',
  },
];
