package ie.tcd.scss.csu33012_2526_group18.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class AiSummaryServiceTest {

  private final ObjectMapper mapper = new ObjectMapper();

  @Test
  void generateSummaryThrowsWhenServiceDisabled() {
    AiSummaryService service = new AiSummaryService("", mapper);

    assertFalse(service.isEnabled());
    assertThrows(AiSummaryService.AiSummaryDisabledException.class, () ->
        service.generateSummary("Title", "Content", 4)
    );
  }

  @Test
  void generateSummaryRejectsBlankNotesBeforeNetworkCall() {
    AiSummaryService service = new AiSummaryService("test-key", mapper);

    AiSummaryService.AiSummaryGenerationException exception = assertThrows(
        AiSummaryService.AiSummaryGenerationException.class,
        () -> service.generateSummary("Some title", "   \n   ", 3)
    );

    assertEquals("Cannot summarize an empty note.", exception.getMessage());
  }

  @Test
  void extractJsonObjectReturnsObjectEvenWithLeadingText() {
    String raw = "Preamble {\"summary\":\"done\",\"key_points\":[\"one\"]} tail";
    String extracted = ReflectionTestUtils.invokeMethod(
        AiSummaryService.class, "extractJsonObject", raw
    );

    assertEquals("{\"summary\":\"done\",\"key_points\":[\"one\"]}", extracted);
  }

  @Test
  void extractJsonObjectThrowsWhenMissingBraces() {
    assertThrows(
        AiSummaryService.AiSummaryGenerationException.class,
        () -> ReflectionTestUtils.invokeMethod(AiSummaryService.class, "extractJsonObject", "no json here")
    );
  }
}
