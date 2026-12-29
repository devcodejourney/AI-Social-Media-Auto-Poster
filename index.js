// load environmental variables first (must be the first import)
import "dotenv/config";

import http from "http";

// imports
import { ToadScheduler, SimpleIntervalJob, AsyncTask } from "toad-scheduler";
import chalk from "chalk";

import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  handlePostContentToTwitter,
  isTwitterConfigured,
} from "./configs/twitterConfig.js";
import {
  handlePostContentToFacebook,
  isFacebookConfigured,
} from "./configs/facebookConfig.js";
import {
  pickTopic,
  parsePositiveNumber,
  removeSpecialCharacters,
  truncateText,
} from "./utils.js";

const PORT = process.env.PORT || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const POST_INTERVAL_HOURS = parsePositiveNumber(process.env.POST_INTERVAL_HOURS, 5);
const GEMINI_TIMEOUT_MS = 30000;
const TWITTER_MAX_LENGTH = 280;
const DRY_RUN = process.env.DRY_RUN === "true";
const MAX_RETRIES = 3;

// status shown on /health
const status = { startedAt: new Date().toISOString(), lastRun: null, lastResults: null };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (!process.env.GOOGLE_API_KEY) {
  console.error(chalk.bgRed.bold("GOOGLE_API_KEY is missing in .env"));
  process.exit(1);
}

// create an instance of google AI with your Google Api Key
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
const model = genAI.getGenerativeModel(
  { model: GEMINI_MODEL },
  { timeout: GEMINI_TIMEOUT_MS }
);

// platform specific prompts
const buildTwitterPrompt = (topic) => `Write a Twitter-style post about ${topic} that captures attention in the first few words. The post should:
    - Feel authentic and conversational
    - Include an interesting fact, observation, or personal insight
    - Create engagement through a thought-provoking statement or question
    - End with 2-3 relevant hashtags
    - Stay under 270 characters
    - Avoid clichés and corporate-speak

    Extra points for adding humor or a clever twist!

    For example:
    Bad: "Just learned about rainbows. They're cool. #science #nature"
    Good: "Mind blown: turns out rainbows aren't actually in a specific location - everyone sees their own personal rainbow from a different spot. Makes me feel special ngl #science #mindblown"

    Return only the post text.`;

const buildFacebookPrompt = (topic) => `Write an engaging Facebook post about ${topic}. The post should:
    - Start with a strong hook in the first line
    - Be 3-5 short paragraphs (around 80-150 words)
    - Share an interesting fact, story, or practical insight
    - End with a question to encourage comments
    - Include 3-5 relevant hashtags at the end
    - Feel authentic and conversational, avoid corporate-speak

    Return only the post text.`;

// generate content with retry (exponential backoff: 2s, 4s)
const generateContent = async (prompt) => {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      const text = removeSpecialCharacters(result.response.text()).trim();
      if (!text) throw new Error("Gemini returned empty content");
      return text;
    } catch (error) {
      // no point retrying client errors like invalid API key (400/401/403/404)
      const isClientError = /\[(400|401|403|404) /.test(error.message);
      if (attempt === MAX_RETRIES || isClientError) throw error;
      console.log(chalk.yellow(`Gemini attempt ${attempt} failed: ${error.message}. Retrying...`));
      await sleep(2000 * 2 ** (attempt - 1));
    }
  }
};

// only platforms with credentials are used
const platforms = [
  {
    name: "X (Twitter)",
    enabled: isTwitterConfigured(),
    buildPrompt: buildTwitterPrompt,
    format: (text) => truncateText(text, TWITTER_MAX_LENGTH),
    post: handlePostContentToTwitter,
  },
  {
    name: "Facebook",
    enabled: isFacebookConfigured(),
    buildPrompt: buildFacebookPrompt,
    format: (text) => text,
    post: handlePostContentToFacebook,
  },
].filter((p) => p.enabled);

if (platforms.length === 0) {
  console.log(chalk.yellow("No social media credentials found. Nothing will be posted until you add them to .env."));
}
if (DRY_RUN) {
  console.log(chalk.yellow("DRY_RUN is enabled. Posts will be printed, not published."));
}

// create an instance of Toad scheduler
const scheduler = new ToadScheduler();

// create an async task
const task = new AsyncTask(
  "auto post task",
  async () => {
    const topic = pickTopic();
    console.log(chalk.cyan(`Generating posts about: ${topic}`));

    // generate + post per platform, one failure does not stop the others
    const results = await Promise.allSettled(
      platforms.map(async (p) => {
        const content = p.format(await generateContent(p.buildPrompt(topic)));
        if (DRY_RUN) {
          console.log(chalk.magenta(`[DRY RUN] ${p.name}:\n${content}\n`));
          return;
        }
        return p.post(content);
      })
    );

    status.lastRun = new Date().toISOString();
    status.lastResults = {};
    platforms.forEach((p, i) => {
      const ok = results[i].status === "fulfilled";
      status.lastResults[p.name] = ok ? "success" : `failed: ${results[i].reason?.message || "unknown"}`;
      console.log(`${p.name}: ${ok ? chalk.green("success") : chalk.red("failed")}`);
    });
  },
  (error) => {
    console.error(chalk.bgRed.bold("Error occurred in auto post task:"), error?.message || error);
  }
);

// posting interval can be changed via POST_INTERVAL_HOURS in .env
const job = new SimpleIntervalJob(
  { hours: POST_INTERVAL_HOURS, runImmediately: true },
  task,
  { preventOverrun: true }
);

// start up the job
scheduler.addSimpleIntervalJob(job);

const server = http.createServer((req, res) => {
  if (req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("AI Social Media Auto-Poster is running");
  } else if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        dryRun: DRY_RUN,
        platforms: platforms.map((p) => p.name),
        intervalHours: POST_INTERVAL_HOURS,
        ...status,
      })
    );
  } else {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not Found");
  }
});

server.listen(PORT, () =>
  console.log(`Server listening on ${PORT} (posting every ${POST_INTERVAL_HOURS} hour(s))`)
);

// stop scheduler gracefully
const shutdown = () => {
  scheduler.stop();
  server.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
