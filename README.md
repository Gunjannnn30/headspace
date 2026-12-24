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
  <a href="#live-screenshot-demo">Screenshots</a> ·
  <a href="#architecture--pipeline">Architecture</a> ·
  <a href="#compression-engines-deep-dive">Engines</a> ·
  <a href="#live-serverless-api-reference">API Reference</a> ·
  <a href="#terms--definitions-glossary">Glossary</a> ·
  <a href="#frequently-asked-questions-faq">FAQ</a>
</p>

</div>

---

## Table of Contents

1. [What Is Headspace?](#what-is-headspace)
2. [Why I Built This (Originality & Design Goals)](#why-i-built-this-originality--design-goals)
3. [Live Screenshot Demo](#live-screenshot-demo)
4. [Measured Performance & Live Benchmarks](#measured-performance--live-benchmarks)
5. [Architecture & Pipeline](#architecture--pipeline)
   - [System Architecture Diagram](#system-architecture-diagram)
   - [Request Lifecycle Sequence Diagram](#request-lifecycle-sequence-diagram)
   - [KV-Cache Prefix vs. Live-Zone Diagram](#kv-cache-prefix-vs-live-zone-diagram)
   - [Reversible Vault (CCR) State Diagram](#reversible-vault-ccr-state-diagram)
6. [Compression Engines Deep Dive](#compression-engines-deep-dive)
7. [Compression Modes & Safety Invariants](#compression-modes--safety-invariants)
8. [Features & Studio Modules](#features--studio-modules)
9. [Live Serverless API Reference](#live-serverless-api-reference)
10. [Using the TypeScript Engine Directly](#using-the-typescript-engine-directly)
11. [Model Pricing Reference](#model-pricing-reference)
12. [Project Structure (Every File Explained)](#project-structure-every-file-explained)
13. [Local Development, Testing & Deployment](#local-development-testing--deployment)
14. [Privacy, Security & Honest Limitations](#privacy-security--honest-limitations)
15. [Terms & Definitions (Glossary)](#terms--definitions-glossary)
16. [Frequently Asked Questions (FAQ)](#frequently-asked-questions-faq)
17. [Author & License](#author--license)

---

## What Is Headspace?

**Headspace** is a zero-dependency, isomorphic TypeScript **context compression engine**, **interactive browser studio**, **reversible CCR vault**, **KV-cache volatility auditor**, and **live Vercel Serverless API** built for AI engineers and LLM agent workflows.

Modern coding and SRE agents waste **50%–90%** of their input token budget reading repetitive garbage: identical `INFO`/`DEBUG` server logs, massive paginated JSON arrays, unchanged Git diff context lines, verbose source code bodies, and overlapping RAG chunks. That bloat causes three expensive problems:

1. **Inflated LLM API bills** — you pay per million input tokens, and output tokens cost 3×–5× more.
2. **Higher latency (TTFT)** — more input tokens mean longer prefill computation before the first token streams back.
3. **"Lost in the middle" failures** — burying a single `FATAL` panic inside 10,000 tokens of routine heartbeats causes models to miss critical root causes.

**Headspace fixes this before the prompt ever leaves your application** — compressing repetitive structure while guaranteeing that critical signals (`FATAL`, `ERROR`, stack traces, HTTP 4xx/5xx records, statistical numeric outliers, first/last boundaries, public code signatures, and `+`/`-` diff edits) survive verbatim.

- **Live Web Studio:** [`https://headspace-ai.vercel.app`](https://headspace-ai.vercel.app)
- **Live Health Endpoint:** [`https://headspace-ai.vercel.app/api/health`](https://headspace-ai.vercel.app/api/health)
- **Live Compression Endpoint:** `POST https://headspace-ai.vercel.app/api/compress`
- **Source Repository:** [`https://github.com/Gunjannnn30/headspace`](https://github.com/Gunjannnn30/headspace)

---

## Why I Built This (Originality & Design Goals)

Headspace was independently analyzed, architected, and written **100% from scratch** by **Gunjan Jain** as a clean-room project inspired by the broader problem space of local context compression (such as `headroomlabs-ai/headroom`). **No code was forked, copied, or vendored.**

Key ways Headspace pushes the experience further:

| Aspect | Traditional Proxy-Only Tools | **Headspace** |
|---|---|---|
| **Interactive UI** | Basic local static/Jinja dashboard behind a running daemon | Full **Obsidian Dark / Porcelain Light** React Studio runnable instantly in any browser |
| **Setup Friction** | Requires Python/uv/Rust toolchain & local proxy setup | **Zero install** — open the live URL or call `POST /api/compress` immediately |
| **Zero-Network Core** | Split Python + Rust + optional PyTorch/ONNX stack | Single **zero-dependency TypeScript engine** running in Browser, Node, Edge, & Serverless |
| **KV-Cache Auditing** | Logs cache bust warnings in terminal output | Visual **byte-offset prefix highlighter** with live cost-waste simulation |
| **Reversible Vault (CCR)** | Disk-backed proxy cache | Interactive **browser Vault** with checksum verification & MCP retrieve-tool simulator |
| **Live Benchmarks** | Offline CLI scripts | **Executed live in-browser** with interactive Recharts ROI & volume sliders |
| **Built-in Education** | External docs site required | Searchable **Glossary + FAQ** built right into the app and mirrored here |
| **Authorship** | Multi-maintainer org | **Sole contributor:** Gunjan Jain (`Gunjannnn30`), MIT License |

---

## Live Screenshot Demo

All screenshots below are real **2× Retina captures** taken directly from the live production deployment at [`https://headspace-ai.vercel.app`](https://headspace-ai.vercel.app).

### 1. Compression Studio — Obsidian Dark Theme (Default)
Side-by-side live compression of a 110-line monotonic SRE incident log (`5,586 → 855 tokens`, **−84.7%** est.), clearly separating **`Local ready`** (in-browser engine) from live remote **`API online · 458ms`**, preserving the `FATAL` PostgreSQL panic & stack trace verbatim, with a collapsed-by-default tuning bar, `1-Run Time` + **Measure warm median** toggle, and Diff/Signals/Trace views.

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

| Engine | Module | Target Input | Core Algorithm | Always Preserved Verbatim | Time Complexity |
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
| **`FATAL` / `ERROR` / stack traces** | **Always verbatim** | **Always verbatim** | **Always verbatim** |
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
│   │       └── engine.test.ts      # Vitest unit tests (9/9 passing)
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
│   │   └── DocsView.tsx            # Searchable Glossary & FAQ accordion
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
npm run lint     # Strict tsc --noEmit across src/ and api/
npm test         # Runs Vitest suite (23/23 assertions across engine, storage, and API)
npm run build    # Produces optimized production bundle in dist/
```

### Deploy to Vercel

```bash
npm install -g vercel
vercel login
vercel deploy --prod
```

> **Note on Node ESM imports:** All relative imports inside `src/engine/*.ts` and `api/compress.ts` intentionally use `.js` extensions (standard TypeScript `bundler`/Node ESM convention) so Vercel's Node 26 serverless runtime resolves modules cleanly without `ERR_MODULE_NOT_FOUND`.

---

## Privacy, Security & Honest Limitations

### Privacy & Security
- **100% Local in Studio Mode:** Every compression run, token count, Vault snapshot (`localStorage`), cache audit, and benchmark executes inside your browser tab. No prompts, logs, or API keys leave your device.
- **Zero External Telemetry Beacons:** Unlike tools that phone home by default, Headspace ships **zero** analytics trackers, beacons, or third-party scripts (aside from Google Fonts for `Inter` and `JetBrains Mono`).
- **Stateless Serverless API:** `POST /api/compress` holds zero database state, logs no user payload bodies, and enforces a 500 KB payload cap to prevent resource exhaustion.

### Honest Limitations (When to Skip)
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
| **Output Shaping** | — | Cost & Latency | Appending a concise verbosity directive strictly at the **tail** of the system prompt to trim expensive output tokens without busting the KV prefix cache. | On Claude Opus 4 (`$75/M` output vs `$15/M` input), trimming 30% output saves 5× more per token. |
| **Time to First Token** | `TTFT` | Cost & Latency | Latency between submitting a request and receiving the first streamed response token. Lower input tokens reduce prefill compute and speed up TTFT. | Cutting 40K tokens to 12K significantly lowers prefill wait time. |
| **Model Context Protocol** | `MCP` | Protocols | Open standard letting AI coding agents invoke external tools (`headspace_compress`, `headspace_retrieve`) over a unified JSON-RPC schema. | Agent calls `headspace_retrieve` with `refId` when raw context is needed. |
| **Idempotency & Checksum** | — | Protocols | Deterministic dual-hash fingerprinting guarantees identical inputs produce identical `hs_...` keys and enables byte-for-byte integrity verification. | Vault verifies computed fingerprint equals stored checksum on retrieval. |

---

## Frequently Asked Questions (FAQ)

<details open>
<summary><b>1. What is Headspace and how is it different from Headroom?</b></summary>

Headspace is a clean-room, independently designed and authored TypeScript context compression engine, interactive browser studio, and live serverless API inspired by the problem space of local LLM context compression. Unlike proxy-only Python setups with basic local dashboards, Headspace runs zero-dependency directly in your browser and on Vercel Serverless Functions with real-time diffing, an interactive Reversible Vault (CCR), a live KV-cache volatility simulator, live in-browser benchmarking, and 100% original modules (`ArrayForge`, `LogSift`, `SyntaxFold`, `PatchTrim`, `ChunkDedup`, `ProseDistill`).
</details>

<details>
<summary><b>2. Does Headspace send my logs, code, or API keys to any external server?</b></summary>

No. In the web studio, 100% of compression, tokenization, Vault storage (`localStorage`), cache auditing, and benchmarking execute locally inside your browser tab with zero network calls and no API key required. The optional `POST /api/compress` endpoint is stateless and only processes payloads you explicitly POST to it.
</details>

<details>
<summary><b>3. Will compressing logs or JSON hide the bug or FATAL error I am debugging?</b></summary>

That is the #1 invariant Headspace enforces. `LogSift` never collapses `WARN` (in safe/balanced), `ERROR`, `FATAL`, `PANIC`, `EXCEPTION`, or indented stack trace lines — they are emitted verbatim with original line numbers. `ArrayForge` uses statistical `z-score`/`IQR` fences and error/status field detection so failing HTTP 4xx/5xx records, populated error fields, first/last boundaries, and numeric latency outliers are always preserved.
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

Output tokens typically cost **3× to 5× more** than input tokens (e.g., `$75/M` output vs `$15/M` input on Claude Opus 4). `OutputShaper` appends a concise verbosity directive strictly to the **tail** of your system prompt — keeping your earlier prefix cache warm while reducing ceremonial preambles and filler restatements.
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
