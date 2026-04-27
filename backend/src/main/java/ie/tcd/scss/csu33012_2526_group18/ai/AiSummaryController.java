package ie.tcd.scss.csu33012_2526_group18.ai;

import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiSummaryRequest;
import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiSummaryResponse;
import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedSummary;
import jakarta.validation.Valid;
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
public class AiSummaryController {

  private final AiSummaryService summaryService;

  public AiSummaryController(AiSummaryService summaryService) {
    this.summaryService = summaryService;
  }

  @PostMapping("/summary")
  public ResponseEntity<AiSummaryResponse> summarize(@Valid @RequestBody AiSummaryRequest request) {
    if (!summaryService.isEnabled()) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "AI summarization is disabled. Set OPENAI_API_KEY to enable this endpoint."
      );
    }

    try {
      GeneratedSummary summary = summaryService.generateSummary(
          request.noteTitle(),
          request.noteContent(),
          request.resolvedMaxSentences()
      );
      return ResponseEntity.ok(new AiSummaryResponse(summary.summary(), summary.keyPoints()));
    } catch (AiSummaryService.AiSummaryDisabledException exception) {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, exception.getMessage(), exception);
    } catch (AiSummaryService.AiSummaryGenerationException exception) {
      throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, exception.getMessage(), exception);
    }
  }
}
