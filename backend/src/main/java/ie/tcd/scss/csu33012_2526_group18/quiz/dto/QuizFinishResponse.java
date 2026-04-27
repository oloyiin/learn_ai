package ie.tcd.scss.csu33012_2526_group18.quiz.dto;
/**
 * DTO for the response after finishing a quiz.
 *
 * @param score      The total score achieved in the quiz.
 * @param total      The total number of questions in the quiz.
 * @param percentage The percentage score achieved in the quiz.
 */
public record QuizFinishResponse(
        int score,
        int total,
        double percentage
) { }
