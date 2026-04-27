package ie.tcd.scss.csu33012_2526_group18.quiz.dto;

import java.util.List;

/**
 * DTO for the response after generating a quiz.
 *
 * @param quizId    The unique identifier of the generated quiz.
 * @param questions The list of questions included in the generated quiz.
 */
public record QuizGenerateResponse(
        String quizId,
        List<QuizQuestionDTO> questions
) { }
