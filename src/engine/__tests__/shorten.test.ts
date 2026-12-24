import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getLlmPublicStatus,
  parseStructuredRewrite,
  resolveLlmConfig,
  rewriteWithLlm,
} from '../../../api/_lib/llmProvider.js';
import { createShortenHandler, resetRateLimiterForTests } from '../../../api/shorten.js';

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 0;
  let body: unknown = null;
  let ended = false;
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    json(payload: unknown) {
      body = payload;
    },
    end() {
      ended = true;
    },
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown>,
    getHeaders: () => headers,
    isEnded: () => ended,
  };
  return res;
}

afterEach(() => {
  resetRateLimiterForTests();
  vi.restoreAllMocks();
});

describe('LLM provider configuration', () => {
  it('reports unconfigured when no provider API keys exist', () => {
    expect(resolveLlmConfig({})).toBeNull();
    const status = getLlmPublicStatus({});
    expect(status.configured).toBe(false);
    expect(status.provider).toBeNull();
    expect(status.model).toBeNull();
    expect(status.setupHint).toMatch(/OPENAI_API_KEY/);
  });

  it('auto-detects openai, anthropic, and gemini keys without exposing secrets', () => {
    const oai = resolveLlmConfig({ OPENAI_API_KEY: 'sk-test-secret' });
    expect(oai?.provider).toBe('openai');
    expect(oai?.model).toBe('gpt-4o-mini');

    const ant = resolveLlmConfig({ ANTHROPIC_API_KEY: 'ant-test-secret' });
    expect(ant?.provider).toBe('anthropic');
    expect(ant?.model).toBe('claude-haiku-4-5-20251001');

    const gem = resolveLlmConfig({ GEMINI_API_KEY: 'gem-test-secret' });
    expect(gem?.provider).toBe('gemini');
    expect(gem?.model).toBe('gemini-2.5-flash');

    const pub = getLlmPublicStatus({ OPENAI_API_KEY: 'sk-never-leak-this' });
    expect(pub.configured).toBe(true);
    expect(JSON.stringify(pub)).not.toContain('sk-never-leak-this');
  });

  it('honors explicit LLM_PROVIDER, LLM_MODEL, and rejects insecure LLM_BASE_URL', () => {
    const cfg = resolveLlmConfig({
      LLM_PROVIDER: 'openai',
      LLM_API_KEY: 'custom-secret',
      LLM_MODEL: 'my-fast-model',
      LLM_BASE_URL: 'https://openrouter.ai/api/v1/',
    });
    expect(cfg?.provider).toBe('openai');
    expect(cfg?.model).toBe('my-fast-model');
    expect(cfg?.baseUrl).toBe('https://openrouter.ai/api/v1');

    expect(() =>
      resolveLlmConfig({
        LLM_PROVIDER: 'openai',
        OPENAI_API_KEY: 'sk-test',
        LLM_BASE_URL: 'http://evil.example.com/v1',
      })
    ).toThrow(/https:\/\//);

    expect(() => resolveLlmConfig({ LLM_PROVIDER: 'unknown', OPENAI_API_KEY: 'sk' })).toThrow(
      /must be one of/
    );
  });
});

describe('parseStructuredRewrite', () => {
  it('parses direct JSON and markdown-fenced JSON', () => {
    const direct = parseStructuredRewrite(
      '{"revisedText":"Write a short polite email confirming Friday.","changeSummary":["Removed filler greetings","Kept Friday deadline"]}'
    );
    expect(direct.revisedText).toBe('Write a short polite email confirming Friday.');
    expect(direct.changeSummary).toHaveLength(2);

    const fenced = parseStructuredRewrite(
      '```json\n{"revisedText":"Tightened prompt.","changeSummary":["Cut repetition"]}\n```'
    );
    expect(fenced.revisedText).toBe('Tightened prompt.');
    expect(fenced.changeSummary).toEqual(['Cut repetition']);
  });

  it('rejects empty or invalid model output rather than claiming success', () => {
    expect(() => parseStructuredRewrite('')).toThrow(/empty/i);
    expect(() => parseStructuredRewrite('not json at all')).toThrow(/structured JSON/i);
    expect(() => parseStructuredRewrite('{"revisedText":"   "}')).toThrow(/empty revisedText/i);
  });
});

describe('rewriteWithLlm (mocked fetch boundary)', () => {
  it('supports OpenAI response format and sends Authorization header', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  revisedText: 'Draft a warm 120-word email confirming Friday launch at 2 PM.',
                  changeSummary: ['Removed redundant phrasing', 'Kept Friday 2 PM and tone'],
                }),
              },
            },
          ],
          usage: { prompt_tokens: 180, completion_tokens: 45, total_tokens: 225 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const out = await rewriteWithLlm(
      { input: 'Very long verbose email prompt...', preserveGoals: 'Keep Friday 2 PM', strength: 'balanced' },
      { provider: 'openai', model: 'gpt-4o-mini', apiKey: 'sk-test-123456', timeoutMs: 5000 },
      mockFetch
    );

    expect(out.provider).toBe('openai');
    expect(out.revisedText).toContain('Friday launch at 2 PM');
    expect(out.usage.totalTokens).toBe(225);
    const [url, init] = mockFetch.mock.calls[0];
    expect(String(url)).toContain('/chat/completions');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer sk-test-123456');
  });

  it('supports Anthropic response format', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                revisedText: 'Summarize this article in 5 bullets for beginners.',
                changeSummary: ['Cut repeated audience note'],
              }),
            },
          ],
          usage: { input_tokens: 120, output_tokens: 30 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const out = await rewriteWithLlm(
      { input: 'Long prompt...', strength: 'short' },
      { provider: 'anthropic', model: 'claude-haiku-4-5-20251001', apiKey: 'ant-key-999', timeoutMs: 5000 },
      mockFetch
    );

    expect(out.provider).toBe('anthropic');
    expect(out.usage.totalTokens).toBe(150);
    expect(out.revisedText).toBe('Summarize this article in 5 bullets for beginners.');
  });

  it('supports Gemini response format and keeps API key out of the URL', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      revisedText: 'Review this TypeScript function for bugs and edge cases.',
                      changeSummary: ['Shortened intro sentence'],
                    }),
                  },
                ],
              },
            },
          ],
          usageMetadata: { promptTokenCount: 95, candidatesTokenCount: 28, totalTokenCount: 123 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const out = await rewriteWithLlm(
      { input: 'Please review my code...', strength: 'gentle' },
      { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: 'gem-secret-key', timeoutMs: 5000 },
      mockFetch
    );

    const [url, init] = mockFetch.mock.calls[0];
    expect(String(url)).not.toContain('gem-secret-key');
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('gem-secret-key');
    expect(out.usage.totalTokens).toBe(123);
  });

  it('redacts secrets on auth error and handles 429 rate limits and timeouts', async () => {
    const secret = 'sk-super-secret-value-123';
    const authFail = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(`Invalid key: ${secret}`, { status: 401 })
    );
    await expect(
      rewriteWithLlm(
        { input: 'hello', strength: 'balanced' },
        { provider: 'openai', model: 'gpt-4o-mini', apiKey: secret, timeoutMs: 5000 },
        authFail
      )
    ).rejects.toSatisfy((err: Error & { status?: number; code?: string }) => {
      return (
        err.status === 502 &&
        err.code === 'PROVIDER_AUTH_ERROR' &&
        !err.message.includes(secret)
      );
    });

    const rateFail = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('Too many requests', { status: 429 })
    );
    await expect(
      rewriteWithLlm(
        { input: 'hello', strength: 'balanced' },
        { provider: 'openai', model: 'gpt-4o-mini', apiKey: secret, timeoutMs: 5000 },
        rateFail
      )
    ).rejects.toMatchObject({ status: 429, code: 'RATE_LIMITED' });

    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    const timeoutFail = vi.fn<typeof fetch>().mockRejectedValue(abortErr);
    await expect(
      rewriteWithLlm(
        { input: 'hello', strength: 'balanced' },
        { provider: 'openai', model: 'gpt-4o-mini', apiKey: secret, timeoutMs: 1000 },
        timeoutFail
      )
    ).rejects.toMatchObject({ status: 504, code: 'LLM_TIMEOUT' });
  });
});

