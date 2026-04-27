package ie.tcd.scss.csu33012_2526_group18.quiz;

import com.fasterxml.jackson.databind.ObjectMapper;
import ie.tcd.scss.csu33012_2526_group18.quiz.dto.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(QuizController.class)
class QuizControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private QuizService service;

    @Test
    void testGenerateEndpoint() throws Exception {
        QuizGenerateRequest req = new QuizGenerateRequest("Note", "Content", 1, true);
        
        QuizGenerateResponse res = new QuizGenerateResponse("123", List.of(
            new QuizQuestionDTO("Q1", List.of("Opt A", "Opt B", "Opt C", "Opt D"), 2)
        ));
        
        when(service.generateQuiz(any(QuizGenerateRequest.class))).thenReturn(res);

        mockMvc.perform(post("/api/quiz/generate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quizId").value("123"))
                .andExpect(jsonPath("$.questions[0].question").value("Q1"));
    }

    @Test
    void testAnswerEndpoint() throws Exception {
        QuizAnswerRequest req = new QuizAnswerRequest("id", 0, 2);
        QuizAnswerResponse res = new QuizAnswerResponse(true, 2);

        when(service.submitAnswer(any(QuizAnswerRequest.class))).thenReturn(res);

        mockMvc.perform(post("/api/quiz/answer")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correct").value(true))
                .andExpect(jsonPath("$.correctOptionIndex").value(2));
    }

    @Test
    void testFinishEndpoint() throws Exception {
        List<QuizAnswerRequest> answers = List.of(new QuizAnswerRequest("id", 0, 2));
        QuizFinishResponse res = new QuizFinishResponse(1, 1, 100.0);

        when(service.finishQuiz(eq("id"), any())).thenReturn(res);

        mockMvc.perform(post("/api/quiz/finish/id")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(answers)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(1))
                .andExpect(jsonPath("$.percentage").value(100.0));
    }
}
