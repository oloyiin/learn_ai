package ie.tcd.scss.csu33012_2526_group18.ai.dto;

import java.util.List;

public record AiSummaryResponse(
    String summary,
    List<String> keyPoints
) { }
