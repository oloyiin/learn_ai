package ie.tcd.scss.csu33012_2526_group18.quiz.dto;

import java.util.List;
/**
 * DTO for a quiz question.
 *
 * @param question             The text of the question.
 * @param options              The list of answer options.
 * @param correctOptionIndex   The index of the correct answer option (nullable if not applicable).
 */
public record QuizQuestionDTO(
        String question,
        List<String> options,
        Integer correctOptionIndex
) { }
