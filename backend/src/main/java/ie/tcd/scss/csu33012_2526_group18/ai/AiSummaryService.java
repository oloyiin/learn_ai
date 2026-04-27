package ie.tcd.scss.csu33012_2526_group18.ai;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedSummary;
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
public class AiSummaryService {

  private static final String MODEL_NAME = "gpt-4o-mini";
  private static final String OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

  private static final String SYSTEM_PROMPT =
      """
      You are an expert study assistant. Summarize the provided note in up to %d sentences.
      Also include up to four concise bullet-point key takeaways.
      Respond ONLY with JSON formatted as:
      {"summary":"...","key_points":["...","..."]}
      Do not wrap the response in Markdown or add commentary.
      """;

  private final RestClient restClient;
  private final ObjectMapper objectMapper;
  private final boolean enabled;

  public AiSummaryService(@Value("${OPENAI_API_KEY:}") String apiKey, ObjectMapper mapper) {
    String sanitizedKey = OpenAiApiKeySanitizer.sanitize(apiKey);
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
    this.objectMapper = mapper;
  }

  public boolean isEnabled() {
    return enabled;
  }

  public GeneratedSummary generateSummary(String noteTitle, String noteContent, int maxSentences) {
    if (!enabled || restClient == null) {
      throw new AiSummaryDisabledException("OpenAI is not configured. Set OPENAI_API_KEY to enable AI summaries.");
    }

    String cleaned = noteContent == null ? "" : noteContent.trim();
    if (!StringUtils.hasText(cleaned)) {
      throw new AiSummaryGenerationException("Cannot summarize an empty note.");
    }

    String systemPrompt = SYSTEM_PROMPT.formatted(Math.max(1, maxSentences));
    String userPrompt =
        """
        Note title: %s

        Note content:
        %s
        """.formatted(noteTitle, cleaned);

    Map<String, Object> payload = new HashMap<>();
    payload.put("model", MODEL_NAME);
    payload.put("temperature", 0.25);
    payload.put("messages", List.of(
        Map.of("role", "system", "content", systemPrompt),
        Map.of("role", "user", "content", userPrompt)
    ));

    String responseBody;
    try {
      responseBody = restClient.post().body(payload).retrieve().body(String.class);
    } catch (RestClientException exception) {
      throw new AiSummaryGenerationException("The language model request failed.", exception);
    }

    if (!StringUtils.hasText(responseBody)) {
      throw new AiSummaryGenerationException("The language model returned an empty response.");
    }

    String assistantMessage = extractAssistantMessage(responseBody);
    String jsonPayload = extractJsonObject(assistantMessage);

    try {
      SummaryPayload payloadResponse = objectMapper.readValue(jsonPayload, SummaryPayload.class);
      String summary = safeTrim(payloadResponse.summary());
      if (!StringUtils.hasText(summary)) {
        throw new AiSummaryGenerationException("The language model did not return a summary.");
      }

      List<String> keyPoints = payloadResponse.keyPoints() == null
          ? Collections.emptyList()
          : payloadResponse.keyPoints().stream()
              .filter(Objects::nonNull)
              .map(AiSummaryService::safeTrim)
              .filter(StringUtils::hasText)
              .limit(6)
              .collect(Collectors.toList());

      return new GeneratedSummary(summary, keyPoints);
    } catch (AiSummaryGenerationException exception) {
      throw exception;
    } catch (Exception exception) {
      throw new AiSummaryGenerationException("Could not parse the language model response.", exception);
    }
  }

  private String extractAssistantMessage(String response) {
    try {
      JsonNode root = objectMapper.readTree(response);
      JsonNode choices = root.path("choices");
      if (!choices.isArray() || choices.isEmpty()) {
        throw new AiSummaryGenerationException("The language model did not return any choices.");
      }
      JsonNode messageContent = choices.get(0).path("message").path("content");
      if (!messageContent.isMissingNode() && messageContent.isTextual()) {
        return messageContent.asText();
      }
      throw new AiSummaryGenerationException("The language model response was missing content.");
    } catch (AiSummaryGenerationException exception) {
      throw exception;
    } catch (Exception exception) {
      throw new AiSummaryGenerationException("Could not interpret the language model response.", exception);
    }
  }

  private static String extractJsonObject(String raw) {
    int first = raw.indexOf('{');
    int last = raw.lastIndexOf('}');
    if (first >= 0 && last > first) {
      return raw.substring(first, last + 1);
    }
    throw new AiSummaryGenerationException("Expected JSON object in language model response.");
  }

  private static String safeTrim(String value) {
    return value == null ? "" : value.trim();
  }

  @JsonIgnoreProperties(ignoreUnknown = true)
  private record SummaryPayload(String summary, List<String> keyPoints) { }

  public static class AiSummaryGenerationException extends RuntimeException {
    public AiSummaryGenerationException(String message) {
      super(message);
    }

    public AiSummaryGenerationException(String message, Throwable cause) {
      super(message, cause);
    }
  }

  public static class AiSummaryDisabledException extends RuntimeException {
    public AiSummaryDisabledException(String message) {
      super(message);
    }
  }
}
