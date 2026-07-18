(function attachSessionModule(root) {
  function parseLocalDateTime(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  root.QuizSession = {
    normalizeMaxAttempts(value) {
      const parsed = Number(value);
      return !Number.isFinite(parsed) || parsed < 1 ? 1 : Math.min(20, Math.floor(parsed));
    },
    normalizeQuestionLimit(value) {
      const parsed = Number(value);
      return !Number.isFinite(parsed) || parsed < 1 ? "" : Math.floor(parsed);
    },
    getAvailabilityStatus(settings, now = new Date()) {
      const availableFrom = parseLocalDateTime(settings.availableFrom);
      const availableUntil = parseLocalDateTime(settings.availableUntil);
      if (availableFrom && availableUntil && availableFrom >= availableUntil) {
        return { allowed: false, message: "Bài thi đang cấu hình sai thời gian: thời gian kết thúc phải sau thời gian bắt đầu." };
      }
      if (availableFrom && now < availableFrom) return { allowed: false, message: "Bài thi chưa mở." };
      if (availableUntil && now > availableUntil) return { allowed: false, message: "Bài thi đã kết thúc." };
      return { allowed: true, message: "" };
    },
    getAttemptKey(examId, learnerId) {
      return `${examId}::${String(learnerId || "").trim().toLowerCase().replace(/\s+/g, " ")}`;
    },
    getAttemptStatus(store, examId, learnerId, maxAttempts) {
      const safeMaxAttempts = this.normalizeMaxAttempts(maxAttempts);
      const used = Number(store[this.getAttemptKey(examId, learnerId)]?.count) || 0;
      return used >= safeMaxAttempts
        ? { allowed: false, message: `Bạn đã dùng hết ${safeMaxAttempts} lần làm bài cho đề này.` }
        : { allowed: true, used, remaining: safeMaxAttempts - used };
    }
  };
}(globalThis));
