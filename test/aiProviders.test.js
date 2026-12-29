import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import { loadProviders } from "../configs/aiProviders.js";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

// helper: mock fetch and capture the request
const mockFetch = (status, body) => {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return calls;
};

test("loadProviders uses all providers with keys in default order", () => {
  const { providers, errors } = loadProviders({
    GOOGLE_API_KEY: "g",
    OPENAI_API_KEY: "o",
    ANTHROPIC_API_KEY: "a",
  });
  assert.deepEqual(providers.map((p) => p.name), ["gemini", "openai", "claude"]);
  assert.deepEqual(errors, []);
});

test("loadProviders respects AI_PROVIDER order and custom models", () => {
  const { providers } = loadProviders({
    AI_PROVIDER: "Claude, openai",
    OPENAI_API_KEY: "o",
    ANTHROPIC_API_KEY: "a",
    CLAUDE_MODEL: "my-claude",
  });
  assert.deepEqual(providers.map((p) => p.name), ["claude", "openai"]);
  assert.equal(providers[0].model, "my-claude");
  assert.equal(providers[1].model, "gpt-4o-mini");
});

test("loadProviders reports unknown provider and missing key", () => {
  const { providers, errors } = loadProviders({ AI_PROVIDER: "gpt5,openai" });
  assert.equal(providers.length, 0);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /Unknown AI provider "gpt5"/);
  assert.match(errors[1], /OPENAI_API_KEY is missing/);
});

test("loadProviders ignores .env.example placeholder keys", () => {
  const { providers } = loadProviders({ OPENAI_API_KEY: "your_openai_api_key", GOOGLE_API_KEY: "g" });
  assert.deepEqual(providers.map((p) => p.name), ["gemini"]);
});

test("OpenAI provider sends correct request and parses response", async () => {
  const calls = mockFetch(200, { choices: [{ message: { content: "hello from gpt" } }] });
  const [p] = loadProviders({ AI_PROVIDER: "openai", OPENAI_API_KEY: "sk-test" }).providers;
  assert.equal(await p.generate("prompt"), "hello from gpt");
  assert.equal(calls[0].url, "https://api.openai.com/v1/chat/completions");
  assert.equal(calls[0].opts.headers.Authorization, "Bearer sk-test");
  const body = JSON.parse(calls[0].opts.body);
  assert.equal(body.model, "gpt-4o-mini");
  assert.deepEqual(body.messages, [{ role: "user", content: "prompt" }]);
});

test("Claude provider sends correct request and parses response", async () => {
  const calls = mockFetch(200, { content: [{ type: "text", text: "hello " }, { type: "text", text: "from claude" }] });
  const [p] = loadProviders({ AI_PROVIDER: "claude", ANTHROPIC_API_KEY: "ak-test" }).providers;
  assert.equal(await p.generate("prompt"), "hello from claude");
  assert.equal(calls[0].url, "https://api.anthropic.com/v1/messages");
  assert.equal(calls[0].opts.headers["x-api-key"], "ak-test");
  assert.equal(calls[0].opts.headers["anthropic-version"], "2023-06-01");
  const body = JSON.parse(calls[0].opts.body);
  assert.equal(body.model, "claude-sonnet-4-5");
  assert.equal(body.max_tokens, 1024);
});

test("Gemini provider parses response", async () => {
  mockFetch(200, { candidates: [{ content: { parts: [{ text: "hello from gemini" }], role: "model" }, finishReason: "STOP" }] });
  const [p] = loadProviders({ AI_PROVIDER: "gemini", GOOGLE_API_KEY: "g" }).providers;
  assert.equal(await p.generate("prompt"), "hello from gemini");
});

test("providers throw errors with HTTP status", async () => {
  mockFetch(401, { error: { message: "invalid key" } });
  const { providers } = loadProviders({ GOOGLE_API_KEY: "g", OPENAI_API_KEY: "o", ANTHROPIC_API_KEY: "a" });
  for (const p of providers) {
    await assert.rejects(p.generate("x"), (err) => {
      assert.equal(err.status, 401, `${p.name} status`);
      assert.match(err.message, new RegExp(`\\[${p.name}\\]`));
      return true;
    });
  }
});
