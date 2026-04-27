package ie.tcd.scss.csu33012_2526_group18.ai;

import ie.tcd.scss.csu33012_2526_group18.ai.dto.AiFlashcardRequest;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class AiFlashcardRequestTest {

    @Test
    void resolvedMaxFlashcardsDefaultsToEight() {
        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Body", null);
        assertEquals(8, request.resolvedMaxFlashcards());
    }

    @Test
    void resolvedMaxFlashcardsIsClampedToUpperBound() {
        // Default max is 15 based on the annotation @Max(15) but the resolve logic might have its own clamp.
        // Let's check the code.
        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Body", 20);
        assertEquals(15, request.resolvedMaxFlashcards());
    }

    @Test
    void resolvedMaxFlashcardsCannotGoBelowOne() {
        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Body", 0);
        assertEquals(1, request.resolvedMaxFlashcards());
    }

    @Test
    void resolvedMaxFlashcardsReturnsValidInput() {
        AiFlashcardRequest request = new AiFlashcardRequest("Title", "Body", 5);
        assertEquals(5, request.resolvedMaxFlashcards());
    }
}

