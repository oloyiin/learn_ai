package ie.tcd.scss.csu33012_2526_group18.quiz;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.quiz.dto.*;
import ie.tcd.scss.csu33012_2526_group18.quiz.model.GeneratedQuizQuestion;
import ie.tcd.scss.csu33012_2526_group18.quiz.model.QuizSession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Service for handling quiz generation and management using OpenAI's API.
 */
/**
 * Generates multiple-choice quizzes from notes and keeps the in-memory quiz session state
 * so the frontend can validate answers one question at a time.
 */
@Service
public class QuizService {

    private static final String MODEL_NAME = "gpt-4o-mini";
    private static final String OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

    /**
     * Prompt shared with the LLM so it always returns a predictable multiple-choice structure.
     */
    private static final String SYSTEM_PROMPT =
            """
            You are an expert study assistant. Generate %d multiple-choice quiz questions based only on the user's note content.

            Every quiz item must include:
              {"question": "...","options":["...","...","...","..."],"correct_index":0}

            - Provide three or four concise, unique options per question.
            - "correct_index" is the zero-based index of the correct option.
            - Even if the app hides the answer, you must include "correct_index" so we can grade submissions.

            Return ONLY strict JSON of the form:
            {"questions":[ ... ]}
            """;

    private final RestClient client;
    private final ObjectMapper objectMapper;
    private final boolean enabled;

    /* IMPORTANT: Sessions is now PROTECTED so tests can access it cleanly */
    protected final Map<String, QuizSession> sessions = new ConcurrentHashMap<>();

