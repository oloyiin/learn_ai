package ie.tcd.scss.csu33012_2526_group18.ai.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record AiFlashcardRequest(
    @NotBlank(message = "Note title is required.")
    String noteTitle,

    @NotBlank(message = "Note content is required.")
    String noteContent,

    @Min(value = 1, message = "Generate at least one flashcard.")
    @Max(value = 15, message = "You can generate up to 15 flashcards at a time.")
    Integer maxFlashcards
) {

  private static final int DEFAULT_MAX_FLASHCARDS = 8;

  public int resolvedMaxFlashcards() {
    if (maxFlashcards == null) {
      return DEFAULT_MAX_FLASHCARDS;
    }
    if (maxFlashcards < 1) {
      return 1;
    }
    return Math.min(15, maxFlashcards);
  }
}
