// access environmental variables
import dotenv from "dotenv";
dotenv.config();

import http from "http";

// imports
import { ToadScheduler, SimpleIntervalJob, AsyncTask } from "toad-scheduler";
import chalk from "chalk";

import { GoogleGenerativeAI } from "@google/generative-ai";
import { handlePostContentToTwitter } from "./configs/twitterConfig.js";
import { handlePostContentToFacebook } from "./configs/facebookConfig.js";
import {
  getRandomNumber,
  postTopics,
  removeSpecialCharacters,
  truncateText,
} from "./utils.js";

const PORT = process.env.PORT || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const POST_INTERVAL_HOURS = Number(process.env.POST_INTERVAL_HOURS) || 5;
const TWITTER_MAX_LENGTH = 280;

if (!process.env.GOOGLE_API_KEY) {
  console.error(chalk.bgRed.bold("GOOGLE_API_KEY is missing in .env"));
  process.exit(1);
}

// create an instance of google AI with your Google Api Key
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });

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

const generateContent = async (prompt) => {
  const result = await model.generateContent(prompt);
  return removeSpecialCharacters(result.response.text()).trim();
};

// create an instance of Toad scheduler
const scheduler = new ToadScheduler();

// create an async task
const task = new AsyncTask(
  "auto post task",
  async () => {
    const topic = postTopics[getRandomNumber(postTopics.length)];
    console.log(chalk.cyan(`Generating posts about: ${topic}`));

    const [twitterContent, facebookContent] = await Promise.all([
      generateContent(buildTwitterPrompt(topic)),
      generateContent(buildFacebookPrompt(topic)),
    ]);

    // post the content to your social accounts
    const results = await Promise.allSettled([
      handlePostContentToTwitter(truncateText(twitterContent, TWITTER_MAX_LENGTH)),
      handlePostContentToFacebook(facebookContent),
    ]);

    ["X (Twitter)", "Facebook"].forEach((platform, i) => {
      const status = results[i].status === "fulfilled" ? chalk.green("success") : chalk.red("failed");
      console.log(`${platform}: ${status}`);
    });
  },
  (error) => {
    console.error(chalk.bgRed.bold("Error occurred in auto post task:"), error?.message || error);
  }
);

// posting interval can be changed via POST_INTERVAL_HOURS in .env
const job = new SimpleIntervalJob(
  { hours: POST_INTERVAL_HOURS, runImmediately: true },
  task
);

// start up the job
scheduler.addSimpleIntervalJob(job);

const server = http.createServer((req, res) => {
  if (req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("AI Social Media Auto-Poster is running");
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