    /* -----------------------------------------------------------
       Constructor
       ----------------------------------------------------------- */
    public QuizService(@Value("${OPENAI_API_KEY:}") String apiKey, ObjectMapper mapper) {
        String sanitizedKey = normalizeApiKey(apiKey);
        if (StringUtils.hasText(sanitizedKey)) {
            this.client = RestClient.builder()
                    .baseUrl(OPENAI_CHAT_URL)
                    .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + sanitizedKey)
                    .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .build();
            this.enabled = true;
        } else {
            this.client = null;
            this.enabled = false;
        }
        this.objectMapper = mapper;
    }
    
    public boolean isEnabled() {
        return enabled;
    }

    /* -----------------------------------------------------------
       Generate quiz questions
       ----------------------------------------------------------- */
    /**
     * Calls the OpenAI endpoint, parses the structured JSON and stores the resulting quiz session
     * so subsequent answer submissions can be graded server-side.
     */
    public QuizGenerateResponse generateQuiz(QuizGenerateRequest req) {

        if (!enabled) {
            throw new RuntimeException("Quiz generation disabled. Set OPENAI_API_KEY.");
        }

        String cleaned = req.noteContent().trim();
        if (!StringUtils.hasText(cleaned)) {
            throw new RuntimeException("Cannot generate quiz from empty note.");
        }

        int count = req.resolvedQuestionCount();
        boolean withCorrection = req.resolvedCorrection();

        String system = SYSTEM_PROMPT.formatted(count);
        String userPrompt =
                """
                Note title: %s

                Note content:
                %s
                """.formatted(req.noteTitle(), cleaned);

        Map<String, Object> payload = new HashMap<>();
        payload.put("model", MODEL_NAME);
        payload.put("temperature", 0.3);
        payload.put("messages", List.of(
                Map.of("role", "system", "content", system),
                Map.of("role", "user", "content", userPrompt)
        ));

        String response;
        try {
            response = client.post().body(payload).retrieve().body(String.class);
        } catch (RestClientException e) {
            throw new RuntimeException("AI quiz generation failed.", e);
        }

        String assistantMessage = extractAssistantMessage(response);
        String json = extractJsonObject(assistantMessage);

        List<GeneratedQuizQuestion> generatedItems = parseQuestions(json);

        if (generatedItems.isEmpty()) {
            throw new RuntimeException("AI returned no quiz questions.");
        }

        String quizId = UUID.randomUUID().toString();
        QuizSession session = new QuizSession();
        session.quizId = quizId;
        session.questions = generatedItems;
        session.withCorrection = withCorrection;

        sessions.put(quizId, session);

        List<QuizQuestionDTO> dtoList = generatedItems.stream()
                .map(q -> new QuizQuestionDTO(
                        q.question(),
                        q.options(),
                        withCorrection ? q.correctOptionIndex() : null
                ))
                .collect(Collectors.toList());

        return new QuizGenerateResponse(quizId, dtoList);
    }

    /* -----------------------------------------------------------
       Submit answer to a single question
       ----------------------------------------------------------- */
    /**
     * Validates a single answer attempt. We never trust the client for correctness, so we look up
     * the quiz + question inside the stored session and compare the selected index.
     */
    public QuizAnswerResponse submitAnswer(QuizAnswerRequest req) {
        QuizSession session = sessions.get(req.quizId());
        if (session == null) {
            throw new RuntimeException("Quiz not found.");
        }

        GeneratedQuizQuestion q = session.questions.get(req.questionIndex());
        Integer answerIndex = req.answerIndex();
        boolean hasAnswer = answerIndex != null
                && answerIndex >= 0
                && answerIndex < q.options().size();
        boolean correct = hasAnswer && answerIndex == q.correctOptionIndex();

        Integer correctIndex = session.withCorrection ? q.correctOptionIndex() : null;
        return new QuizAnswerResponse(correct, correctIndex);
    }

    /* -----------------------------------------------------------
       Finish quiz and compute final score
       ----------------------------------------------------------- */
    /**
     * Grades all questions in one pass to produce the final score/percentage.
     */
    public QuizFinishResponse finishQuiz(String quizId, List<QuizAnswerRequest> answers) {
        QuizSession session = sessions.get(quizId);
        if (session == null) {
            throw new RuntimeException("Quiz not found.");
        }

        int score = 0;
        for (QuizAnswerRequest req : answers) {
            GeneratedQuizQuestion q = session.questions.get(req.questionIndex());
            Integer answerIndex = req.answerIndex();
            if (answerIndex != null
                    && answerIndex >= 0
                    && answerIndex < q.options().size()
                    && answerIndex == q.correctOptionIndex()) {
                score++;
            }
        }

        int total = session.questions.size();
        double percentage = total == 0 ? 0 : (score * 100.0) / total;

        return new QuizFinishResponse(score, total, percentage);
    }

    /* -----------------------------------------------------------
       Helpers
       ----------------------------------------------------------- */

    /**
     * Parses the raw JSON emitted by the model into strongly typed quiz questions.
     * Any malformed entry is skipped so a single bad item does not fail the entire quiz.
     */
    private List<GeneratedQuizQuestion> parseQuestions(String json) {
        try {
            JsonNode root = objectMapper.readTree(json);
            JsonNode arr = root.path("questions");
            if (!arr.isArray()) {
                throw new RuntimeException("AI output missing quiz questions.");
            }

            List<GeneratedQuizQuestion> list = new ArrayList<>();
            for (JsonNode n : arr) {
                String question = safeTrim(n.path("question").asText(null));
                if (!StringUtils.hasText(question)) {
                    continue;
                }

                JsonNode optionsNode = n.path("options");
                if (!optionsNode.isArray()) {
                    continue;
                }

                List<String> options = new ArrayList<>();
                for (JsonNode optionNode : optionsNode) {
                    String option = safeTrim(optionNode.asText(null));
                    if (StringUtils.hasText(option)) {
                        options.add(option);
                    }
                }

                int correctIndex = n.path("correct_index").asInt(-1);
                if (options.size() < 2 || correctIndex < 0 || correctIndex >= options.size()) {
                    continue;
                }

                list.add(new GeneratedQuizQuestion(question, options, correctIndex));
            }
            return list;

        } catch (RuntimeException exception) {
            throw exception;
        } catch (Exception e) {
            throw new RuntimeException("Unable to parse quiz JSON.", e);
        }
    }

    private String extractAssistantMessage(String response) {
        try {
            JsonNode root = objectMapper.readTree(response);
            return root.path("choices").get(0).path("message").path("content").asText();
        } catch (Exception e) {
            throw new RuntimeException("Malformed AI response.", e);
        }
    }

    private static String extractJsonObject(String raw) {
        int start = raw.indexOf('{');
        int end = raw.lastIndexOf('}');
        if (start >= 0 && end > start) {
            return raw.substring(start, end + 1);
        }
        throw new RuntimeException("AI output missing JSON.");
    }

    private static String safeTrim(String value) {
        return value == null ? "" : value.trim();
    }

    private static String normalizeApiKey(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim();
        if (trimmed.startsWith("Bearer ")) {
            trimmed = trimmed.substring("Bearer ".length()).trim();
        }
        if (trimmed.length() >= 2) {
            char first = trimmed.charAt(0);
            char last = trimmed.charAt(trimmed.length() - 1);
            boolean matchingQuotes = (first == '"' && last == '"') || (first == '\'' && last == '\'');
            if (matchingQuotes) {
                trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
            }
        }
        return trimmed;
    }
}
