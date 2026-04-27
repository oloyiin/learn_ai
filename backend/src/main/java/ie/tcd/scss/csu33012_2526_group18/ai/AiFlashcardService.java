package ie.tcd.scss.csu33012_2526_group18.ai;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedFlashcard;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
public class AiFlashcardService {

  private static final String MODEL_NAME = "gpt-4o-mini";
  private static final String OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
  private static final String SYSTEM_PROMPT =
      """
      You are an expert study assistant. Generate up to %d high-quality flashcards based on the user's note.
      Each flashcard must contain a concise "question" and a clear "answer".
      Respond ONLY with JSON formatted as: {"flashcards":[{"question":"...","answer":"..."}]}.
      Do not include Markdown, comments, or code fences.
      """;

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final boolean enabled;

  public AiFlashcardService(@Value("${OPENAI_API_KEY:}") String openAiApiKey, ObjectMapper objectMapper) {
    String sanitizedKey = OpenAiApiKeySanitizer.sanitize(openAiApiKey);
    if (StringUtils.hasText(sanitizedKey)) {
      this.restClient = RestClient.builder()
          .baseUrl(OPENAI_CHAT_URL)
          .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + sanitizedKey)
          .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
          .build();
      this.enabled = true;
    } else {
      this.restClient = null;
      this.enabled = false;
    }
    this.objectMapper = objectMapper;
  }

  public boolean isEnabled() {
    return enabled;
  }

  public String buildSuggestedFolderName(String noteTitle) {
    String trimmedTitle = noteTitle == null ? "" : noteTitle.trim();
    if (trimmedTitle.isEmpty()) {
      return "AI Flashcards";
    }
    return trimmedTitle + " - AI Flashcards";
  }

  public List<GeneratedFlashcard> generateFlashcards(String noteTitle, String noteContent, int maxFlashcards) {
    if (!enabled || restClient == null) {
      throw new AiFlashcardDisabledException("OpenAI is not configured. Set OPENAI_API_KEY to enable AI flashcards.");
    }
    String cleanedContent = noteContent == null ? "" : noteContent.trim();
    if (!StringUtils.hasText(cleanedContent)) {
      throw new AiFlashcardGenerationException("Cannot generate flashcards from an empty note.");
    }

    String systemPrompt = SYSTEM_PROMPT.formatted(maxFlashcards);
    String userPrompt =
        """
        Note title: %s

        Note content:
        %s
        """.formatted(noteTitle, cleanedContent);

    Map<String, Object> payload = new HashMap<>();
    payload.put("model", MODEL_NAME);
    payload.put("temperature", 0.2);
    payload.put(
        "messages",
        List.of(
            Map.of("role", "system", "content", systemPrompt),
            Map.of("role", "user", "content", userPrompt)
        )
    );

    String responseBody;
    try {
      responseBody = restClient
          .post()
          .body(payload)
          .retrieve()
          .body(String.class);
    } catch (RestClientException exception) {
      throw new AiFlashcardGenerationException("The language model request failed.", exception);
    }

    if (!StringUtils.hasText(responseBody)) {
      throw new AiFlashcardGenerationException("The language model returned an empty response.");
    }

    String assistantMessage = extractAssistantMessage(responseBody);
    try {
      String jsonPayload = extractJsonObject(assistantMessage);
      FlashcardPayload payloadResponse = objectMapper.readValue(jsonPayload, FlashcardPayload.class);
      List<GeneratedFlashcard> cards =
          payloadResponse.flashcards() == null ? Collections.emptyList() : payloadResponse.flashcards();

      List<GeneratedFlashcard> cleaned = cards.stream()
          .filter(Objects::nonNull)
          .map(card -> new GeneratedFlashcard(
              safeTrim(card.question()),
              safeTrim(card.answer())
          ))
          .filter(card -> StringUtils.hasText(card.question()) && StringUtils.hasText(card.answer()))
          .limit(Math.max(1, maxFlashcards))
          .collect(Collectors.toList());

      if (cleaned.isEmpty()) {
        throw new AiFlashcardGenerationException("The language model did not return any usable flashcards.");
      }

      return cleaned;
    } catch (AiFlashcardGenerationException exception) {
      throw exception;
    } catch (Exception exception) {
      throw new AiFlashcardGenerationException("Could not parse the language model response.", exception);
    }
  }

  private String extractAssistantMessage(String response) {
    try {
      JsonNode root = objectMapper.readTree(response);
      JsonNode choices = root.path("choices");
      if (!choices.isArray() || choices.isEmpty()) {
        throw new AiFlashcardGenerationException("The language model did not return any choices.");
      }
      JsonNode messageNode = choices.get(0).path("message").path("content");
      if (!messageNode.isMissingNode() && messageNode.isTextual()) {
        return messageNode.asText();
      }
      throw new AiFlashcardGenerationException("The language model response was missing content.");
    } catch (AiFlashcardGenerationException exception) {
      throw exception;
    } catch (Exception exception) {
      throw new AiFlashcardGenerationException("Could not interpret the language model response.", exception);
    }
  }

  private static String safeTrim(String value) {
    return value == null ? "" : value.trim();
  }

  private static String extractJsonObject(String raw) {
    int firstBrace = raw.indexOf('{');
    int lastBrace = raw.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return raw.substring(firstBrace, lastBrace + 1);
    }
    throw new AiFlashcardGenerationException("Expected JSON object in language model response.");
  }

  @JsonIgnoreProperties(ignoreUnknown = true)
  private record FlashcardPayload(List<GeneratedFlashcard> flashcards) { }

  public static class AiFlashcardGenerationException extends RuntimeException {
    public AiFlashcardGenerationException(String message) {
      super(message);
    }

    public AiFlashcardGenerationException(String message, Throwable cause) {
      super(message, cause);
    }
  }

  public static class AiFlashcardDisabledException extends RuntimeException {
    public AiFlashcardDisabledException(String message) {
      super(message);
    }
  }
}
