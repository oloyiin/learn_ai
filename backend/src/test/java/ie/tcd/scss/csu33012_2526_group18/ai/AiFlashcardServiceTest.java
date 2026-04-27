package ie.tcd.scss.csu33012_2526_group18.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedFlashcard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AiFlashcardServiceTest {

    private AiFlashcardService service;
    private ObjectMapper objectMapper;
    private RestClient restClient;
    private RestClient.RequestBodyUriSpec requestBodyUriSpec;
    private RestClient.RequestBodySpec requestBodySpec;
    private RestClient.ResponseSpec responseSpec;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        // Initialize with dummy key
        service = new AiFlashcardService("dummy-key", objectMapper);

        // Mock RestClient
        restClient = mock(RestClient.class);
        requestBodyUriSpec = mock(RestClient.RequestBodyUriSpec.class);
        requestBodySpec = mock(RestClient.RequestBodySpec.class);
        responseSpec = mock(RestClient.ResponseSpec.class);

        when(restClient.post()).thenReturn(requestBodyUriSpec);
        when(requestBodyUriSpec.body(any(Object.class))).thenReturn(requestBodySpec);
        when(requestBodySpec.retrieve()).thenReturn(responseSpec);

        // Inject mock
        ReflectionTestUtils.setField(service, "restClient", restClient);
    }

    @Test
    void isEnabledReturnsTrueWhenKeyProvided() {
        assertTrue(service.isEnabled());
    }

    @Test
    void isEnabledReturnsFalseWhenKeyMissing() {
        AiFlashcardService disabledService = new AiFlashcardService(null, objectMapper);
        assertFalse(disabledService.isEnabled());
    }

    @Test
    void buildSuggestedFolderNameHandlesEmptyInput() {
        assertEquals("AI Flashcards", service.buildSuggestedFolderName(null));
        assertEquals("AI Flashcards", service.buildSuggestedFolderName("   "));
    }

    @Test
    void buildSuggestedFolderNameAppendsSuffix() {
        assertEquals("Biology - AI Flashcards", service.buildSuggestedFolderName("Biology"));
    }

    @Test
    void generateFlashcardsThrowsWhenContentEmpty() {
        assertThrows(AiFlashcardService.AiFlashcardGenerationException.class, () ->
            service.generateFlashcards("Title", "", 5)
        );
    }

    @Test
    void generateFlashcardsSuccess() {
        String mockJson = """
            {
              "choices": [
                {
                  "message": {
                    "content": "{\\"flashcards\\": [{\\"question\\": \\"Q1\\", \\"answer\\": \\"A1\\"}]}"
                  }
                }
              ]
            }
            """;
        when(responseSpec.body(String.class)).thenReturn(mockJson);

        List<GeneratedFlashcard> cards = service.generateFlashcards("Title", "Content", 5);
        assertEquals(1, cards.size());
        assertEquals("Q1", cards.get(0).question());
        assertEquals("A1", cards.get(0).answer());
    }

    @Test
    void generateFlashcardsHandlesEmptyAiResponse() {
        when(responseSpec.body(String.class)).thenReturn("");
        assertThrows(AiFlashcardService.AiFlashcardGenerationException.class, () ->
            service.generateFlashcards("Title", "Content", 5)
        );
    }

    @Test
    void generateFlashcardsHandlesMalformedJson() {
        String mockJson = """
            {
              "choices": [
                {
                  "message": {
                    "content": "NOT JSON"
                  }
                }
              ]
            }
            """;
        when(responseSpec.body(String.class)).thenReturn(mockJson);
        
        assertThrows(AiFlashcardService.AiFlashcardGenerationException.class, () ->
            service.generateFlashcards("Title", "Content", 5)
        );
    }
}


