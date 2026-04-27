package ie.tcd.scss.csu33012_2526_group18.quiz.dto;

/**
 * DTO for generating a quiz based on a note.
 *
 * @param noteTitle      The title of the note.
 * @param noteContent    The content of the note.
 * @param questionCount  The number of questions to generate (nullable, defaults to 10).
 * @param withCorrection Whether to include corrections (nullable, defaults to true).
 */
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;


public record QuizGenerateRequest(

        
        @NotBlank(message = "Note title is required.")
        String noteTitle,

        @NotBlank(message = "Note content is required.")
        String noteContent,

        @Min(value = 1, message = "At least 1 question required.")
        @Max(value = 20, message = "You can generate at most 20 questions.")
        Integer questionCount,

        Boolean withCorrection
) 
{

    private static final int DEFAULT_QUESTION_COUNT = 10;

    public int resolvedQuestionCount() {
        if (questionCount == null) return DEFAULT_QUESTION_COUNT;
        return Math.min(20, Math.max(1, questionCount));
    }

    public boolean resolvedCorrection() {
        if (withCorrection == null) return true;
        return withCorrection;
    }
}
