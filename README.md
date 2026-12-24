<div align="center">

<img src="./docs/assets/hero.svg" alt="Headspace — High-precision context compression studio, reversible CCR vault, and KV-cache aligner for AI agents" width="900" />

<br />

<p>
  <a href="https://headspace-ai.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-headspace--ai.vercel.app-00E5A3?style=flat-square&labelColor=090C10" alt="Live Demo" /></a>
  <a href="https://headspace-ai.vercel.app/api/health"><img src="https://img.shields.io/badge/API-Serverless%20Healthy-38BDF8?style=flat-square&labelColor=090C10" alt="API Health" /></a>
  <a href="https://github.com/Gunjannnn30/headspace"><img src="https://img.shields.io/badge/Author-Gunjan%20Jain%20(Sole)-F0F4F8?style=flat-square&labelColor=090C10" alt="Sole Author" /></a>
  <img src="https://img.shields.io/badge/Tests-23%2F23%20Passing-00E5A3?style=flat-square&labelColor=090C10" alt="Tests Passing" />
  <img src="https://img.shields.io/badge/TypeScript-Strict%20ESM-3178C6?style=flat-square&labelColor=090C10" alt="TypeScript Strict" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-94A3B8?style=flat-square&labelColor=090C10" alt="MIT License" /></a>
</p>

<p>
  <b><a href="https://headspace-ai.vercel.app">Try Live Studio →</a></b> ·
  <a href="#30-second-try-it">30-Second Try-It</a> ·
  <a href="#real-before--after-example">Before/After Example</a> ·
  <a href="#privacy--honest-limitations">Privacy &amp; Limits</a> ·
  <a href="#api-quick-start">API Quick Start</a> ·
  <a href="#local-development-testing--deployment">Developer Setup</a> ·
  <a href="#terms--definitions-glossary">Glossary</a> ·
  <a href="#frequently-asked-questions-faq">FAQ</a>
</p>

</div>

---

## Table of Contents

