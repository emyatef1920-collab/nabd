"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createLessonDocuments } = require("./sync-lessons");
const {
  buildTutorInstruction,
  lessonDocumentId,
  validateAudio,
  validateConsent,
  validateLessonKey
} = require("../study-tutor");
const { HttpsError } = require("firebase-functions/v2/https");

test("content access keeps 25 percent free and unlocks the rest for active premium subscriptions", async () => {
  const { isContentAccessAllowed } = await import("../../admin/admin-service.js");
  const settings = { freeRatio: 0.25, overrides: {} };
  assert.equal(isContentAccessAllowed(settings, "stories", "one", 0, 4), true);
  assert.equal(isContentAccessAllowed(settings, "stories", "two", 1, 4), false);
  assert.equal(isContentAccessAllowed(settings, "stories", "two", 1, 8), true);
  assert.equal(isContentAccessAllowed(settings, "stories", "three", 2, 4), false);
  assert.equal(isContentAccessAllowed(settings, "stories", "three", 2, 4, { plan: "premium", status: "active" }), true);
  assert.equal(isContentAccessAllowed({ overrides: { "stories:three": "locked" } }, "stories", "three", 0, 4, { plan: "premium", status: "active" }), false);
  assert.equal(isContentAccessAllowed({ overrides: { "stories:three": "free" } }, "stories", "three", 2, 4), true);
});

test("access overrides cover religious, foundation, daily-life, and Ramadan content", async () => {
  const { isContentAccessAllowed } = await import("../../admin/admin-service.js");
  const sections = [
    "quran-surahs",
    "adhkar",
    "prophets",
    "ramadan",
    "daily-life",
    "foundation-letters-en",
    "foundation-numbers-en"
  ];
  for (const section of sections) {
    assert.equal(isContentAccessAllowed({ overrides: {} }, section, "item", 0, 4), true);
    assert.equal(isContentAccessAllowed({ overrides: {} }, section, "item", 1, 4), false);
    assert.equal(isContentAccessAllowed({ overrides: { [`${section}:item`]: "free" } }, section, "item", 3, 4), true);
    assert.equal(isContentAccessAllowed({ overrides: { [`${section}:item`]: "locked" } }, section, "item", 0, 4, { plan: "premium", status: "active" }), false);
    assert.equal(isContentAccessAllowed({ overrides: { [`${section}:item`]: "locked" } }, section, "item", 0, 4, null, true), true);
  }
});

test("lesson sync creates unique published lesson documents for both audiences", () => {
  const documents = createLessonDocuments([
    {
      audience: "children",
      languageId: "ar",
      language: "العربية",
      levels: [{
        id: "beginner",
        label: "المبتدئ",
        lessons: [{ id: "greetings", title: "التحية", content: "مرحبًا." }]
      }]
    }
  ]);
  assert.deepEqual(documents[0], {
    id: "children-ar-beginner-greetings",
    audience: "children",
    languageId: "ar",
    language: "العربية",
    levelId: "beginner",
    levelLabel: "المبتدئ",
    lessonId: "greetings",
    title: "التحية",
    content: "مرحبًا.",
    is_published: true
  });
});

test("tutor request validation rejects invalid audience, session, missing consent, and malformed audio", () => {
  assert.equal(lessonDocumentId({
    audience: "children", languageId: "ar", levelId: "beginner", lessonId: "greetings"
  }), "children-ar-beginner-greetings");
  assert.throws(() => validateLessonKey({
    audience: "guests", languageId: "ar", levelId: "beginner", lessonId: "greetings", sessionId: "abcdefghij"
  }), HttpsError);
  assert.throws(() => validateConsent({ consent: false }), HttpsError);
  assert.throws(() => validateAudio({ audio: { data: "not-base64!", mimeType: "audio/webm" } }), HttpsError);
  assert.throws(() => validateAudio({ audio: { data: "YWJj", mimeType: "text/plain" } }), HttpsError);
});

test("tutor instruction includes the selected lesson and an age-appropriate style", () => {
  const instruction = buildTutorInstruction({ title: "الألوان", content: "السماء زرقاء." }, "children", "ar");
  assert.match(instruction, /الألوان/);
  assert.match(instruction, /السماء زرقاء/);
  assert.match(instruction, /طفلًا/);
});
