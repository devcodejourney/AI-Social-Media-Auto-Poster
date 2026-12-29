# 🤖 AI Social Media Auto-Poster

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933?logo=node.js&logoColor=white)
![ES Modules](https://img.shields.io/badge/Module-ESM-F7DF1E?logo=javascript&logoColor=black)
![Gemini](https://img.shields.io/badge/AI-Gemini%20%7C%20GPT%20%7C%20Claude-4285F4)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

A Node.js service that uses **Google Gemini**, **OpenAI (GPT)**, or **Anthropic (Claude)** to generate social media posts and publishes them to **X (Twitter)** and **Facebook** on a schedule.

---

## 📑 Table of Contents

- [Quick Start](#-quick-start)
- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [Scripts](#-scripts)
- [Environment Variables](#-environment-variables)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Module Reference](#-module-reference)
- [Adding a New Platform](#-adding-a-new-platform)
- [Local Development & Testing](#-local-development--testing)
- [Health Check API](#-health-check-api)
- [Getting API Keys](#-getting-api-keys)
- [Troubleshooting](#-troubleshooting)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Author](#-author)
- [License](#-license)

---

## ⚡ Quick Start

```bash
git clone https://github.com/devcodejourney/AI-Social-Media-Auto-Poster.git
cd AI-Social-Media-Auto-Poster
npm install
cp .env.example .env        # then add at least one AI API key (Gemini, OpenAI, or Claude)
```

Set `DRY_RUN=true` in `.env` for a safe first run, then:

```bash
npm run dev
```

Generated posts will be printed in the console — nothing is published.

> [!IMPORTANT]
> The scheduler runs **immediately on startup**. With `DRY_RUN=false` and valid credentials, a real post is published as soon as the app starts.

---

## ✨ Features

| Feature | Details |
| --- | --- |
| AI content | Google Gemini (`gemini-2.5-flash`), OpenAI GPT (`gpt-4o-mini`), and Anthropic Claude (`claude-sonnet-4-5`) |
| Automatic fallback | Set `AI_PROVIDER=claude,openai,gemini` to fall back to the next provider if one fails |
| Platforms | X (Twitter), Facebook — LinkedIn in progress |
| Platform-specific prompts | Short post for X (truncated to 280 chars), longer post for Facebook |
| Retry | Up to 3 attempts with backoff (2s → 4s); no retry on `400/401/403/404` |
| Auto platform detection | A platform is enabled only if all its credentials are present |
| Fault isolation | `Promise.allSettled` — one platform failing doesn't affect others |
| Dry run | `DRY_RUN=true` prints posts instead of publishing |
| Health endpoint | `GET /health` returns config + last run results |
| Graceful shutdown | Stops scheduler and server on `SIGINT` / `SIGTERM` |
| No overlapping runs | `preventOverrun` skips a run if the previous one is still going |
| Timeouts | Gemini requests time out after 30s, Facebook after 15s |
| Topic variety | The same topic is never picked twice in a row |
| Input validation | Invalid/negative `POST_INTERVAL_HOURS` falls back to `5` |
| Tests | Unit tests with the built-in `node:test` runner |

---

## 🧰 Tech Stack

| Package | Purpose |
| --- | --- |
| [`@google/generative-ai`](https://www.npmjs.com/package/@google/generative-ai) | Gemini content generation (OpenAI & Claude use native `fetch`) |
| [`twitter-api-v2`](https://www.npmjs.com/package/twitter-api-v2) | Posting to X (OAuth 1.0a user context) |
| [`axios`](https://www.npmjs.com/package/axios) | Facebook Graph API requests |
| [`toad-scheduler`](https://www.npmjs.com/package/toad-scheduler) | Interval-based job scheduling |
| [`dotenv`](https://www.npmjs.com/package/dotenv) | Loading `.env` variables |
| [`chalk`](https://www.npmjs.com/package/chalk) | Colored console logs |
| [`linkedin-api-client`](https://www.npmjs.com/package/linkedin-api-client) | LinkedIn (in progress) |
| [`nodemon`](https://www.npmjs.com/package/nodemon) *(dev)* | Auto-restart during development |

The project uses **ES Modules** (`"type": "module"`), so use `import` / `export` and include the `.js` extension in relative imports.

---

## 📜 Scripts

| Command | Description |
| --- | --- |
| `npm start` | Run the app with Node |
| `npm run dev` | Run with `nodemon` (auto-restart on file changes) |
| `npm test` | Run unit tests (`node --test`) |

---

## 🔐 Environment Variables

Copy `.env.example` to `.env` and fill in the values.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `AI_PROVIDER` | | All with keys (`gemini,openai,claude`) | Comma-separated priority order: `gemini`, `openai`, `claude` |
| `GOOGLE_API_KEY` | Any 1 AI key | — | Google Gemini API key |
| `GEMINI_MODEL` | | `gemini-2.5-flash` | Gemini model name |
| `OPENAI_API_KEY` | Any 1 AI key | — | OpenAI (GPT) API key |
| `OPENAI_MODEL` | | `gpt-4o-mini` | OpenAI model name |
| `ANTHROPIC_API_KEY` | Any 1 AI key | — | Anthropic (Claude) API key |
| `CLAUDE_MODEL` | | `claude-sonnet-4-5` | Claude model name |
| `PORT` | | `3000` | HTTP server port |
| `POST_INTERVAL_HOURS` | | `5` | Hours between runs (must be > 0, decimals allowed) |
| `POST_TOPICS` | | Built-in list in `utils.js` | Comma-separated topics |
| `DRY_RUN` | | `false` | `true` = print only, don't publish |
| `TWITTER_CONSUMER_API_KEY` | X | — | X API key |
| `TWITTER_CONSUMER_API_SECRET` | X | — | X API secret |
| `TWITTER_ACCESS_TOKEN` | X | — | X access token |
| `TWITTER_ACCESS_TOKEN_SECRET` | X | — | X access token secret |
| `FACEBOOK_ACCESS_TOKEN` | Facebook | — | Facebook **Page** access token |
| `FACEBOOK_PAGE_ID` | Facebook | — | Facebook Page ID |
| `LINKEDIN_ACCESS_TOKEN` | | — | Reserved (LinkedIn in progress) |

> [!CAUTION]
> Never commit your `.env` file. It is already listed in `.gitignore`.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    A["Startup: load .env, validate GOOGLE_API_KEY"] --> B["Build enabled platforms list"]
    B --> C["Start HTTP server (/ and /health)"]
    B --> D["ToadScheduler: runImmediately, then every N hours"]
    D --> E["Pick random topic"]
    E --> F["For each platform (in parallel)"]
    F --> G["buildPrompt(topic)"]
    G --> H["generateContent() with retry"]
    H --> I["format() e.g. truncate to 280"]
    I --> J{"DRY_RUN?"}
    J -- yes --> K["Print to console"]
    J -- no --> L["post(content)"]
    K --> M["Update /health status"]
    L --> M
```

### Run flow

1. `index.js` loads `.env` and exits if `GOOGLE_API_KEY` is missing.
2. It builds a `platforms` array and keeps only entries whose credentials exist.
3. Each scheduled run picks a random topic from `postTopics` (never the same as the previous run).
4. For every enabled platform, in parallel:
   - builds a platform-specific prompt
   - generates text with Gemini (with retry)
   - cleans the text with `removeSpecialCharacters` and formats it
   - publishes it (or prints it in dry-run mode)
5. Results are logged and saved for `GET /health`.

---

## 📁 Project Structure

```
AI-Social-Media-Auto-Poster/
├── configs/
│   ├── aiProviders.js      # Gemini, OpenAI (GPT), and Claude providers + fallback loader
│   ├── facebookConfig.js   # Facebook Graph API (v19.0) posting
│   ├── twitterConfig.js    # X API v2 posting
│   └── linkedInConfig.js   # LinkedIn — work in progress, not wired up
├── test/
│   ├── aiProviders.test.js # Unit tests for AI providers
│   └── utils.test.js       # Unit tests for utils.js
├── index.js                # Entry point: server, scheduler, prompts, Gemini
├── utils.js                # Topics + text helpers
├── .env.example            # Environment variable template
├── .gitignore
├── package.json
├── LICENSE
└── README.md
```

---

## 📚 Module Reference

### `configs/twitterConfig.js`

| Export | Signature | Description |
| --- | --- | --- |
| `isTwitterConfigured` | `() => boolean` | `true` if all 4 X credentials are set |
| `handlePostContentToTwitter` | `(text: string) => Promise<object>` | Posts a tweet via `client.v2.tweet()`. Throws on failure |

### `configs/facebookConfig.js`

| Export | Signature | Description |
| --- | --- | --- |
| `isFacebookConfigured` | `() => boolean` | `true` if token and page ID are set |
| `handlePostContentToFacebook` | `(text: string) => Promise<object>` | `POST /{page_id}/feed`. Throws on failure |

### `utils.js`

| Export | Description |
| --- | --- |
| `postTopics` | Topics from `POST_TOPICS`, or `defaultTopics` if not set |
| `getRandomNumber(n)` | Random integer from `0` to `n - 1` |
| `pickTopic(topics?)` | Random topic, avoiding the previous pick. Throws if the list is empty |
| `parsePositiveNumber(value, fallback)` | Returns `value` as a number if it is > 0, otherwise `fallback` |
| `removeSpecialCharacters(str)` | Removes characters other than letters, numbers, whitespace and `, . ? : - " ' # !` (removes emojis) |
| `truncateText(str, max)` | Cuts at the last full word and adds `...` if longer than `max` |
| `getCurrentTimeStamps()` | Unix timestamp in seconds |
| `generateNonce()` | Random 10-character alphanumeric string |

### Key functions in `index.js`

| Function | Description |
| --- | --- |
| `buildTwitterPrompt(topic)` | Prompt for a short, catchy X post |
| `buildFacebookPrompt(topic)` | Prompt for a longer Facebook post (80–150 words) |
| `generateContent(prompt)` | Calls Gemini with retry; throws on empty output |

---

## 🧩 Adding a New Platform

Each platform follows the same pattern, so adding one takes 3 steps.

**1. Create `configs/<platform>Config.js`**

```javascript
import dotenv from "dotenv";
dotenv.config();

const TOKEN = process.env.MYPLATFORM_ACCESS_TOKEN;

const isMyPlatformConfigured = () => Boolean(TOKEN);

const handlePostContentToMyPlatform = async (contentToPost) => {
  if (!TOKEN) throw new Error("MyPlatform credentials are missing in .env");
  // call the platform API here and return the response data
  // throw on failure so it is reported as "failed"
};

export { handlePostContentToMyPlatform, isMyPlatformConfigured };
```

**2. Register it in the `platforms` array in `index.js`**

```javascript
{
  name: "MyPlatform",
  enabled: isMyPlatformConfigured(),
  buildPrompt: buildMyPlatformPrompt,   // (topic) => string
  format: (text) => text,               // e.g. truncate to the platform limit
  post: handlePostContentToMyPlatform,
},
```

**3. Add the new variables to `.env.example` and the [Environment Variables](#-environment-variables) table.**

> [!NOTE]
> `post()` must **throw** on failure — that's how the run summary and `/health` know it failed.

---

## 🧪 Local Development & Testing

**Safe testing with dry run**

```env
DRY_RUN=true
POST_INTERVAL_HOURS=1
```

```bash
npm run dev
```

**Test a single platform** — set only that platform's credentials; the others are skipped automatically.

**Run unit tests**

```bash
npm test
```

Tests live in `test/` and use Node's built-in `node:test` runner (no extra dependencies). Name new files `*.test.js`.

**Check that files load without errors**

```bash
node --check index.js
```

> [!NOTE]
> Tests currently cover `utils.js`. API calls (Gemini, X, Facebook) are not covered — use `DRY_RUN=true` to check them manually.

---

## 💓 Health Check API

### `GET /`

Returns `200` with plain text: `AI Social Media Auto-Poster is running`.

### `GET /health`

```json
{
  "status": "ok",
  "dryRun": false,
  "platforms": ["X (Twitter)", "Facebook"],
  "intervalHours": 5,
  "startedAt": "2026-01-01T00:00:00.000Z",
  "lastRun": "2026-01-01T00:00:05.000Z",
  "lastResults": {
    "X (Twitter)": "success",
    "Facebook": "failed: <error message>"
  }
}
```

`lastRun` and `lastResults` are `null` until the first run finishes. Any other path returns `404`.

---

## 🔑 Getting API Keys

- **Google Gemini** — [aistudio.google.com](https://aistudio.google.com)
- **OpenAI (GPT)** — [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
- **Anthropic (Claude)** — [console.anthropic.com](https://console.anthropic.com/)
- **X (formerly Twitter)** — [developer.x.com](https://developer.x.com/en) — app needs **Read and Write** permission
- **Facebook** — [developers.facebook.com/docs](https://developers.facebook.com/docs/) — use a **Page** access token with posting permission

---

## ❓ Troubleshooting

| Problem | Solution |
| --- | --- |
| `GOOGLE_API_KEY is missing in .env` | Add your Gemini API key to `.env` |
| `API key not valid` | Check the key in Google AI Studio (this error is not retried) |
| `No social media credentials found` | Add X and/or Facebook credentials to `.env` |
| X returns `403` | Give the X app **Read and Write** permission, then regenerate the access tokens |
| Facebook error | Make sure you use a **Page** token, not a user token |
| `Cannot use import statement outside a module` | Use Node.js 18+ and keep `"type": "module"` in `package.json` |
| Port already in use | Change `PORT` in `.env` |

---

## 🗺️ Roadmap

- [ ] LinkedIn integration (`configs/linkedInConfig.js`)
- [x] Automated tests (utils)
- [ ] Tests for platform posting (with mocked APIs)
- [ ] Image generation for posts
- [ ] Content performance analytics
- [ ] Custom prompt templates via config

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes, run `npm test`, and check with `DRY_RUN=true`
4. Commit: `git commit -m "feat: add amazing feature"`
5. Push: `git push origin feature/amazing-feature`
6. Open a Pull Request against the `dev` branch

**Guidelines**

- Use ES Modules syntax.
- Put platform code in `configs/`, not in `index.js`.
- Never hardcode credentials — use `.env`.
- When you add a new variable, update `.env.example` and this README.

---

## 👨‍💻 Author

**DevCode Journey** — [GitHub](https://github.com/devcodejourney)

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [Google Generative AI](https://ai.google.dev/)
- [twitter-api-v2](https://github.com/PLhery/node-twitter-api-v2)
- [Facebook Graph API](https://developers.facebook.com/docs/graph-api/)
- [Toad Scheduler](https://github.com/kibertoad/toad-scheduler)
