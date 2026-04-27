package ie.tcd.scss.csu33012_2526_group18.ai;

import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiSummaryRequest;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class AiSummaryRequestTest {

  @Test
  void resolvedMaxSentencesDefaultsToFour() {
    AiSummaryRequest request = new AiSummaryRequest("Title", "Body", null);
    assertEquals(4, request.resolvedMaxSentences());
  }

  @Test
  void resolvedMaxSentencesIsClampedToUpperBound() {
    AiSummaryRequest request = new AiSummaryRequest("Title", "Body", 12);
    assertEquals(8, request.resolvedMaxSentences());
  }

  @Test
  void resolvedMaxSentencesCannotGoBelowOne() {
    AiSummaryRequest request = new AiSummaryRequest("Title", "Body", 0);
    assertEquals(1, request.resolvedMaxSentences());
  }

  @Test
  void resolvedMaxSentencesReturnsValidInput() {
    AiSummaryRequest request = new AiSummaryRequest("Title", "Body", 5);
    assertEquals(5, request.resolvedMaxSentences());
  }
}
