package ie.tcd.scss.csu33012_2526_group18.quiz.dto;

/**
 * DTO for the response after submitting an answer to a quiz question.
 *
 * @param correct            Indicates if the submitted answer is correct.
 * @param correctOptionIndex The index of the correct answer option (nullable if not applicable).
 */
public record QuizAnswerResponse(
        boolean correct,
        Integer correctOptionIndex
) { }
