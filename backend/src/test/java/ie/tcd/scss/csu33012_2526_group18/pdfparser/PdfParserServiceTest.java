package ie.tcd.scss.csu33012_2526_group18.pdfparser;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Paths;
import static org.junit.jupiter.api.Assertions.*;

class PdfParserServiceTest {
    private final PdfParserService pdfParserService = new PdfParserService();
    private MultipartFile loadPdf(String path, String filename) throws IOException {
        byte[] bytes = Files.readAllBytes(Paths.get(path));
        return new MockMultipartFile(
                "file",
                filename,
                "application/pdf",
                bytes
        );
    }

    @Test
    void extractsTextFromValidPdf() throws Exception {
        MultipartFile file = loadPdf("src/test/resources/unitTest/samplePdf.pdf", "samplePdf.pdf");
        String result = pdfParserService.extractTextFromPdf(file);
        assertNotNull(result);
        assertFalse(result.isBlank());
    }

    @Test
    void throwsIfNotPdf() {
        MultipartFile file = new MockMultipartFile(
                "file",
                "note.txt",
                "text/plain",
                "not a pdf".getBytes()
        );
        assertThrows(IOException.class,
                () -> pdfParserService.extractTextFromPdf(file));
    }

    @Test
    void throwsIfEncryptedPdf() throws Exception {
        MultipartFile file = loadPdf("src/test/resources/unitTest/samplePdf-protected.pdf","samplePdf.pdf");
        assertThrows(IOException.class,
                () -> pdfParserService.extractTextFromPdf(file));
    }
}

