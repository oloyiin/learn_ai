package ie.tcd.scss.csu33012_2526_group18.pdfparser;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/pdf")
@CrossOrigin(origins = "*")
public class PdfParserController {

    @Autowired
    private PdfParserService pdfParserService;

    @PostMapping("/parse")
    public ResponseEntity<Map<String, String>> parsePdf(@RequestParam("file") MultipartFile file) {
        Map<String, String> response = new HashMap<>();
        
        try {
            if (file.isEmpty()) {
                response.put("error", "Please select a file to upload");
                return ResponseEntity.badRequest().body(response);
            }
            
            if (file.getSize() > 10 * 1024 * 1024) {
                response.put("error", "File too large. Maximum size is 10MB");
                return ResponseEntity.badRequest().body(response);
            }
            
            if (!file.getContentType().equals("application/pdf")) {
                response.put("error", "Unsupported file type. Only PDF files are allowed");
                return ResponseEntity.badRequest().body(response);
            }
            
            String extractedText = pdfParserService.extractTextFromPdf(file);
            
            response.put("text", extractedText);
            response.put("message", "PDF parsed successfully");
            response.put("filename", file.getOriginalFilename());
            
            return ResponseEntity.ok(response);
            
        } catch (IOException e) {
            response.put("error", "Failed to parse PDF: " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
        }
    }
}