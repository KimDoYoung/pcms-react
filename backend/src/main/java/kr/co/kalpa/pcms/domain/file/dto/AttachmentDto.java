package kr.co.kalpa.pcms.domain.file.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttachmentDto {
    private Long fileId;
    private String orgFileName;
    private long fileSize;
    private String mimeType;
    /** 로그인 토큰 없이 여는 다운로드/AView 링크용 서명 쿼리 (exp=...&sig=...) */
    private String signedQuery;
}
