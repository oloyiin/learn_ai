package ie.tcd.scss.csu33012_2526_group18.pdfparser;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@Service
public class PdfParserService {

    public String extractTextFromPdf(MultipartFile file) throws IOException {
        // Validate it's a PDF
        if (!file.getContentType().equals("application/pdf")) {
            throw new IOException("File is not a PDF");
        }
        
        // Load and parse the PDF
        try (PDDocument document = PDDocument.load(file.getInputStream())) {
            
            if (document.isEncrypted()) {
                throw new IOException("Cannot extract text from encrypted PDF");
            }
            
            // Extract text from all pages
            PDFTextStripper stripper = new PDFTextStripper();
            String text = stripper.getText(document);
            
            return text.trim();
        }
    }
}
