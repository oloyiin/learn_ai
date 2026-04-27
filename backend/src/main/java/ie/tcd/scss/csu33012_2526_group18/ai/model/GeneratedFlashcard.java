package ie.tcd.scss.csu33012_2526_group18.ai.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record GeneratedFlashcard(String question, String answer) { }
