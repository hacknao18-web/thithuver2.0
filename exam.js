(function attachExamModule(root) {
  root.QuizExam = {
    create(fileName, content, id, idFactory) {
      const parsed = root.QuizCore.parseAiken(content, idFactory);
      return {
        id,
        fileName,
        questions: parsed.questions,
        errors: parsed.errors,
        importedAt: new Date().toISOString()
      };
    },
    validate(question) {
      return root.QuizCore.validateQuestion(question);
    }
  };
}(globalThis));
