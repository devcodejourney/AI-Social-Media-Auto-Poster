import { test } from "node:test";
import assert from "node:assert/strict";

import {
  truncateText,
  removeSpecialCharacters,
  getRandomNumber,
  pickTopic,
  parsePositiveNumber,
  generateNonce,
} from "../utils.js";

test("truncateText keeps short text unchanged", () => {
  assert.equal(truncateText("hello world", 280), "hello world");
});

test("truncateText cuts long text at a word boundary within limit", () => {
  const result = truncateText("word ".repeat(100), 280);
  assert.ok(result.length <= 280);
  assert.ok(result.endsWith("..."));
  assert.ok(!result.includes("wo..."));
});

test("truncateText handles text without spaces", () => {
  const result = truncateText("a".repeat(300), 280);
  assert.equal(result.length, 280);
});

test("removeSpecialCharacters removes emojis but keeps hashtags and punctuation", () => {
  assert.equal(
    removeSpecialCharacters("Hello 🌈 world! Is it ok? #AI-tips: \"yes\""),
    "Hello  world! Is it ok? #AI-tips: \"yes\""
  );
});

test("getRandomNumber stays in range", () => {
  for (let i = 0; i < 100; i++) {
    const n = getRandomNumber(5);
    assert.ok(Number.isInteger(n) && n >= 0 && n < 5);
  }
});

test("pickTopic never repeats the same topic twice in a row", () => {
  const topics = ["A", "B", "C"];
  let prev = pickTopic(topics);
  for (let i = 0; i < 50; i++) {
    const next = pickTopic(topics);
    assert.notEqual(next, prev);
    assert.ok(topics.includes(next));
    prev = next;
  }
});

test("pickTopic works with a single topic", () => {
  assert.equal(pickTopic(["Only"]), "Only");
  assert.equal(pickTopic(["Only"]), "Only");
});

test("pickTopic throws on empty list", () => {
  assert.throws(() => pickTopic([]));
});

test("parsePositiveNumber validates input", () => {
  assert.equal(parsePositiveNumber("2", 5), 2);
  assert.equal(parsePositiveNumber("0.5", 5), 0.5);
  assert.equal(parsePositiveNumber(undefined, 5), 5);
  assert.equal(parsePositiveNumber("abc", 5), 5);
  assert.equal(parsePositiveNumber("0", 5), 5);
  assert.equal(parsePositiveNumber("-3", 5), 5);
});

test("generateNonce returns 10 alphanumeric characters", () => {
  assert.match(generateNonce(), /^[A-Za-z0-9]{10}$/);
});
