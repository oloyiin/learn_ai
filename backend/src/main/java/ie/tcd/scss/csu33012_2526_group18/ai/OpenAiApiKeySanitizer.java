package ie.tcd.scss.csu33012_2526_group18.ai;

final class OpenAiApiKeySanitizer {

  private OpenAiApiKeySanitizer() { }

  static String sanitize(String raw) {
    if (raw == null) {
      return "";
    }

    String trimmed = raw.trim();
    if (trimmed.startsWith("Bearer ")) {
      trimmed = trimmed.substring("Bearer ".length()).trim();
    }

    if (trimmed.length() >= 2) {
      char first = trimmed.charAt(0);
      char last = trimmed.charAt(trimmed.length() - 1);
      boolean matchingQuotes = (first == '"' && last == '"') || (first == '\'' && last == '\'');
      if (matchingQuotes) {
        trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
      }
    }

    return trimmed;
  }
}
