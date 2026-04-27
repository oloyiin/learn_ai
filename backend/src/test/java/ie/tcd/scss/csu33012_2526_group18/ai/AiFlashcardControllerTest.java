package ie.tcd.scss.csu33012_2526_group18.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiFlashcardRequest;
import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedFlashcard;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(AiFlashcardController.class)
class AiFlashcardControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private AiFlashcardService service;

    @Test
    void generateFlashcardsReturnsPayloadWhenEnabled() throws Exception {
        when(service.isEnabled()).thenReturn(true);

        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Content", 5);
        List<GeneratedFlashcard> mockCards = List.of(new GeneratedFlashcard("Q", "A"));
        
        when(service.generateFlashcards("Title", "Content", 5)).thenReturn(mockCards);
        when(service.buildSuggestedFolderName("Title")).thenReturn("Title - AI Flashcards");

        mockMvc.perform(post("/api/ai/flashcards")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suggestedFolderName").value("Title - AI Flashcards"))
                .andExpect(jsonPath("$.flashcards[0].question").value("Q"))
                .andExpect(jsonPath("$.flashcards[0].answer").value("A"));
    }

    @Test
    void generateFlashcardsThrowsWhenServiceDisabled() throws Exception {
        when(service.isEnabled()).thenReturn(false);

        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Content", 5);

        mockMvc.perform(post("/api/ai/flashcards")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void generateFlashcardsTranslatesGenerationErrors() throws Exception {
        when(service.isEnabled()).thenReturn(true);
        when(service.generateFlashcards(anyString(), anyString(), anyInt()))
            .thenThrow(new AiFlashcardService.AiFlashcardGenerationException("upstream error"));

        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Content", 5);

        mockMvc.perform(post("/api/ai/flashcards")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadGateway());
    }

    @Test
    void generateFlashcardsValidationFailure() throws Exception {
        // Max flashcards is 15, so 20 should fail validation
        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Content", 20);

        mockMvc.perform(post("/api/ai/flashcards")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }
}
