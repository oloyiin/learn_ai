package ie.tcd.scss.csu33012_2526_group18.quiz.dto;
/**
 * DTO for submitting an answer to a quiz question.
 *
 * @param quizId        The unique identifier of the quiz.
 * @param questionIndex The index of the question being answered.
 * @param answerIndex   The index of the selected answer (nullable if no answer is selected).
 */

public record QuizAnswerRequest(
        String quizId,
        int questionIndex,
        Integer answerIndex
) { }
