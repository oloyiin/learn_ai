package ie.tcd.scss.csu33012_2526_group18.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiSummaryRequest;
import ie.tcd.scss.csu33012_2526_group18.ai.model.GeneratedSummary;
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

@WebMvcTest(AiSummaryController.class)
class AiSummaryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private AiSummaryService service;

    @Test
    void summarizeReturnsPayloadWhenEnabled() throws Exception {
        when(service.isEnabled()).thenReturn(true);

        AiSummaryRequest request = new AiSummaryRequest("Title", "Content", 3);
        GeneratedSummary generated = new GeneratedSummary("Summary text", List.of("Point A"));
        
        when(service.generateSummary("Title", "Content", 3)).thenReturn(generated);

        mockMvc.perform(post("/api/ai/summary")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary").value("Summary text"))
                .andExpect(jsonPath("$.keyPoints[0]").value("Point A"));
    }

    @Test
    void summarizeThrowsWhenServiceDisabled() throws Exception {
        when(service.isEnabled()).thenReturn(false);

        AiSummaryRequest request = new AiSummaryRequest("Title", "Content", 3);

        mockMvc.perform(post("/api/ai/summary")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void summarizeTranslatesGenerationErrors() throws Exception {
        when(service.isEnabled()).thenReturn(true);
        when(service.generateSummary(anyString(), anyString(), anyInt()))
            .thenThrow(new AiSummaryService.AiSummaryGenerationException("boom"));

        AiSummaryRequest request = new AiSummaryRequest("Title", "Content", 3);

        mockMvc.perform(post("/api/ai/summary")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadGateway());
    }
}
