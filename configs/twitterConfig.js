// access environmental variables
import dotenv from "dotenv";
dotenv.config();
import { TwitterApi } from "twitter-api-v2";
import chalk from "chalk";

// env values
const APP_KEY = process.env.TWITTER_CONSUMER_API_KEY;
const APP_SECRET = process.env.TWITTER_CONSUMER_API_SECRET;
const ACCESS_TOKEN = process.env.TWITTER_ACCESS_TOKEN;
const ACCESS_TOKEN_SECRET = process.env.TWITTER_ACCESS_TOKEN_SECRET;

const hasCredentials = APP_KEY && APP_SECRET && ACCESS_TOKEN && ACCESS_TOKEN_SECRET;

// OAuth 1.0a (User context)
const userClient = hasCredentials
  ? new TwitterApi({
      appKey: APP_KEY,
      appSecret: APP_SECRET,
      accessToken: ACCESS_TOKEN,
      accessSecret: ACCESS_TOKEN_SECRET,
    })
  : null;

const isTwitterConfigured = () => Boolean(userClient);

const handlePostContentToTwitter = async (contentToPost) => {
  if (!userClient) {
    throw new Error("Twitter/X credentials are missing in .env");
  }

  try {
    const result = await userClient.v2.tweet(contentToPost);
    console.log(`${chalk.bgBlack.bold("Posted successfully to X:")}`, result.data);
    return result.data;
  } catch (err) {
    console.log(
      `${chalk.bgRed.bold("Error occurred while posting to X:")}`,
      err.data || err.message
    );
    throw err;
  }
};

export { handlePostContentToTwitter, isTwitterConfigured };
