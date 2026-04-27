package ie.tcd.scss.csu33012_2526_group18.quiz;

import ie.tcd.scss.csu33012_2526_group18.quiz.dto.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;


/**
 * Controller for handling quiz-related API requests.
 */
@RestController
@RequestMapping("/api/quiz")
@RequiredArgsConstructor
@CrossOrigin(origins = "*", maxAge = 3600)
public class QuizController {

    private final QuizService quizService;
    /** Generate a new quiz based on the provided note payload. */
    @PostMapping("/generate")
    public QuizGenerateResponse generate(@Valid @RequestBody QuizGenerateRequest req) {
        return quizService.generateQuiz(req);
    }

    /** Submit an answer for a quiz question. */
    @PostMapping("/answer")
    public QuizAnswerResponse answer(@RequestBody QuizAnswerRequest req) {
        return quizService.submitAnswer(req);
    }

    /** Finish the quiz and receive aggregate scoring. */
    @PostMapping("/finish/{quizId}")
    public QuizFinishResponse finish(
            @PathVariable String quizId,
            @RequestBody List<QuizAnswerRequest> answers
    ) {
        return quizService.finishQuiz(quizId, answers);
    }
}
