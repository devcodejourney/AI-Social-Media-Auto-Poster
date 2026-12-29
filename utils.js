const getCurrentTimeStamps = () => {
  return Math.floor(Date.now() / 1000);
};

const generateNonce = () => {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let nonce = "";
  for (let i = 0; i < 10; i++) {
    nonce += chars[Math.floor(Math.random() * chars.length)];
  }
  return nonce;
};

function removeSpecialCharacters(str) {
  return str.replace(/[^\w\s,.?:\-"'#!]/gi, "");
}

// cut text to max length without breaking the last word
function truncateText(str, maxLength) {
  if (str.length <= maxLength) return str;
  const cut = str.slice(0, maxLength - 3);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : cut) + "...";
}

// topics can be set from .env as comma separated values: POST_TOPICS=AI,Web Development,JavaScript
const defaultTopics = [
  "Artificial Intelligence",
  "Web Development",
  "JavaScript tips",
  "Programming productivity",
  "Open source software",
  "Career growth in tech",
  "Cybersecurity basics",
  "Cloud computing",
];

const envTopics = (process.env.POST_TOPICS || "")
  .split(",")
  .map((t) => t.trim())
  .filter(Boolean);

// fallback to defaults if POST_TOPICS is missing or empty
const postTopics = envTopics.length > 0 ? envTopics : defaultTopics;

function getRandomNumber(num) {
  return Math.floor(Math.random() * num);
}

// pick a random topic, avoiding the previous one when possible
let lastTopic = null;
function pickTopic(topics = postTopics) {
  if (topics.length === 0) throw new Error("No topics available");
  const choices = topics.length > 1 ? topics.filter((t) => t !== lastTopic) : topics;
  lastTopic = choices[getRandomNumber(choices.length)];
  return lastTopic;
}

// parse a positive number from env, fallback if missing/invalid/<= 0
function parsePositiveNumber(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

export {
  getCurrentTimeStamps,
  generateNonce,
  postTopics,
  getRandomNumber,
  pickTopic,
  parsePositiveNumber,
  removeSpecialCharacters,
  truncateText,
};
