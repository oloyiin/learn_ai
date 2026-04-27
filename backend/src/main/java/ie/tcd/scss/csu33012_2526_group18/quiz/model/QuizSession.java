package ie.tcd.scss.csu33012_2526_group18.quiz.model;

import java.util.List;
/**
 * Model representing a quiz session.
 *
 * @param quizId         The unique identifier of the quiz session.
 * @param questions      The list of generated quiz questions.
 * @param withCorrection Indicates if corrections are included in the session.
 */
public class QuizSession {
    public String quizId;
    public List<GeneratedQuizQuestion> questions;
    public boolean withCorrection;
}
