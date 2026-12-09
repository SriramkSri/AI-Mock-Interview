// Wraps a provider's low-level `complete()` into the common adapter interface:
//   generateQuestions(config) and evaluateAnswer(question, answer, config)
// Prompts, parsing and normalization are shared, so every provider behaves the same.
const { SYSTEM_PROMPT, buildQuestionsPrompt, buildEvaluationPrompt } = require('../prompts');
const { extractJson, validateQuestions, validateEvaluation } = require('../llmValidation');

function createAdapter({ name, model, complete }) {
  return {
    name,
    model,

    async generateQuestions(config) {
      const text = await complete({
        system: SYSTEM_PROMPT,
        user: buildQuestionsPrompt(config),
        temperature: 0.7,
      });
      return validateQuestions(name, extractJson(name, text), config.numQuestions + (config.spare || 0), config.previous, config.avoid);
    },

    async evaluateAnswer(question, answer, config) {
      const text = await complete({
        system: SYSTEM_PROMPT,
        user: buildEvaluationPrompt(question, answer, config),
        temperature: 0, // deterministic grading
      });
      return validateEvaluation(name, extractJson(name, text));
    },
  };
}

module.exports = { createAdapter };
