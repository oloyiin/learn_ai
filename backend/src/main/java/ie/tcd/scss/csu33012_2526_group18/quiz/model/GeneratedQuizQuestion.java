package ie.tcd.scss.csu33012_2526_group18.quiz.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

/**
 * Model representing a generated quiz question.
 *
 * @param question           The text of the question.
 * @param options            The list of answer options.
 * @param correctOptionIndex The index of the correct answer option.
 */
/**
 * Internal representation of a quiz question produced by the LLM before it is trimmed down for DTOs.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GeneratedQuizQuestion(
        String question,
        List<String> options,
        int correctOptionIndex
) { }
