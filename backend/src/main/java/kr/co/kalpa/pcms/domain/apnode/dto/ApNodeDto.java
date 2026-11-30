package kr.co.kalpa.pcms.domain.apnode.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApNodeDto {
    private String id;
    private String nodeType;     // F, D, L
    private String parentId;
    private String name;
    private int depth;
    private OffsetDateTime createDt;
    private OffsetDateTime modifyDt;

    private int childCount;
    private long totalSize;

    private String linkTargetId;
    private boolean brokenLink;

    private String pathStr;
    /** 검색 결과 전용: 루트부터 상위 폴더까지 (자기 자신 제외). 경로 단계별 이동에 사용 */
    private List<PathItem> pathNodes;

    private String fileUrl;
    private String thumbnailUrl;
    private String originalName;
    private Long fileSize;
    private String contentType;
    private Integer width;
    private Integer height;

    // Lombok의 isPublic() getter를 Jackson이 "public"으로 잘못 축약하는 문제 방지
    @Getter(onMethod_ = @JsonProperty("isPublic"))
    private boolean isPublic;
    private String shareKey;
    private int publicViewCount;
    private String publicUrl;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PathItem {
        private String id;
        private String name;
    }
}