1. [What Is Headspace? (Plain English)](#what-is-headspace-plain-english)
2. [30-Second Try-It](#30-second-try-it)
3. [Real Before & After Example](#real-before--after-example)
4. [Features in Everyday Language](#features-in-everyday-language)
5. [Privacy & Honest Limitations](#privacy--honest-limitations)
6. [API Quick Start](#api-quick-start)
7. [Live Screenshot Demo](#live-screenshot-demo)
8. [Measured Performance & Live Benchmarks](#measured-performance--live-benchmarks)
9. [Architecture & Pipeline](#architecture--pipeline)
10. [Compression Engines Deep Dive](#compression-engines-deep-dive)
11. [Model Pricing Reference](#model-pricing-reference)
12. [Project Structure](#project-structure)
13. [Local Development, Testing & Deployment](#local-development-testing--deployment)
14. [Terms & Definitions (Glossary)](#terms--definitions-glossary)
15. [Frequently Asked Questions (FAQ)](#frequently-asked-questions-faq)
16. [Author & License](#author--license)

---

## What Is Headspace? (Plain English)

**Headspace helps you shorten a long prompt without losing your goal, compare before and after, and see estimated token savings.**

It offers **two clear modes** in one simple workspace:

1. **Shorten with AI (real server-side LLM integration — `POST /api/shorten`)**
   Sends your prompt and optional **Goals to keep** to a configured AI provider (`OpenAI`, `Anthropic`, or `Gemini`) via a server-only Vercel function. Returns revised text plus a short **What changed** summary. Requires one provider API key in Vercel Environment Variables; if no key is configured, the app says so clearly and **never fakes a result**.
2. **Quick Local Trim (rule-based, zero-network browser mode)**
   Always available right in your browser with no API key and no uploads. Best for repetitive server logs, JSON arrays, source code, Git diffs, and overlapping search chunks.

**Honest reminders:**
- **Review every result.** Both AI rewrites and rule-based trimming can subtly change meaning, numbers, tone, or rules.
- **Token and dollar numbers are estimates.** Exact billing comes from your AI provider's response usage fields.
- **API keys stay server-side only.** Never exposed in client code, browser storage, logs, screenshots, or Git.

- **Live Web App:** [`https://headspace-ai.vercel.app`](https://headspace-ai.vercel.app)
- **Live Health Check:** [`https://headspace-ai.vercel.app/api/health`](https://headspace-ai.vercel.app/api/health) *(reports whether the AI key is configured — never exposes secrets)*
- **AI Rewrite Endpoint:** `POST https://headspace-ai.vercel.app/api/shorten`
- **Local Rule-Based API:** `POST https://headspace-ai.vercel.app/api/compress`
- **Source Code:** [`https://github.com/Gunjannnn30/headspace`](https://github.com/Gunjannnn30/headspace)

---

## 30-Second Try-It

1. Open **[https://headspace-ai.vercel.app](https://headspace-ai.vercel.app)**.
2. Read or edit the preloaded **Work email draft** (or pick **Article outline** or **Study notes summary**).
3. Click **Shorten with AI** *(when a provider key is set on Vercel)* **or** click **Quick Local Trim** *(works instantly in your browser without sending data)*.
4. Compare **Original** vs. **Shortened result**, read **What changed**, and copy the version you want. Open **Advanced details** only if you want technical samples, diff view, pricing estimates, or developer snippets.

---

## Enabling Live AI Shortening (Vercel Environment Variables)

The production deployment checks server environment variables automatically and reports its status on `GET /api/health` and in the UI (`AI ready` vs. `AI model not set up yet`).

To enable **Shorten with AI** on Vercel:

1. Open your Vercel project → **Settings → Environment Variables**.
2. Add **one** required API key (do **not** commit keys to Git or paste them into chat):

| Required Variable (pick one) | Provider | Default Model |
|---|---|---|
| `OPENAI_API_KEY` | OpenAI (or compatible endpoint) | `gpt-4o-mini` |
| `ANTHROPIC_API_KEY` | Anthropic | `claude-haiku-4-5-20251001` |
| `GEMINI_API_KEY` *(or `GOOGLE_API_KEY`)* | Google Gemini | `gemini-2.5-flash` |

3. Optional overrides:
   - `LLM_PROVIDER`: `openai` \| `anthropic` \| `gemini` *(auto-detected if omitted)*
   - `LLM_MODEL`: exact model ID to call
   - `LLM_BASE_URL`: custom `https://` OpenAI-compatible base URL *(e.g. OpenRouter, Groq)*
   - `LLM_TIMEOUT_MS`: request timeout in milliseconds *(default `20000`, clamped `1000–45000`)*
4. Redeploy the project (`vercel deploy --prod`).

**Safety limits built into `POST /api/shorten`:**
- Max `24,000` UTF-8 bytes input (`HTTP 413` above limit) and `1,000` bytes for `preserveGoals`.
- Best-effort per-IP rate limit: `12` requests/minute per warm serverless instance (`HTTP 429` + `Retry-After`).
- Clear errors for unconfigured (`503`), rate limit (`429`), timeout (`504`), upstream auth/provider error (`502`, secret redacted), and empty/invalid model output (`502`).

---

## Privacy & Data Flow

| Action | Where your text goes |
|---|---|
| Typing, editing, **Quick Local Trim** | Stays 100% inside your browser tab (zero uploads). |
| **Saved Originals** & **History** | Saved privately in your browser's `localStorage` (max 25 backups / 100 history items). |
| **Prompt Reuse** & **Speed Tests** | Run completely inside your browser. |
| Header status badge (`GET /api/health`) | Pings the server for health and whether an AI key is configured (sends no text). |
| Clicking **Shorten with AI** | Sends the text in the editor + optional goals to `POST /api/shorten` → configured AI provider. |
| Clicking **Send Test Request** in **Setup & API** | Sends the chosen test case to `POST /api/compress`. |

---

## Real Before & After Example

Here is a tiny slice of what the `LogSift` rule engine does to repeating server log lines while leaving an error line untouched:

**Before (raw log excerpt — 5 routine lines + 1 fatal error):**
```text
2026-12-24T02:00:00.114Z INFO  [api-gateway] GET /v2/health 200 12ms req=11a01
2026-12-24T02:00:05.203Z INFO  [api-gateway] GET /v2/health 200 14ms req=11a02
2026-12-24T02:00:10.311Z INFO  [api-gateway] GET /v2/health 200 11ms req=11a03
2026-12-24T02:00:15.409Z INFO  [api-gateway] GET /v2/health 200 13ms req=11a04
2026-12-24T02:00:20.512Z INFO  [api-gateway] GET /v2/health 200 12ms req=11a05
2026-12-24T02:04:12.008Z FATAL [db-pool] Connection pool exhausted (active=50, waiting=142)
```

**After (shortened output — plain-language summary + intact error):**
```text
[×5 | 02:00:00 → 02:00:20] INFO  [api-gateway] GET /v2/health 200 <N>ms req=<ID>
2026-12-24T02:04:12.008Z FATAL [db-pool] Connection pool exhausted (active=50, waiting=142)
```

**Why this helps:** Five nearly identical health-check lines collapse into one readable summary showing how many times it happened (`×5`) and when (`02:00:00 → 02:00:20`), while the `FATAL` database error stays word-for-word. On the full 110-line incident example in the app, this cuts estimated tokens from **`5,586 → 855` (−84.7%)**.

---

## Features in Everyday Language

1. **Compression Studio** — Paste text, open a local file, or pick from 7 built-in examples (server logs, JSON, code, Git diffs, RAG documents, mixed output, and short text). Compare before/after side by side, check the color-coded **Diff View**, inspect kept **Signals**, and click **Save Run** to record locally.
2. **Vault (Saved Original Texts)** — A local backup shelf in your browser that stores the full unmodified text for runs you save (up to 25 entries in `localStorage`). Handy if a shortened result drops a detail you want to check later.
3. **Cache Check (Keep Prompt Reuse Working)** — Paste your AI instructions to see if a changing date, timestamp, or random ID near the top would break prompt caching (which lets providers reuse repeated prompt prefixes at a discount).
4. **Benchmarks (Speed & Size Tests)** — Re-run all 7 sample texts live in your browser to compare Safe, Balanced, and Aggressive modes, estimated tokens saved, and median run time.
5. **How It Works & Optional Web API** — Click through the 6 processing steps and optionally test the live serverless endpoint (`/api/compress`) with sample requests (`200`, `400`, `413`).
6. **Saved History (Local Browser Log)** — A private log inside your browser showing runs you saved, total estimated tokens saved, and a one-click JSON export.
7. **Help & Glossary (Plain Terms & FAQ)** — Searchable everyday definitions for *token*, *context*, *cache*, *Vault*, *benchmark*, *API*, and more, plus honest FAQs.

---

## Privacy & Honest Limitations

### What stays in your browser vs. what uses the optional API
- **Stays in your browser:** Editing text, compressing, token/cost estimates, **Vault** backups (`localStorage`), **Saved History** (`localStorage`), **Cache Check**, and **Benchmarks** all run inside your browser tab. No text is uploaded and no API key is needed.
- **Touches the optional server:** Only two actions make network requests:
  1. The header API status badge checks `GET /api/health` (sends no text).
  2. Clicking **Send Request** inside **How It Works & Optional Web API** (or calling `POST /api/compress` from your own code) sends that request payload to the stateless Vercel serverless function.
- **Zero tracking scripts:** No analytics beacons or ad trackers. (Google Fonts loads `Inter` and `JetBrains Mono`.)

### Honest limitations
- **Does not call an LLM.** Compression is deterministic and rule-based, so it cannot summarize nuance or rewrite prose like a human or AI model.
- **Cannot guarantee full meaning preservation.** Rules are designed to keep errors, outliers, code signatures, and `+`/`-` diff edits intact, but edge cases exist — always review critical outputs and keep originals in the Vault.
- **Token & cost numbers are estimates.** The built-in tokenizer is a fast BPE-calibrated heuristic (typically within ~3%–8% of `tiktoken`). Prices in `src/engine/pricing.ts` are manually dated illustrative snapshots (`2026-12`), not live vendor quotes.
- **Browser storage limit:** Vault (max 25 entries) and Saved History (max 100 entries) use `localStorage`. Very large payloads trigger oldest-first eviction with a visible warning banner.
- **Short prose is intentionally skipped:** Compressing a short 25-word question saves almost nothing and risks changing intent, so Headspace leaves it untouched.
- **Text only:** Images, PDFs, and audio are not supported.
- **Remote API cap:** `POST /api/compress` enforces a 500,000 UTF-8 byte limit (returns HTTP `413` above that).

---

## API Quick Start

You can use the web app without the API, or send text programmatically to the optional stateless endpoint:

```bash
# 1. Check API status
curl https://headspace-ai.vercel.app/api/health

# 2. Compress a sample log payload
curl -X POST https://headspace-ai.vercel.app/api/compress \
  -H "Content-Type: application/json" \
  -d '{
    "input": "2026-12-24T02:00:01Z INFO [api] GET /health 200\n2026-12-24T02:00:02Z INFO [api] GET /health 200\n2026-12-24T02:00:03Z INFO [api] GET /health 200\n2026-12-24T02:00:04Z INFO [api] GET /health 200\n2026-12-24T02:00:05Z FATAL [db] pool exhausted",
    "mode": "balanced",
    "modelId": "claude-sonnet-4"
  }'
```

Full parameter list, Python/TypeScript examples, and MCP schema are in [Live Serverless API Reference](#live-serverless-api-reference) below.

---

## Why I Built This (Originality & Design Goals)

Headspace was independently analyzed, architected, and written **from scratch** by **Gunjan Jain** as a clean-room project inspired by the broader problem space of local context compression (such as `headroomlabs-ai/headroom`). **No code was forked, copied, or vendored.**

| Aspect | Traditional Proxy-Only Tools | **Headspace** |
|---|---|---|
| **Interactive UI** | Basic local dashboard behind a running daemon | Full **Obsidian Dark / Porcelain Light** React Studio runnable instantly in any browser |
| **Setup Friction** | Requires Python/uv/Rust toolchain & local proxy setup | **Zero install** — open the live URL or call `POST /api/compress` immediately |
| **Zero-Network Core** | Split Python + Rust + optional PyTorch/ONNX stack | Single **zero-dependency TypeScript engine** running in Browser, Node, Edge, & Serverless |
| **Cache Checking** | Logs cache bust warnings in terminal output | Visual **byte-offset prefix highlighter** with live estimated waste simulation |
| **Local Vault** | Disk-backed proxy cache | Interactive **browser Vault** with checksum verification & lookup-response preview |
| **Live Benchmarks** | Offline CLI scripts | **Executed live in-browser** with interactive Recharts ROI & volume sliders |
| **Built-in Help** | External docs site required | Searchable **Glossary + FAQ** built right into the app and mirrored here |
| **Authorship** | Multi-maintainer org | **Sole contributor:** Gunjan Jain (`Gunjannnn30`), MIT License |

---

## Live Screenshot Demo

All screenshots below are real **2× Retina captures** taken directly from the live production deployment at [`https://headspace-ai.vercel.app`](https://headspace-ai.vercel.app).

### 1. Compression Studio — Obsidian Dark Theme (Default)
Beginner-friendly first screen with a plain-English intro, 3-step guide, honest disclosures, and live side-by-side compression of a 110-line monotonic SRE incident log (`5,586 → 855 tokens`, **−84.7%** est.), clearly separating **`Browser ready`** (in-browser engine) from live remote **`API online`**, keeping the `FATAL` PostgreSQL panic & stack trace verbatim.

![Headspace Compression Studio — Dark Mode](./docs/assets/studio-dark.png)

### 2. Compression Studio — Porcelain Daylight Theme
Full light/dark theme toggle powered by CSS `color-scheme` and design tokens — crisp contrast for daylight coding environments with glass toast confirmations.

![Headspace Compression Studio — Light Mode](./docs/assets/studio-light.png)

### 3. Command Palette (`⌘K` / `Ctrl+K`)
Accessible native `<dialog>` quick launcher for jumping between views (`1`–`7`), loading any preset scenario, switching compression modes, or toggling themes entirely from the keyboard.

![Headspace Command Palette](./docs/assets/command-palette.png)

### 4. Line-Numbered Semantic Diff View
Color-coded diff inspector distinguishing folded summary templates (emerald), verbatim critical/error signals (rose), and kept context lines — paired with `Split`, `Stacked`, and `Focus Output` layout modes.

![Headspace Semantic Diff View](./docs/assets/studio-diff.png)

### 5. Live Benchmarks & Cost Model
Every bar and latency figure is computed **live in your browser** by running the shipped Headspace engine across all 7 workloads — with interactive monthly request volume scaling and provider pricing tables.

![Headspace Live Benchmarks & Cost Model](./docs/assets/benchmarks.png)

### 6. KV-Cache Alignment & Live-Zone Simulator
Highlights the **exact byte offset** where dynamic ISO timestamps, UUIDs, or request IDs silently bust provider KV-cache prefixes — visually separating the green cacheable prefix from the red invalidated suffix and computing wasted spend per 100K calls.

![Headspace KV-Cache Aligner](./docs/assets/cache-aligner.png)

### 7. Reversible Vault (Compress · Cache · Retrieve)
Inspect every content-addressed `hs_...` snapshot, verify deterministic dual-hash integrity, restore the unmodified original payload, or simulate an MCP `headspace_retrieve(refId)` round-trip.

![Headspace Reversible Vault (CCR)](./docs/assets/vault-ccr.png)

### 8. Interactive Architecture & Live Serverless API Tester
Click any stage in the pipeline to inspect its source module, algorithmic complexity, and preservation invariant — and trigger real `POST /api/compress` probes (`200 OK`, `400 Bad Request`, `413 Payload Too Large`) directly from the browser.

![Headspace Architecture & API](./docs/assets/architecture.png)

### 9. Mobile Responsive View (`375px`)
Zero horizontal overflow across all seven modules on narrow mobile viewports with clean stacked editors, single-column/paired KPI cards, and slide-over navigation.

![Headspace Mobile Studio](./docs/assets/mobile-studio.png)

---

## Measured Performance & Live Benchmarks

Measured directly using the shipped `compress()` / `measureCompression()` pipeline (2 discarded warm-ups + median of 9 passes) in **balanced** mode with **Claude Sonnet 4** pricing (`$3.00 / 1M` input tokens, `$0.30 / 1M` cached input, `$15.00 / 1M` output; **snapshot `2026-12`**, illustrative list pricing):

| Workload Preset | Auto-Routed Engine | Raw Tokens (est.) | Compressed (est.) | Saved | Est. / 1K Calls | Key Signal Preserved |
|---|---|---:|---:|---:|---:|---|
| **SRE Incident Logs** (110 monotonic lines) | `LogSift` | 5,586 | 855 | **84.7%** | **$14.19** | `FATAL` panic + full stack trace verbatim |
| **Paginated API JSON** (28 nodes) | `ArrayForge` | 3,164 | 454 | **85.7%** | **$8.13** | HTTP `503` error + `2840 ms` latency outlier |
| **TypeScript Module** | `SyntaxFold` | 866 | ~640 | **~26%** | ~$0.68 | Exports, interfaces, signatures, `throw` guards |
| **Unified Git Diff** (2 files) | `PatchTrim` | 713 | ~460 | **~35%** | ~$0.76 | All file headers, hunks, & every `+`/`-` edit |
| **RAG Knowledge Chunks** (5 docs) | `ChunkDedup` | 545 | ~290 | **~47%** | ~$0.76 | Unique canonical facts; 3 duplicates merged |
| **Mixed Agent Turn** | `MixedRouter` | 744 | ~380 | **~49%** | ~$1.09 | `FATAL` log line + failing replica `r-8` JSON |
| **Short Prose** (safety floor) | `PassThrough` | 42 | 42 | **0.0%** | $0.00 | Byte-identical (preserves user intent) |

> **Live Suite Total (`balanced`, verified in browser):** **`11,660 → 3,136` estimated tokens (−73.1%)**, avg warm median **`0.90 ms`** in headless Chrome (varies with CPU/GC/tab load).
>
> **Live Serverless API Verification (`https://headspace-ai.vercel.app`):**
> - `GET /api/health` → `HTTP 200` (`healthy`, `v1.0.0`)
> - `GET /api/compress` → `HTTP 405`
> - `POST /api/compress` empty / invalid `mode` → `HTTP 400`
> - `POST /api/compress` unrecognized `modelId` → `HTTP 200` with `unknownModelFallback: true`
> - `POST /api/compress` 130,000 emojis (520,000 UTF-8 bytes) → `HTTP 413`
> - `POST /api/compress` 41-line monotonic SRE log → `HTTP 200`, **`1,102 → 133 tok (−87.9%)`** in **`5 ms`**, ref `hs_c29ad91386`, `FATAL` kept, zero backward timestamp notices.

*(You can re-run the exact benchmark suite live inside the **Benchmarks** tab for `safe`, `balanced`, or `aggressive` modes across any of the 8 supported models.)*

---

## Architecture & Pipeline

Headspace follows a **single-core isomorphic architecture**: the exact same pure TypeScript pipeline inside `src/engine/` executes inside:
1. The **Browser Studio** (instant client-side, zero network latency)
2. The **Vercel Serverless Functions** (`api/compress.ts` and `api/health.ts`, Node ESM)
3. The **Vitest unit test suite** (`src/engine/__tests__/engine.test.ts`)

### System Architecture Diagram

```mermaid
flowchart LR
    A["AI Agent / User Payload\n(Logs, JSON, Code, Diff, RAG, Mixed)"] --> B["Stage 1: Tokenizer\n(BPE-calibrated estimator)"]
    S["System Prompt\n(Frozen Prefix)"] --> C["Stage 2: CacheAligner\n(Volatility & Offset Audit)"]
    B --> D["Stage 3: ContentRouter\n(Multi-Signal Classifier)"]

    D -->|JSON| E1["ArrayForge\n(z-score / IQR outliers)"]
    D -->|Logs / JSONL| E2["LogSift\n(Template normalization)"]
    D -->|Source Code| E3["SyntaxFold\n(Signature & body folding)"]
    D -->|Git Diff| E4["PatchTrim\n(Context trimming)"]
    D -->|RAG Chunks| E5["ChunkDedup\n(Jaccard clustering)"]
    D -->|Long Prose| E6["ProseDistill\n(Word floor & filler prune)"]
    D -->|Mixed Turn| E7["MixedRouter\n(Per-fence dispatch)"]

    E1 & E2 & E3 & E4 & E5 & E6 & E7 --> F["Stage 5: Budget Guard\n(Auto-escalate if > ceiling)"]
    F --> G["Stage 6: Vault (CCR)\n(hs_... checksum snapshot)"]
    G --> H["Stage 7: OutputShaper\n(Cache-safe tail directive)"]
    H --> I["LLM Provider\n(GPT-4o / Claude / Gemini / DeepSeek)"]
    G -.->|"headspace_retrieve(refId)"| I
```

### Request Lifecycle Sequence Diagram

```mermaid
sequenceDiagram
    participant App as AI Agent / Browser UI
    participant Pipe as Headspace Pipeline
    participant Vault as CCR Vault Store
    participant LLM as LLM Provider

    App->>Pipe: compress(rawPayload, { mode, modelId, systemPrompt, outputShaper })
    Pipe->>Pipe: 1. Estimate raw tokens & UTF-8 bytes
    Pipe->>Pipe: 2. CacheAligner scans systemPrompt for volatile timestamps/UUIDs
    Pipe->>Pipe: 3. ContentRouter classifies payload with confidence score
    Pipe->>Pipe: 4. Specialist Engine compresses noise & tags preserved signals
    alt Compressed > targetBudget and mode != aggressive
        Pipe->>Pipe: 5. Budget Guard re-runs engine in aggressive mode
    end
    Pipe->>Vault: 6. Store rawPayload under deterministic key (hs_xxxxxxxxxx)
    Vault-->>Pipe: VaultReference (refId, checksum, TTL)
    Pipe->>Pipe: 7. Append L1/L2/L3 OutputShaper tail instruction (optional)
    Pipe-->>App: CompressionResult (compressed, telemetry, signals, vaultRef, trace)
    App->>LLM: Send compressed payload + frozen system prefix + tail directive
    opt Model needs exact omitted lines
        LLM->>Vault: Tool call: headspace_retrieve(refId)
        Vault-->>LLM: Verified unmodified original payload
    end
```

### KV-Cache Prefix vs. Live-Zone Diagram

```mermaid
flowchart TB
    subgraph Frozen["FROZEN PREFIX ZONE (Byte-Identical Across Turns)"]
        direction LR
        SYS["Static System Prompt\n(No timestamps / UUIDs)"] --> TOOLS["Tool Definitions\n& Schema"] --> HIST["Prior Turns 1..N-1\n(Untouched after send)"]
    end

    subgraph Live["LIVE ZONE (Compressed Every Turn)"]
        direction LR
        NEWTOOL["Fresh Tool Output\n(LogSift / ArrayForge / PatchTrim)"] --> TAIL["OutputShaper Tail\n(Cache-safe verbosity hint)"]
    end

    Frozen --> Live --> HIT["50%–90% Provider KV-Cache Discount\n+ 30%–92% Input Token Reduction"]
```

### Reversible Vault (CCR) State Diagram

```mermaid
stateDiagram-v2
    [*] --> RawPayload: Tool output arrives
    RawPayload --> Checksummed: Dual 32-bit FNV-1a + avalanche mix
    Checksummed --> Indexed: Stored under hs_<10 hex>
    Indexed --> CompressedViewSent: Model receives compact summary + refId
    CompressedViewSent --> Retrieved: Model calls headspace_retrieve(refId)
    Retrieved --> IntegrityVerified: Recompute fingerprint == stored checksum
    IntegrityVerified --> [*]: Original bytes returned verbatim
    Indexed --> Purged: TTL expired or manual purge
    Purged --> [*]
```

---

## Compression Engines Deep Dive

| Engine | Module | Target Input | Core Algorithm | Designed to Preserve Verbatim | Time Complexity |
|---|---|---|---|---|---|
| **`ArrayForge`** | [`src/engine/arrayForge.ts`](./src/engine/arrayForge.ts) | JSON arrays & nested objects | Extracts shared constant fields, computes **mean, std dev (z-score)** & **IQR fences** across numeric columns, summarizes ranges (`min/avg/max`) | First/last boundary items, `error` fields, HTTP 4xx/5xx status objects, statistical numeric outliers | $O(n \log n)$ |
| **`LogSift`** | [`src/engine/logSift.ts`](./src/engine/logSift.ts) | Server logs & JSONL streams | Strips timestamps, UUIDs, IPs, IDs & numeric metrics to normalize repeating `INFO`/`DEBUG`/`TRACE` templates with `[×count \| first → last]` | `FATAL`, `PANIC`, `CRITICAL`, `ERROR`, `EXCEPTION`, `TIMEOUT` lines, indented stack traces, & `WARN` (in safe/balanced) | $O(n)$ |
| **`SyntaxFold`** | [`src/engine/syntaxFold.ts`](./src/engine/syntaxFold.ts) | TS, JS, Python, Go, Rust, Java | Structural brace/indentation scanner preserving declarations and folding long implementation bodies into concise line-range comments | `import`/`export`, `interface`, `type`, `enum`, `class`, `function`/`def` signatures, JSDoc (safe/balanced), `throw`/`catch` error guards | $O(n)$ |
| **`PatchTrim`** | [`src/engine/patchTrim.ts`](./src/engine/patchTrim.ts) | Unified Git diffs (`.diff`/`.patch`) | Keeps a configurable context radius (`safe=2`, `balanced=1`, `aggressive=0`) around changed lines and collapses long unchanged runs | `diff --git`, `---`/`+++`, `@@` hunk headers, and every `+` / `-` line verbatim | $O(n)$ |
| **`ChunkDedup`** | [`src/engine/chunkDedup.ts`](./src/engine/chunkDedup.ts) | RAG & search chunks | Strips chunk metadata headers, builds hybrid **unigram + bigram shingles**, and clusters near-duplicates via **Jaccard similarity** | Highest-information representative chunk per cluster + merged reference note | $O(k^2)$ over chunks |
| **`ProseDistill`** | [`src/engine/proseDistill.ts`](./src/engine/proseDistill.ts) | Long natural language prose | Enforces a strict **word-count safety floor** (`safe=120`, `balanced=75`, `aggressive=40`); removes filler clauses & duplicate sentences | Short prompts (byte-identical!), numbers, percentages, dollar figures, negations (`not`/`never`/`must`), & inline code spans | $O(n)$ |
| **`MixedRouter`** | [`src/engine/pipeline.ts`](./src/engine/pipeline.ts) | Multi-part agent turns | Splits fenced code/JSON/diff blocks from plain/log text and dispatches each segment to its optimal specialist engine | Union of all sub-engine critical signals | $O(n \log n)$ |

### Supporting Pipeline Modules

- **Tokenizer ([`src/engine/tokenizer.ts`](./src/engine/tokenizer.ts))**: Zero-dependency BPE-calibrated regex lexer using an `exec()` loop to avoid allocating large intermediate arrays on 100K+ line logs. Adjusts ratios per LLM family via `tokenMultiplier`.
- **ContentRouter ([`src/engine/detector.ts`](./src/engine/detector.ts))**: Multi-signal classifier returning `{ kind, confidence, reason }`. Supports manual override via `forceKind`.
- **CacheAligner ([`src/engine/cacheAligner.ts`](./src/engine/cacheAligner.ts))**: Scans frozen system prefixes for ISO timestamps, UUIDs, request/trace IDs, clock counters, and volatile template variables. Calculates exact **bust byte offset**, **cache-hit probability**, and **estimated waste per call**. Never rewrites the prompt.
- **OutputShaper ([`src/engine/outputShaper.ts`](./src/engine/outputShaper.ts))**: Generates L1 (`Soft`), L2 (`Mid`), or L3 (`Max`) verbosity-steering instructions designed to be appended strictly to the **tail** of the system prompt — keeping earlier cached prefix tokens warm while reducing expensive output tokens by an estimated 14%–52%.
- **Content-Addressed Hashing ([`src/engine/hash.ts`](./src/engine/hash.ts))**: Dual 32-bit FNV-1a + Murmur-style avalanche mixing yields deterministic 16-hex checksums and compact `hs_<10 hex>` vault keys synchronously in both browsers and Node/serverless runtimes.

---

## Compression Modes & Safety Invariants

| Parameter / Behavior | `safe` | `balanced` *(default)* | `aggressive` |
|---|---|---|---|
| **LogSift `WARN` lines** | Preserved verbatim | Preserved verbatim | Folded by template |
| **ArrayForge z-score / IQR threshold** | `1.7` / `1.25× IQR` | `2.1` / `1.5× IQR` | `2.6` / `2.2× IQR` |
| **ArrayForge head/tail boundaries** | 2 head + 2 tail | 1 head + 1 tail | 1 head + 1 tail |
| **SyntaxFold min body fold lines** | 12 lines | 6 lines | 4 lines |
| **PatchTrim unchanged context radius** | 2 lines | 1 line | 0 lines |
| **ChunkDedup Jaccard threshold** | `0.62` | `0.42` | `0.28` |
| **ProseDistill word safety floor** | 120 words | 75 words | 40 words |
| **`FATAL` / `ERROR` / stack traces** | **Targeted verbatim** | **Targeted verbatim** | **Targeted verbatim** |
| **No-bloat guard** | Skips if `< 4%` savings | Skips if `< 4%` savings | Skips if `< 4%` savings |

---

## Features & Studio Modules

1. **Compression Studio**: Live editable workbench with 7 real-world presets, drag-and-drop / file upload (`.txt`, `.log`, `.json`, `.ts`, `.js`, `.py`, `.md`, `.diff`, `.csv`), instant mode/model/router/budget/output-shaper controls, **4 output tabs** (`Compressed`, `Diff View`, `Signals Kept`, `Pipeline Trace`), copy/download actions, and auto-generated **cURL / TypeScript / MCP** code snippets.
2. **Reversible Vault (CCR)**: Searchable local content-addressed store backed by `localStorage` with checksum verification, full original restoration, single-entry deletion, bulk purge, and a one-click **Simulate Retrieve Tool** JSON inspector.
3. **Cache Aligner**: Interactive system-prompt editor with live green/red byte-map highlighting, volatile ID injector button, clean-prefix loader, exact bust byte offset reporting, and waste-per-100K-calls calculator.
4. **Benchmarks & Cost Model**: Re-runnable in-browser benchmark suite with Recharts **Before vs. After Bar Chart**, **Monthly Input Cost Area Chart** across 10K–10M calls, interactive request-volume slider, scenario matrix table, and 8-model pricing table.
5. **Architecture & API**: Interactive clickable lifecycle pipeline viewer, engine summary cards, and a **Live Serverless Endpoint Tester** wired straight to `POST /api/compress`.
6. **Savings Analytics**: Persistent session history ledger recording runs you log from the Studio, aggregated bar chart by engine, cumulative tokens saved, and one-click JSON export.
7. **Glossary & FAQ**: Built-in searchable dictionary of 16 technical terms (with examples) and interactive accordion answering common engineering questions.

---

## Live Serverless API Reference

### `GET /api/health`
Returns service status, version, author, and list of active compression engines.

```bash
curl https://headspace-ai.vercel.app/api/health
```

```json
{
  "service": "headspace-ai",
  "status": "healthy",
  "version": "1.0.0",
  "engines": ["ArrayForge", "LogSift", "SyntaxFold", "PatchTrim", "ChunkDedup", "ProseDistill", "MixedRouter"],
  "author": "Gunjan Jain",
  "timestamp": "2026-12-23T21:47:49.081Z"
}
```

### `POST /api/compress`
Stateless compression endpoint powered by the exact same engine as the web studio. Accepts JSON payloads up to **500 KB** with full CORS headers enabled (`Access-Control-Allow-Origin: *`).

#### Request Body Parameters

| Field | Type | Default | Description |
|---|---|---|---|
| `input` | `string` *(required)* | — | Raw payload to compress (logs, JSON, code, diff, RAG, mixed, or prose) |
| `mode` | `'safe' \| 'balanced' \| 'aggressive'` | `'balanced'` | Compression aggressiveness profile |
| `modelId` | `string` | `'gpt-4o'` | Pricing/tokenizer profile ID (`claude-sonnet-4`, `claude-opus-4`, `gpt-4.1`, `gemini-2.5-pro`, etc.) |
| `forceKind` | `'auto' \| 'json' \| 'logs' \| 'code' \| 'diff' \| 'rag' \| 'prose' \| 'mixed'` | `'auto'` | Optional override to bypass automatic content routing |
| `targetBudget` | `number` | `undefined` | Optional token ceiling; auto-escalates to `aggressive` if exceeded |
| `outputShaper` | `boolean` | `false` | Emit cache-safe tail verbosity instruction |
| `verbosityLevel` | `1 \| 2 \| 3` | `2` | Verbosity steering intensity (`1` soft, `2` balanced, `3` ultra-terse) |
| `systemPrompt` | `string` | `undefined` | Optional system prompt to audit with `CacheAligner` |

#### cURL Example

```bash
curl -X POST https://headspace-ai.vercel.app/api/compress \
  -H "Content-Type: application/json" \
  -d '{
    "input": "2026-12-24T02:00:01Z INFO [api] GET /health 200\n...repeat...\n2026-12-24T02:02:01Z FATAL [db] pool exhausted",
    "mode": "balanced",
    "modelId": "claude-sonnet-4",
    "outputShaper": true,
    "verbosityLevel": 2
  }'
```

#### Python Example

```python
import requests

resp = requests.post(
    "https://headspace-ai.vercel.app/api/compress",
    json={
        "input": open("incident.log").read(),
        "mode": "balanced",
        "modelId": "claude-sonnet-4",
        "outputShaper": True,
    },
    timeout=15,
)
data = resp.json()
print(f"{data['engine']}: {data['tokensBefore']} -> {data['tokensAfter']} ({data['compressionPct']}% saved)")
print(f"Vault Ref: {data['vaultRef']['refId']}")
```

---

## Using the TypeScript Engine Directly

Because `src/engine/` has **zero external dependencies**, you can drop it into any Node.js, Bun, Deno, Cloudflare Worker, Next.js, or Vite application:

```ts
import { compress, analyzeCacheAlignment } from './src/engine';

// 1. Compress tool output before appending to messages
const result = compress(rawToolOutput, {
  mode: 'balanced',
  modelId: 'claude-sonnet-4',
  targetBudget: 2000,
  outputShaper: true,
  verbosityLevel: 2,
  systemPrompt: mySystemPrompt,
});

console.log({
  engine: result.engine,
  before: result.tokensBefore,
  after: result.tokensAfter,
  savedPct: result.compressionPct,
  latencyMs: result.latencyMs,
  vaultRef: result.vaultRef?.refId,
  preservedSignals: result.preservedSignals.length,
});

// 2. Audit system prompt volatility independently
const cacheAudit = analyzeCacheAlignment(mySystemPrompt, 'claude-sonnet-4');
if (!cacheAudit.isStable) {
  console.warn(`Cache bust at byte ${cacheAudit.bustByteOffset}:`, cacheAudit.issues);
}
```

### Companion MCP Tool Schema

```json
[
  {
    "name": "headspace_compress",
    "description": "Compress tool outputs, JSON arrays, logs, code, diffs, or RAG chunks while keeping errors and outliers verbatim.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "input": { "type": "string" },
        "mode": { "type": "string", "enum": ["safe", "balanced", "aggressive"] },
        "modelId": { "type": "string" }
      },
      "required": ["input"]
    }
  },
  {
    "name": "headspace_retrieve",
    "description": "Retrieve the unmodified original payload stored in the Headspace Vault by refId.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "refId": { "type": "string", "pattern": "^hs_[0-9a-f]{10}$" }
      },
      "required": ["refId"]
    }
  }
]
```

---

## Model Pricing Reference

Configured inside [`src/engine/pricing.ts`](./src/engine/pricing.ts) (USD per 1M tokens — **snapshot `2026-12`**, verified against published vendor docs where available; tier, batch, and cache-write fees vary):

| Model | Provider | Input | Cached Input | Output | Context Window | Source |
|---|---|---:|---:|---:|---:|---|
| **GPT-4o** | OpenAI | $2.50 | $1.250 | $10.00 | 128K | [OpenAI](https://openai.com/api/pricing/) |
| **GPT-4.1** *(legacy)* | OpenAI | $2.00 | $0.500 | $8.00 | 1,000K | [OpenAI](https://openai.com/api/pricing/) |
| **o3-mini** | OpenAI | $1.10 | $0.275 | $4.40 | 200K | [OpenAI](https://openai.com/api/pricing/) |
| **Claude Sonnet 4** | Anthropic | $3.00 | $0.300 | $15.00 | 200K | [Anthropic](https://www.anthropic.com/pricing) |
| **Claude Opus 4.0** | Anthropic | $15.00 | $1.500 | $75.00 | 200K | [Anthropic](https://www.anthropic.com/pricing) |
| **Gemini 2.5 Pro** | Google | $1.25 | $0.310 | $10.00 | 1,000K | [Google](https://ai.google.dev/pricing) |
| **Gemini 2.5 Flash** | Google | $0.30 | $0.030 | $2.50 | 1,000K | [Google](https://ai.google.dev/pricing) |
| **DeepSeek V3** | DeepSeek | $0.27 | $0.070 | $1.10 | 128K | [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing) |

---

## Project Structure (Every File Explained)

```text
headspace/
├── api/
│   ├── compress.ts                 # Live Vercel Serverless POST /api/compress handler
│   └── health.ts                   # Live Vercel Serverless GET /api/health handler
├── docs/assets/
│   ├── hero.svg                    # Custom vector hero banner
│   ├── studio-dark.png             # Live 2x Retina capture — Studio (Dark)
│   ├── studio-light.png            # Live 2x Retina capture — Studio (Light)
│   ├── studio-diff.png             # Live 2x Retina capture — Line-Numbered Diff View
│   ├── command-palette.png         # Live 2x Retina capture — Cmd/Ctrl+K Palette
│   ├── benchmarks.png              # Live 2x Retina capture — Benchmarks & ROI
│   ├── cache-aligner.png           # Live 2x Retina capture — KV-Cache Aligner
│   ├── vault-ccr.png               # Live 2x Retina capture — Reversible Vault (CCR)
│   ├── architecture.png            # Live 2x Retina capture — Architecture & API
│   └── mobile-studio.png           # Live 2x Retina capture — 375px Mobile Layout
├── src/
│   ├── hooks/
│   │   └── useApiHealth.ts         # Real /api/health probe (checking/online/offline)
│   ├── utils/
│   │   └── storage.ts              # localStorage quota eviction & byte formatting
│   ├── engine/                     # Zero-dependency isomorphic TypeScript core
│   │   ├── benchmark.ts            # Warm-up + repeated median / p95 timing helper
│   │   ├── types.ts                # Core interfaces & telemetry contracts
│   │   ├── tokenizer.ts            # Fast BPE-calibrated token estimator
│   │   ├── pricing.ts              # LLM pricing catalog & cost formatters
│   │   ├── hash.ts                 # Dual 32-bit FNV-1a + avalanche content hashing
│   │   ├── detector.ts             # Multi-signal ContentRouter classifier
│   │   ├── arrayForge.ts           # Statistical JSON array/object compressor
│   │   ├── logSift.ts              # Template-normalized log & JSONL compressor
│   │   ├── syntaxFold.ts           # Structure-aware source code compressor
│   │   ├── patchTrim.ts            # Unified Git diff compressor
│   │   ├── chunkDedup.ts           # Hybrid Jaccard RAG chunk deduplicator
│   │   ├── proseDistill.ts         # Safe prose compressor with word floor
│   │   ├── cacheAligner.ts         # KV-cache prefix volatility auditor
│   │   ├── outputShaper.ts         # Cache-safe tail verbosity directive builder
│   │   ├── pipeline.ts             # Unified compress() orchestrator & MixedRouter
│   │   ├── presets.ts              # 7 realistic sample payloads & scenarios
│   │   ├── index.ts                # Public barrel export
│   │   └── __tests__/
│   │       └── engine.test.ts      # Vitest unit tests (23/23 passing)
│   ├── data/
│   │   └── knowledge.ts            # Structured Glossary & FAQ datasets
│   ├── components/
│   │   ├── UiPrimitives.tsx        # Badge, CopyButton, StatCard, Toast primitives
│   │   ├── CommandPalette.tsx      # Native <dialog> Cmd/Ctrl+K quick actions palette
│   │   ├── StudioView.tsx          # Main workbench (Split/Stacked/Focus + Diff View)
│   │   ├── VaultView.tsx           # CCR Vault browser & retrieve simulator
│   │   ├── CacheAlignerView.tsx    # Prefix volatility byte-map simulator
│   │   ├── BenchmarksView.tsx      # Live benchmark runner + Recharts dashboards
│   │   ├── ArchitectureView.tsx    # Pipeline explorer + live /api/compress tester
│   │   ├── AnalyticsView.tsx       # Persistent localStorage telemetry ledger
│   │   └── DocsView.tsx            # Help & Glossary (plain terms & FAQ)
│   ├── App.tsx                     # App shell, sidebar, drawer, theme & state
│   ├── index.css                   # Obsidian & Porcelain design tokens (Tailwind v4)
│   └── main.tsx                    # React 19 entrypoint
├── index.html                      # Document metadata, color-scheme, favicon
├── package.json                    # Dependencies & scripts
├── tsconfig.json                   # Strict TypeScript config (src + api)
├── vite.config.ts                  # Vite bundler & manual chunk splitting
├── vercel.json                     # Vercel SPA rewrites, CORS & API routes
├── LICENSE                         # MIT License (Gunjan Jain)
└── README.md                       # Complete documentation
```

---

## Local Development, Testing & Deployment

### Prerequisites
- **Node.js 20+** (built and verified on Node 24)
- **npm 10+**

### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/Gunjannnn30/headspace.git
cd headspace

# 2. Install dependencies
npm install

# 3. Start the Vite dev server (http://localhost:5173)
npm run dev
```

### Type-Check, Test & Build

```bash
# Type-check, test (including mocked LLM provider & endpoint tests), and build
npm run lint
npm test
npm run build
```

### Deploy to Vercel

```bash
npm install -g vercel
vercel login
vercel deploy --prod
```

> **Note on Node ESM imports:** All relative imports inside `src/engine/*.ts` and `api/compress.ts` intentionally use `.js` extensions (standard TypeScript `bundler`/Node ESM convention) so Vercel's Node 26 serverless runtime resolves modules cleanly without `ERR_MODULE_NOT_FOUND`.

---

## Privacy, Security & Honest Limitations (Detailed)

### Privacy & Security
- **Local in Browser Studio:** Compression runs, token estimates, Vault backups (`localStorage`), Saved History (`localStorage`), Cache Check, and Benchmarks all run inside your browser tab. No prompts, logs, or API keys are uploaded when editing or compressing.
- **Optional Server Interactions:** Only the header health pill (`GET /api/health`, sends no text) and clicking **Send Request** in the optional API Tester (`POST /api/compress`) contact the server.
- **No Tracking Scripts:** Headspace ships zero analytics trackers or ad beacons (Google Fonts loads `Inter` and `JetBrains Mono`).
- **Stateless Serverless API:** `POST /api/compress` holds no database state, does not log payload bodies, and enforces a 500,000 UTF-8 byte cap.

### Honest Limitations (When to Skip)
- **Does Not Call an LLM:** All shortening is deterministic and rule-based — no semantic summarization.
- **Cannot Guarantee Meaning Preservation:** Heuristics aim to retain critical signals, but always inspect important outputs and keep originals in the Vault.
- **Short Conversational Prompts & Dense Prose:** Compressing a 20-word question saves 0% tokens and risks distorting nuance. Headspace intentionally leaves short prose byte-identical via its safety word floor.
- **Approximate Tokenizer:** The built-in lexer is BPE-calibrated (typically within ~3%–8% of `tiktoken`) to remain zero-dependency and execute in milliseconds. Use your provider's `usage` field for exact invoice reconciliation.
- **Non-Text / Binary Media:** Image and audio compression are outside the scope of this text/structured-payload engine.
- **Very Tiny Repetitive Payloads:** When folding headers would add more bytes than folding saves (e.g., a 6-line snippet), the no-bloat guard intentionally skips compression and returns the original verbatim.

---

## Terms & Definitions (Glossary)

| Term | Acronym | Category | Definition | Concrete Example |
|---|---|---|---|---|
| **Token** | — | Core | Atomic sub-word unit billed and processed by LLMs (~3.5–4 English chars on average; JSON braces, UUIDs, and stack traces cost disproportionately more). | `"FATAL"` ≈ 1–2 tokens, while a UUID burns 14–18 tokens. |
| **Byte-Pair Encoding** | `BPE` | Core | Deterministic sub-word tokenization algorithm used by GPT, Claude, and Gemini families that merges frequent character pairs into vocabulary tokens. | Identifiers, numbers, and punctuation runs tokenize separately. |
| **Context Window** | — | Core | Maximum input + output tokens an LLM can attend to in one call (e.g., 128K GPT-4o, 200K Claude 4, 1M Gemini 2.5 Pro). | Shrinking a 55K-token tool dump to 14K preserves 75% headroom. |
| **Compress-Cache-Retrieve** | `CCR` | Compression | Reversible pattern where the raw original is indexed locally under a content-addressed key before sending the compressed view. Models retrieve originals on demand. | Vault key `hs_8e32de3ab3` restores the exact 110-line log. |
| **Statistical Outlier Retention** | — | Compression | Computing mean, standard deviation (`z-score`), and Interquartile Range (`IQR`) fences across numeric JSON columns so spikes and anomalies survive without brittle keyword lists. | Out of 28 nodes averaging ~48 ms, `node_1022` (`2840 ms`) survives automatically. |
| **Template Normalization** | — | Compression | Stripping volatile fields (timestamps, UUIDs, IPs, numeric metrics) to collapse identical repeating `INFO`/`DEBUG` log lines into one summary line with counts & time spans. | 65 `GET /v2/health` lines collapse into `[×65 \| 02:00 → 02:11]`. |
| **Structural Body Folding** | — | Compression | Keeping imports, exports, interfaces, types, signatures, and error guards while folding verbose inner implementations into line-range markers. | Keeps `export function evaluateRateLimit(...)` while folding 18 body lines. |
| **Jaccard Similarity Shingling** | — | Compression | Splitting RAG passages into overlapping unigram/bigram sets and measuring `\|A ∩ B\| / \|A ∪ B\|` to merge near-duplicate retrieved documents. | Three overlapping prompt-caching docs collapse into 1 canonical chunk. |
| **Safety Word Floor** | — | Compression | Minimum word-count gate preventing prose compression from touching short prompts where savings are negligible and intent risk is high. | A 24-word question returns byte-identical (`0` tokens changed). |
| **KV-Cache Prefix** | `KV` | Caching | Key-Value attention tensors cached server-side by LLM providers when leading prompt tokens match byte-for-byte — typically 50%–90% cheaper. | Claude Sonnet 4: `$3.00/M` uncached vs `$0.30/M` cached input. |
| **Cache Busting** | — | Caching | An accidental byte change near the start of a prompt (e.g., timestamp or UUID inside the system prompt) that discards the cached prefix and forces full recomputation. | Moving `req_id=...` out of the system prompt restores up to 90% discount. |
| **Live-Zone Compression** | — | Caching | Keeping earlier turns ("frozen prefix") byte-identical for cache hits while compressing only newly appended tool outputs ("live zone"). | Turns 1–3 remain frozen; Turn 4 tool dump is compressed by `LogSift`. |
| **Output Shaping** | — | Cost & Latency | Appending a concise verbosity directive strictly at the **tail** of the system prompt to trim expensive output tokens without busting the KV prefix cache. | On Claude Opus 4.0 (`$75/M` output vs `$15/M` input), trimming 30% output saves 5× more per token. |
| **Time to First Token** | `TTFT` | Cost & Latency | Latency between submitting a request and receiving the first streamed response token. Lower input tokens reduce prefill compute and speed up TTFT. | Cutting 40K tokens to 12K significantly lowers prefill wait time. |
| **Model Context Protocol** | `MCP` | Protocols | Open standard letting AI coding agents invoke external tools (`headspace_compress`, `headspace_retrieve`) over a unified JSON-RPC schema. | Agent calls `headspace_retrieve` with `refId` when raw context is needed. |
| **Idempotency & Checksum** | — | Protocols | Deterministic dual-hash fingerprinting guarantees identical inputs produce identical `hs_...` keys and enables byte-for-byte integrity verification. | Vault verifies computed fingerprint equals stored checksum on retrieval. |

---

## Frequently Asked Questions (FAQ)

<details open>
<summary><b>0. Does Headspace call an AI model (LLM) to summarize my text?</b></summary>

No. Headspace uses deterministic, rule-based TypeScript code — not an AI model. It never sends your text to OpenAI, Anthropic, Google, or any LLM, and you do not need an API key.
</details>

<details>
<summary><b>1. What is Headspace and how is it different from Headroom?</b></summary>

Headspace is a clean-room, independently designed and authored TypeScript context compression engine, interactive browser studio, and live serverless API inspired by the problem space of local LLM context compression. Unlike proxy-only Python setups with basic local dashboards, Headspace runs zero-dependency directly in your browser and on Vercel Serverless Functions with real-time diffing, an interactive Vault (saved original texts), a live cache-reuse checker, live in-browser benchmarking, and original rule-based modules (`ArrayForge`, `LogSift`, `SyntaxFold`, `PatchTrim`, `ChunkDedup`, `ProseDistill`).
</details>

<details>
<summary><b>2. Does Headspace send my logs, code, or API keys to any external server?</b></summary>

Compression, token estimates, Vault backups (`localStorage`), cache checks, and benchmarks all run locally inside your browser tab — no API key is required and nothing is uploaded while editing or compressing. Only two optional actions touch the network: the header API status badge pings `GET /api/health` (sending no text), and the optional API Tester in **How It Works & Optional Web API** sends whatever text you click to send to the stateless `POST /api/compress` endpoint.
</details>

<details>
<summary><b>3. Will compressing logs or JSON hide the bug or FATAL error I am debugging?</b></summary>

Headspace uses rule-based heuristics designed to keep important clues: `LogSift` targets `WARN` (in safe/balanced), `ERROR`, `FATAL`, `PANIC`, `EXCEPTION`, and indented stack trace lines verbatim, and `ArrayForge` targets HTTP 4xx/5xx records, populated error fields, first/last boundaries, and numeric latency outliers. However, rule-based compression **cannot guarantee full meaning preservation** for every input — always inspect important outputs and keep originals in the Vault.
</details>

<details>
<summary><b>4. What if the LLM genuinely needs an omitted line or record?</b></summary>

Every compressed run uses the **Compress-Cache-Retrieve (CCR)** Vault pattern. The exact unmodified payload is indexed under a deterministic key (e.g., `hs_8e32de3ab3`). Expose `headspace_retrieve(refId)` as a function/MCP tool so the model can fetch the raw original on demand.
</details>

<details>
<summary><b>5. Why did the Short Prose preset return 0% savings?</b></summary>

Honesty and safety! Short conversational prompts and dense prose contain very little repetitive entropy. Compressing a 25-word user question risks corrupting intent while saving almost nothing. Headspace intentionally applies a safety word floor and keeps short prose byte-identical.
</details>

<details>
<summary><b>6. Does compressing earlier messages break OpenAI or Anthropic prompt caching?</b></summary>

It would if you mutated old turns on every request. Headspace enforces **Live-Zone Compression**: older system + history turns stay frozen and byte-identical so providers keep returning cached KV prefixes (50%–90% cheaper). Only newly arriving tool outputs are compressed. `CacheAligner` also flags volatile timestamps or UUIDs that silently bust your prefix.
</details>

<details>
<summary><b>7. How accurate are the token counts and dollar estimates?</b></summary>

To stay zero-dependency and execute in milliseconds inside browsers and serverless workers, Headspace uses a deterministic BPE-calibrated estimator adjusted per model family (`GPT-4o`, `Claude 4`, `Gemini 2.5`, `DeepSeek V3`). Typical variance vs. `tiktoken` is within ~3%–8% on English, code, and JSON. Pair with provider response `usage` fields for exact billing reconciliation.
</details>

<details>
<summary><b>8. What is Output Shaping and why does it save so much money?</b></summary>

Output tokens typically cost **3× to 5× more** than input tokens (e.g., `$75/M` output vs `$15/M` input on Claude Opus 4.0). `OutputShaper` appends a concise verbosity directive strictly to the **tail** of your system prompt — keeping your earlier prefix cache warm while reducing ceremonial preambles and filler restatements.
</details>

<details>
<summary><b>9. Can I call Headspace programmatically from cURL, Python, or Node.js?</b></summary>

Yes! Call the live serverless endpoint at `POST https://headspace-ai.vercel.app/api/compress` (health check: `GET /api/health`), or import the zero-dependency TypeScript engine directly from [`src/engine/pipeline.ts`](./src/engine/pipeline.ts) inside any Node, Bun, Deno, Cloudflare Worker, or Vite/Next.js project.
</details>

<details>
<summary><b>10. Which compression mode should I pick in production?</b></summary>

- **`safe`** — Best for critical incident response, security reviews, and audits (preserves `WARN`, extra diff context, docstrings, and 2 boundary records).
- **`balanced`** *(default)* — Best for everyday coding agents and tool outputs.
- **`aggressive`** — Best when approaching a hard context ceiling or handling massive repetitive telemetry dumps.
</details>

<details>
<summary><b>11. Why does the live Vercel API use `.js` extensions on `.ts` relative imports?</b></summary>

The repository declares `"type": "module"` in `package.json`. Under Vercel's Node 26 ESM serverless runtime, extensionless imports fail with `ERR_MODULE_NOT_FOUND`. Using `.js` extensions on relative imports is the official TypeScript/ESM standard and works seamlessly across Vite, Vitest, `tsc`, and Node serverless functions.
</details>

<details>
<summary><b>12. Who maintains Headspace and can I use it commercially?</b></summary>

Headspace is independently created and solely maintained by **Gunjan Jain** ([`@Gunjannnn30`](https://github.com/Gunjannnn30)) and released under the permissive **MIT License**. You are free to use, modify, and ship it in personal or commercial applications.
</details>

---

## Author & License

- **Sole Author & Maintainer:** **Gunjan Jain** ([@Gunjannnn30](https://github.com/Gunjannnn30) · `gunjan.workbusiness@gmail.com`)
- **License:** [MIT License](./LICENSE) — Copyright © 2026 Gunjan Jain
- **Live App:** [`https://headspace-ai.vercel.app`](https://headspace-ai.vercel.app)

<div align="center">
  <sub>Built with precision using React 19, TypeScript, Tailwind CSS v4, Vite, Recharts, Vitest, and Vercel Serverless Functions.</sub>
</div>