describe('POST /api/shorten handler', () => {
  it('returns 405 for GET, 400 for invalid input/strength, and 413 for oversized UTF-8 payload', async () => {
    const handler = createShortenHandler({ env: {} });

    const res405 = createMockRes();
    await handler({ method: 'GET' }, res405);
    expect(res405.getStatus()).toBe(405);

    const resEmpty = createMockRes();
    await handler({ method: 'POST', body: { input: '   ' } }, resEmpty);
    expect(resEmpty.getStatus()).toBe(400);

    const resStrength = createMockRes();
    await handler({ method: 'POST', body: { input: 'hi', strength: 'extreme' } }, resStrength);
    expect(resStrength.getStatus()).toBe(400);

    const resBig = createMockRes();
    await handler({ method: 'POST', body: { input: '🔥'.repeat(7000) } }, resBig);
    expect(resBig.getStatus()).toBe(413);
  });

  it('returns 503 LLM_NOT_CONFIGURED clearly when no key is set', async () => {
    const handler = createShortenHandler({ env: {} });
    const res = createMockRes();
    await handler({ method: 'POST', body: { input: 'Please shorten this draft prompt.' } }, res);
    expect(res.getStatus()).toBe(503);
    expect(res.getBody().ok).toBe(false);
    expect(res.getBody().code).toBe('LLM_NOT_CONFIGURED');
  });

  it('returns 200 with revisedText, changeSummary, token estimates, and honest warning when configured', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  revisedText: 'Write a friendly 100-word email confirming the launch on May 12.',
                  changeSummary: ['Removed repetitive setup lines', 'Kept May 12 date and word limit'],
                }),
              },
            },
          ],
          usage: { prompt_tokens: 140, completion_tokens: 35, total_tokens: 175 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const handler = createShortenHandler({
      env: { OPENAI_API_KEY: 'sk-mock-only' },
      fetchImpl: mockFetch,
    });
    const res = createMockRes();
    await handler(
      {
        method: 'POST',
        body: {
          input:
            'Hi AI, I was hoping you could maybe help me out today by writing a really friendly and warm email. It should be around 100 words long if possible, and please make sure to confirm that our launch date is May 12 and thank everyone for their hard work.',
          preserveGoals: 'Keep May 12 launch date and friendly tone',
          strength: 'balanced',
        },
      },
      res
    );

    expect(res.getStatus()).toBe(200);
    const data = res.getBody();
    expect(data.ok).toBe(true);
    expect(data.provider).toBe('openai');
    expect(data.revisedText).toBe('Write a friendly 100-word email confirming the launch on May 12.');
    expect(Array.isArray(data.changeSummary)).toBe(true);
    expect(typeof data.tokensBefore).toBe('number');
    expect(typeof data.tokensAfter).toBe('number');
    expect(String(data.warning)).toMatch(/compare|review/i);
  });

  it('throttles bursts from the same IP with HTTP 429 and Retry-After', async () => {
    const handler = createShortenHandler({ env: {}, now: () => 1_700_000_000_000 });
    for (let i = 0; i < 12; i++) {
      const r = createMockRes();
      await handler(
        { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.10' }, body: { input: 'test' } },
        r
      );
      expect(r.getStatus()).toBe(503);
    }
    const blocked = createMockRes();
    await handler(
      { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.10' }, body: { input: 'test' } },
      blocked
    );
    expect(blocked.getStatus()).toBe(429);
    expect(blocked.getHeaders()['retry-after']).toBeDefined();
  });
});
