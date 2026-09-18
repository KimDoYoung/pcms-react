package kr.co.kalpa.pcms.utility.image.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WebImageSearchResultDto {
    private String title;
    private String imageUrl;
    private String thumbnailUrl;
    private String sourceUrl;
    private Integer width;
    private Integer height;
    private String format;
}
