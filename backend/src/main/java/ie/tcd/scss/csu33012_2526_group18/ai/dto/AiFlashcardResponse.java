package ie.tcd.scss.csu33012_2526_group18.ai.dto;

import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedFlashcard;
import java.util.List;

public record AiFlashcardResponse(
    String suggestedFolderName,
    List<GeneratedFlashcard> flashcards
) { }
