(function attachResultsModule(root) {
  root.QuizResults = {
    filter(history, filters) {
      const query = String(filters.query || "").trim().toLocaleLowerCase("vi");
      const fromDate = filters.fromDate ? new Date(`${filters.fromDate}T00:00:00`) : null;
      const toDate = filters.toDate ? new Date(`${filters.toDate}T23:59:59.999`) : null;
      return history.filter((item) => {
        const submittedAt = new Date(item.submittedAt);
        const searchable = `${item.studentName || ""} ${item.studentEmail || ""}`.toLocaleLowerCase("vi");
        return (!query || searchable.includes(query))
          && (!filters.exam || item.fileName === filters.exam)
          && (!filters.studentClass || item.studentClass === filters.studentClass)
          && (!fromDate || submittedAt >= fromDate)
          && (!toDate || submittedAt <= toDate);
      });
    },
    metrics(history, normalizeLearner) {
      const numericScores = history.map((item) => Number(item.score)).filter(Number.isFinite);
      const averageScore = numericScores.length ? (numericScores.reduce((total, score) => total + score, 0) / numericScores.length).toFixed(2) : "—";
      const passRate = numericScores.length ? `${Math.round((numericScores.filter((score) => score >= 5).length / numericScores.length) * 100)}%` : "—";
      return {
        submissionCount: history.length,
        studentCount: new Set(history.map((item) => normalizeLearner(item))).size,
        averageScore,
        passRate
      };
    }
  };
}(globalThis));
