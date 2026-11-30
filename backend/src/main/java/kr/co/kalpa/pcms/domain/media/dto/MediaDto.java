package kr.co.kalpa.pcms.domain.media.dto;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MediaDto {
    private Long id;
    private Long fileId;
    private String mediaType;

    @Size(max = 50, message = "분류는 50자 이내로 입력해 주세요.")
    private String category;

    private String description;

    /** 수정 시: 확장자를 제외한 새 파일명 (비우면 변경하지 않음). 조회 시: 확장자를 포함한 원본 파일명 */
    private String orgFileName;
    private Long fileSize;
    private String mimeType;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}
