package ie.tcd.scss.csu33012_2526_group18.ai;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class OpenAiApiKeySanitizerTest {

  @Test
  void stripsQuotesWhenPresent() {
    assertEquals("abc123", OpenAiApiKeySanitizer.sanitize("\"abc123\""));
    assertEquals("abc123", OpenAiApiKeySanitizer.sanitize(" 'abc123' "));
  }

  @Test
  void removesBearerPrefixIfProvided() {
    assertEquals("xyz789", OpenAiApiKeySanitizer.sanitize("Bearer xyz789"));
    assertEquals("xyz789", OpenAiApiKeySanitizer.sanitize("Bearer   \"xyz789\"  "));
  }

  @Test
  void returnsTrimmedValueWhenNoQuotes() {
    assertEquals("plain-key", OpenAiApiKeySanitizer.sanitize(" plain-key "));
  }
}
