package ie.tcd.scss.csu33012_2526_group18.ai;

import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiFlashcardRequest;
import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiFlashcardResponse;
import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedFlashcard;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@Validated
@RestController
@RequestMapping("/api/ai")
@CrossOrigin(origins = "*", maxAge = 3600)
public class AiFlashcardController {

  private final AiFlashcardService flashcardService;

  public AiFlashcardController(AiFlashcardService flashcardService) {
    this.flashcardService = flashcardService;
  }

  @PostMapping("/flashcards")
  public ResponseEntity<AiFlashcardResponse> generateFlashcards(@Valid @RequestBody AiFlashcardRequest request) {
    if (!flashcardService.isEnabled()) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "AI flashcard generation is disabled. Set OPENAI_API_KEY to enable this endpoint."
      );
    }

    try {
      List<GeneratedFlashcard> flashcards = flashcardService.generateFlashcards(
          request.noteTitle(),
          request.noteContent(),
          request.resolvedMaxFlashcards()
      );

      String folderName = flashcardService.buildSuggestedFolderName(request.noteTitle());
      return ResponseEntity.ok(new AiFlashcardResponse(folderName, flashcards));
    } catch (AiFlashcardService.AiFlashcardDisabledException exception) {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, exception.getMessage(), exception);
    } catch (AiFlashcardService.AiFlashcardGenerationException exception) {
      throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, exception.getMessage(), exception);
    }
  }
}
