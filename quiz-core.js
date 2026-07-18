(function attachQuizCore(root, factory) {
  const api = factory();

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  root.QuizCore = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function createQuizCore() {
  const OPTION_LABELS = ["A", "B", "C", "D"];

  function parseAiken(content, idFactory = defaultIdFactory) {
    const normalized = String(content || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const lines = normalized.split("\n");
    const blocks = [];
    let currentBlock = [];

    lines.forEach((rawLine) => {
      const line = rawLine.trim();

      if (!line) {
        if (currentBlock.length > 0) {
          blocks.push(currentBlock);
          currentBlock = [];
        }
        return;
      }

      currentBlock.push(line);

      if (/^ANSWER\s*:\s*[A-D]\s*$/i.test(line)) {
        blocks.push(currentBlock);
        currentBlock = [];
      }
    });

    if (currentBlock.length > 0) {
      blocks.push(currentBlock);
    }

    const questions = [];
    const errors = [];

    blocks.forEach((block, index) => {
      const question = parseQuestionBlock(block);
      const validation = validateQuestion(question);

      if (validation.valid) {
        questions.push({
          id: idFactory(),
          text: question.text,
          options: question.options,
          correctAnswer: question.correctAnswer,
          sourceIndex: index + 1
        });
      } else {
        errors.push({
          index: index + 1,
          raw: block.join("\n"),
          reasons: validation.errors
        });
      }
    });

    return { questions, errors };
  }

  function parseQuestionBlock(block) {
    const questionLines = [];
    const options = {};
    let correctAnswer = "";

    block.forEach((line) => {
      const optionMatch = line.match(/^([A-D])[\.\)]\s+(.+)$/i);
      const answerMatch = line.match(/^ANSWER\s*:\s*([A-D])\s*$/i);

      if (optionMatch) {
        options[optionMatch[1].toUpperCase()] = optionMatch[2].trim();
      } else if (answerMatch) {
        correctAnswer = answerMatch[1].toUpperCase();
      } else {
        questionLines.push(line);
      }
    });

    return {
      text: questionLines.join(" ").trim(),
      options,
      correctAnswer
    };
  }

  function validateQuestion(question) {
    const errors = [];

    if (!question || !question.text) {
      errors.push("Thiếu nội dung câu hỏi.");
    }

    OPTION_LABELS.forEach((label) => {
      if (!question || !question.options || !question.options[label]) {
        errors.push(`Thiếu lựa chọn ${label}.`);
      }
    });

    if (!question || !question.correctAnswer) {
      errors.push("Thiếu dòng ANSWER: A/B/C/D.");
    } else if (!OPTION_LABELS.includes(question.correctAnswer)) {
      errors.push("Đáp án đúng phải là A, B, C hoặc D.");
    }

    return { valid: errors.length === 0, errors };
  }

  function shuffleArray(array, random = Math.random) {
    const cloned = [...array];

    for (let index = cloned.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(random() * (index + 1));
      [cloned[index], cloned[randomIndex]] = [cloned[randomIndex], cloned[index]];
    }

    return cloned;
  }

  function calculateScore(questions, answers) {
    const details = questions.map((question) => {
      const selectedAnswer = answers[question.id] || "";
      const isCorrect = selectedAnswer === question.correctAnswer;

      return {
        questionText: question.text,
        options: question.options,
        selectedAnswer,
        correctAnswer: question.correctAnswer,
        isCorrect
      };
    });

    const total = details.length;
    const correct = details.filter((item) => item.isCorrect).length;
    const wrong = total - correct;

    return {
      details,
      total,
      correct,
      wrong,
      score: total > 0 ? Number(((correct / total) * 10).toFixed(2)) : 0,
      percent: total > 0 ? Number(((correct / total) * 100).toFixed(2)) : 0
    };
  }

  function defaultIdFactory() {
    return `q-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  return {
    OPTION_LABELS,
    parseAiken,
    parseQuestionBlock,
    validateQuestion,
    shuffleArray,
    calculateScore
  };
}));
