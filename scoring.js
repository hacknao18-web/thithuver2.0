(function attachScoringModule(root) {
  root.QuizScoring = {
    calculate(questions, answers) {
      return root.QuizCore.calculateScore(questions, answers);
    }
  };
}(globalThis));
