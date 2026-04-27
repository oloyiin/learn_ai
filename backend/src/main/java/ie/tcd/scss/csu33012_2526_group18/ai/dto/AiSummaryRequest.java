package ie.tcd.scss.csu33012_2526_group18.ai.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record AiSummaryRequest(
    @NotBlank(message = "Note title is required.")
    String noteTitle,

    @NotBlank(message = "Note content is required.")
    String noteContent,

    @Min(value = 1, message = "Summaries must contain at least one sentence.")
    @Max(value = 8, message = "Summaries can include up to 8 sentences.")
    Integer maxSentences
) {

  private static final int DEFAULT_MAX_SENTENCES = 4;

  public int resolvedMaxSentences() {
    if (maxSentences == null) {
      return DEFAULT_MAX_SENTENCES;
    }
    if (maxSentences < 1) {
      return 1;
    }
    return Math.min(8, maxSentences);
  }
}
