package ie.tcd.scss.csu33012_2526_group18.pdfparser;

import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(PdfParserController.class)
class PdfParserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PdfParserService pdfParserService;

    @Test
    void returnsTextForValidPdf() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "test.pdf",
                "application/pdf",
                "dummy-bytes".getBytes()
        );

        Mockito.when(pdfParserService.extractTextFromPdf(Mockito.any()))
               .thenReturn("Some extracted text");

        mockMvc.perform(multipart("/api/pdf/parse")
                        .file(file)
                        .contentType(MediaType.MULTIPART_FORM_DATA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.text").value("Some extracted text"))
                .andExpect(jsonPath("$.message").value("PDF parsed successfully"))
                .andExpect(jsonPath("$.filename").value("test.pdf"));
    }

    @Test
    void rejectsEmptyFile() throws Exception {
        MockMultipartFile empty = new MockMultipartFile(
                "file",
                "empty.pdf",
                "application/pdf",
                new byte[0]
        );

        mockMvc.perform(multipart("/api/pdf/parse")
                        .file(empty)
                        .contentType(MediaType.MULTIPART_FORM_DATA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error")
                        .value("Please select a file to upload"));
    }

    @Test
    void rejectsTooLargeFile() throws Exception {
        byte[] big = new byte[11 * 1024 * 1024]; // 11MB

        MockMultipartFile large = new MockMultipartFile(
                "file",
                "big.pdf",
                "application/pdf",
                big
        );

        mockMvc.perform(multipart("/api/pdf/parse")
                        .file(large)
                        .contentType(MediaType.MULTIPART_FORM_DATA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error")
                        .value("File too large. Maximum size is 10MB"));
    }

    @Test
    void rejectsNonPdf() throws Exception {
        MockMultipartFile txt = new MockMultipartFile(
                "file",
                "note.txt",
                "text/plain",
                "hello".getBytes()
        );

        mockMvc.perform(multipart("/api/pdf/parse")
                        .file(txt)
                        .contentType(MediaType.MULTIPART_FORM_DATA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error")
                        .value("Unsupported file type. Only PDF files are allowed"));
    }

    @Test
    void handlesServiceError() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "bad.pdf",
                "application/pdf",
                "dummy".getBytes()
        );

        Mockito.when(pdfParserService.extractTextFromPdf(Mockito.any()))
               .thenThrow(new IOException("boom"));

        mockMvc.perform(multipart("/api/pdf/parse")
                        .file(file)
                        .contentType(MediaType.MULTIPART_FORM_DATA))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error")
                        .value("Failed to parse PDF: boom"));
    }
}
