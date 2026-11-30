package kr.co.kalpa.pcms.domain.media.entity;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;

/**
 * cms.media 행 + 목록 표시용 files 조인 컬럼(orgFileName, fileSize, mimeType).
 */
@Getter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Media {
    private Long id;
    private Long fileId;
    private String mediaType;
    private String category;
    private String description;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    private String orgFileName;
    private Long fileSize;
    private String mimeType;
}
