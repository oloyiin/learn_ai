package ie.tcd.scss.csu33012_2526_group18.quiz;

import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.quiz.dto.QuizAnswerRequest;
import ie.tcd.scss.csu33012_2526_group18.quiz.dto.QuizAnswerResponse;
import ie.tcd.scss.csu33012_2526_group18.quiz.dto.QuizFinishResponse;
import ie.tcd.scss.csu33012_2526_group18.quiz.dto.QuizGenerateRequest;
import ie.tcd.scss.csu33012_2526_group18.quiz.dto.QuizGenerateResponse;
import ie.tcd.scss.csu33012_2526_group18.quiz.model.GeneratedQuizQuestion;
import ie.tcd.scss.csu33012_2526_group18.quiz.model.QuizSession;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class QuizServiceTest {

    private QuizService quizService;
    private ObjectMapper objectMapper;
    private RestClient restClient;
    private RestClient.RequestBodyUriSpec requestBodyUriSpec;
    private RestClient.RequestBodySpec requestBodySpec;
    private RestClient.ResponseSpec responseSpec;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        // Initialize with a dummy key so enabled = true
        quizService = new QuizService("dummy-key", objectMapper);
        
        // Mock the RestClient chain
        restClient = mock(RestClient.class);
        requestBodyUriSpec = mock(RestClient.RequestBodyUriSpec.class);
        requestBodySpec = mock(RestClient.RequestBodySpec.class);
        responseSpec = mock(RestClient.ResponseSpec.class);

        when(restClient.post()).thenReturn(requestBodyUriSpec);
        when(requestBodyUriSpec.body(any(Object.class))).thenReturn(requestBodySpec);
        when(requestBodySpec.retrieve()).thenReturn(responseSpec);
        
        // Inject the mocked client
        ReflectionTestUtils.setField(quizService, "client", restClient);
    }

    @Test
    void isEnabledReturnsTrueWhenKeyProvided() {
        assertTrue(quizService.isEnabled());
    }

    @Test
    void isEnabledReturnsFalseWhenKeyMissing() {
        QuizService service = new QuizService(null, objectMapper);
        assertFalse(service.isEnabled());
    }

    @Test
    void generateQuizThrowsWhenDisabled() {
        QuizService service = new QuizService("", objectMapper);
        QuizGenerateRequest req = new QuizGenerateRequest("Title", "Content", 5, true);
        
        Exception e = assertThrows(RuntimeException.class, () -> service.generateQuiz(req));
        assertEquals("Quiz generation disabled. Set OPENAI_API_KEY.", e.getMessage());
    }

    @Test
    void generateQuizThrowsWhenContentEmpty() {
        QuizGenerateRequest req = new QuizGenerateRequest("Title", "   ", 5, true);
        Exception e = assertThrows(RuntimeException.class, () -> quizService.generateQuiz(req));
        assertEquals("Cannot generate quiz from empty note.", e.getMessage());
    }

    @Test
    void generateQuizSuccess() {
        // Mock OpenAI response
        String mockJsonResponse = """
            {
                "choices": [
                    {
                        "message": {
                            "content": "{\\"questions\\": [{\\"question\\": \\"Q1\\", \\"options\\": [\\"A\\", \\"B\\"], \\"correct_index\\": 0}]}"
                        }
                    }
                ]
            }
            """;
        when(responseSpec.body(String.class)).thenReturn(mockJsonResponse);

        QuizGenerateRequest req = new QuizGenerateRequest("Title", "Content", 1, true);
        QuizGenerateResponse res = quizService.generateQuiz(req);

        assertNotNull(res.quizId());
        assertEquals(1, res.questions().size());
        assertEquals("Q1", res.questions().get(0).question());
        
        // Verify session was stored
        assertTrue(quizService.sessions.containsKey(res.quizId()));
    }

    @Test
    void generateQuizHandlesMalformedAiResponse() {
        String mockJsonResponse = "not json";
        when(responseSpec.body(String.class)).thenReturn(mockJsonResponse);

        QuizGenerateRequest req = new QuizGenerateRequest("Title", "Content", 1, true);
        assertThrows(RuntimeException.class, () -> quizService.generateQuiz(req));
    }

    @Test
    void submitAnswerCorrectlyIdentifiesCorrectAnswer() {
        // Manually inject a session
        String quizId = "test-quiz";
        QuizSession session = new QuizSession();
        session.quizId = quizId;
        session.withCorrection = true;
        session.questions = List.of(new GeneratedQuizQuestion("Q1", List.of("A", "B"), 0));
        quizService.sessions.put(quizId, session);

        QuizAnswerRequest req = new QuizAnswerRequest(quizId, 0, 0);
        QuizAnswerResponse res = quizService.submitAnswer(req);

        assertTrue(res.correct());
        assertEquals(0, res.correctOptionIndex());
    }

    @Test
    void submitAnswerIdentifiesWrongAnswer() {
        String quizId = "test-quiz";
        QuizSession session = new QuizSession();
        session.quizId = quizId;
        session.withCorrection = true;
        session.questions = List.of(new GeneratedQuizQuestion("Q1", List.of("A", "B"), 0));
        quizService.sessions.put(quizId, session);

        QuizAnswerRequest req = new QuizAnswerRequest(quizId, 0, 1);
        QuizAnswerResponse res = quizService.submitAnswer(req);

        assertFalse(res.correct());
        assertEquals(0, res.correctOptionIndex());
    }

    @Test
    void submitAnswerThrowsWhenQuizNotFound() {
        QuizAnswerRequest req = new QuizAnswerRequest("non-existent", 0, 0);
        assertThrows(RuntimeException.class, () -> quizService.submitAnswer(req));
    }

    @Test
    void finishQuizCalculatesScoreCorrectly() {
        String quizId = "test-quiz";
        QuizSession session = new QuizSession();
        session.quizId = quizId;
        session.questions = List.of(
            new GeneratedQuizQuestion("Q1", List.of("A", "B"), 0),
            new GeneratedQuizQuestion("Q2", List.of("A", "B"), 1)
        );
        quizService.sessions.put(quizId, session);

        List<QuizAnswerRequest> answers = List.of(
            new QuizAnswerRequest(quizId, 0, 0), // Correct
            new QuizAnswerRequest(quizId, 1, 0)  // Wrong
        );

        QuizFinishResponse res = quizService.finishQuiz(quizId, answers);

        assertEquals(1, res.score());
        assertEquals(2, res.total());
        assertEquals(50.0, res.percentage());
    }
}


