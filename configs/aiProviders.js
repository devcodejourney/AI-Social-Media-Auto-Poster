import { GoogleGenerativeAI } from "@google/generative-ai";

const TIMEOUT_MS = 30000;

// error with HTTP status so retry logic can skip client errors
class AIProviderError extends Error {
  constructor(provider, status, message) {
    super(`[${provider}] ${status ? `HTTP ${status}: ` : ""}${message}`);
    this.status = status;
  }
}

const postJSON = async (provider, url, headers, body) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AIProviderError(provider, res.status, data?.error?.message || res.statusText);
  }
  return data;
};

// ---------- Gemini ----------
const createGemini = (apiKey, model) => {
  const client = new GoogleGenerativeAI(apiKey).getGenerativeModel({ model });
  return async (prompt) => {
    try {
      const result = await client.generateContent(prompt, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      return result.response.text();
    } catch (error) {
      const status = error.status ?? (Number(error.message?.match(/\[(\d{3}) /)?.[1]) || undefined);
      throw new AIProviderError("gemini", status, error.message);
    }
  };
};

// ---------- OpenAI (GPT) ----------
const createOpenAI = (apiKey, model) => async (prompt) => {
  const data = await postJSON(
    "openai",
    "https://api.openai.com/v1/chat/completions",
    { Authorization: `Bearer ${apiKey}` },
    { model, messages: [{ role: "user", content: prompt }] }
  );
  return data?.choices?.[0]?.message?.content || "";
};

// ---------- Anthropic (Claude) ----------
const createClaude = (apiKey, model) => async (prompt) => {
  const data = await postJSON(
    "claude",
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    { model, max_tokens: 1024, messages: [{ role: "user", content: prompt }] }
  );
  return (data?.content || [])
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
};

// provider registry: name -> env keys, default model, factory
const PROVIDERS = {
  gemini: {
    label: "Google Gemini",
    keyEnv: "GOOGLE_API_KEY",
    modelEnv: "GEMINI_MODEL",
    defaultModel: "gemini-2.5-flash",
    create: createGemini,
  },
  openai: {
    label: "OpenAI GPT",
    keyEnv: "OPENAI_API_KEY",
    modelEnv: "OPENAI_MODEL",
    defaultModel: "gpt-4o-mini",
    create: createOpenAI,
  },
  claude: {
    label: "Anthropic Claude",
    keyEnv: "ANTHROPIC_API_KEY",
    modelEnv: "CLAUDE_MODEL",
    defaultModel: "claude-sonnet-4-5",
    create: createClaude,
  },
};

/**
 * Build the list of AI providers to use, in priority order.
 * AI_PROVIDER="claude,gemini" -> try Claude first, then Gemini as fallback.
 * If AI_PROVIDER is not set, every provider with an API key is used (gemini, openai, claude).
 * Returns { providers, errors } where errors lists invalid/unconfigured names.
 */
const loadProviders = (env = process.env) => {
  const requested = (env.AI_PROVIDER || "")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  const names = requested.length > 0 ? [...new Set(requested)] : Object.keys(PROVIDERS);
  const providers = [];
  const errors = [];

  for (const name of names) {
    const def = PROVIDERS[name];
    if (!def) {
      errors.push(`Unknown AI provider "${name}" (use: ${Object.keys(PROVIDERS).join(", ")})`);
      continue;
    }
    const apiKey = env[def.keyEnv];
    // treat .env.example placeholders (your_...) as not set
    if (!apiKey || apiKey.startsWith("your_")) {
      if (requested.length > 0) errors.push(`${def.keyEnv} is missing for provider "${name}"`);
      continue;
    }
    const model = env[def.modelEnv] || def.defaultModel;
    providers.push({ name, label: def.label, model, generate: def.create(apiKey, model) });
  }

  return { providers, errors };
};

export { loadProviders, PROVIDERS, AIProviderError };
