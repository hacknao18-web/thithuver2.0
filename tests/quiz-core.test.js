const test = require("node:test");
const assert = require("node:assert/strict");
const { parseAiken, shuffleArray, calculateScore } = require("../quiz-core.js");
require("../exam.js");
require("../quiz-session.js");
require("../scoring.js");
require("../sharing.js");
require("../results.js");

test("đọc Aiken với dấu chấm, dấu ngoặc và nhiều dòng câu hỏi", () => {
  const input = [
    "Câu hỏi thứ nhất?",
    "A. Phương án A",
    "B. Phương án B",
    "C. Phương án C",
    "D. Phương án D",
    "ANSWER: B",
    "",
    "Câu hỏi thứ hai có",
    "hai dòng nội dung.",
    "A) Một",
    "B) Hai",
    "C) Ba",
    "D) Bốn",
    "ANSWER: D"
  ].join("\n");
  let sequence = 0;
  const result = parseAiken(input, () => `id-${++sequence}`);

  assert.equal(result.errors.length, 0);
  assert.equal(result.questions.length, 2);
  assert.deepEqual(result.questions[0], {
    id: "id-1",
    text: "Câu hỏi thứ nhất?",
    options: { A: "Phương án A", B: "Phương án B", C: "Phương án C", D: "Phương án D" },
    correctAnswer: "B",
    sourceIndex: 1
  });
  assert.equal(result.questions[1].text, "Câu hỏi thứ hai có hai dòng nội dung.");
  assert.equal(result.questions[1].correctAnswer, "D");
});

test("báo lỗi câu Aiken thiếu lựa chọn hoặc đáp án", () => {
  const input = [
    "Câu hỏi lỗi?",
    "A. Một",
    "B. Hai",
    "C. Ba",
    "ANSWER: A"
  ].join("\n");
  const result = parseAiken(input, () => "id-1");

  assert.equal(result.questions.length, 0);
  assert.equal(result.errors.length, 1);
  assert.ok(result.errors[0].reasons.includes("Thiếu lựa chọn D."));
});

test("xáo đáp án không sửa mảng gốc và vẫn giữ đủ các phương án", () => {
  const original = ["A", "B", "C", "D"];
  const randomValues = [0, 0, 0];
  let index = 0;
  const shuffled = shuffleArray(original, () => randomValues[index++]);

  assert.deepEqual(original, ["A", "B", "C", "D"]);
  assert.deepEqual(shuffled, ["B", "C", "D", "A"]);
  assert.deepEqual([...shuffled].sort(), ["A", "B", "C", "D"]);
});

test("tính điểm đúng khi có đáp án đúng, sai và bỏ trống", () => {
  const questions = [
    { id: "q1", text: "Câu 1", options: { A: "a", B: "b", C: "c", D: "d" }, correctAnswer: "B" },
    { id: "q2", text: "Câu 2", options: { A: "a", B: "b", C: "c", D: "d" }, correctAnswer: "C" },
    { id: "q3", text: "Câu 3", options: { A: "a", B: "b", C: "c", D: "d" }, correctAnswer: "A" }
  ];
  const result = calculateScore(questions, { q1: "B", q2: "A" });

  assert.equal(result.total, 3);
  assert.equal(result.correct, 1);
  assert.equal(result.wrong, 2);
  assert.equal(result.score, 3.33);
  assert.equal(result.percent, 33.33);
  assert.equal(result.details[2].selectedAnswer, "");
  assert.equal(result.details[0].isCorrect, true);
  assert.equal(result.details[1].isCorrect, false);
});

test("tính điểm 0 cho đề trống", () => {
  assert.deepEqual(calculateScore([], {}), {
    details: [], total: 0, correct: 0, wrong: 0, score: 0, percent: 0
  });
});

test("các mô-đun nghiệp vụ xử lý phiên thi, chia sẻ và tổng quan", () => {
  const payload = { fileName: "Đề 1", settings: {}, questions: [{ text: "Câu 1" }] };
  const encoded = globalThis.QuizSharing.encode(payload);
  assert.deepEqual(globalThis.QuizSharing.decode(encoded), payload);
  assert.match(globalThis.QuizSharing.createExamId(payload), /^de-/);
  assert.equal(globalThis.QuizSession.getAttemptStatus({ "d1::hv a": { count: 1 } }, "d1", "HV A", 1).allowed, false);
  assert.deepEqual(globalThis.QuizResults.filter([{ studentName: "An", fileName: "Đề 1", submittedAt: "2026-01-01T08:00:00.000Z" }], { query: "an" }).length, 1);
  assert.equal(globalThis.QuizScoring.calculate([{ id: "q", text: "Q", options: {}, correctAnswer: "A" }], { q: "A" }).score, 10);
});
