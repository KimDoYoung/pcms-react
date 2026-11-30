package kr.co.kalpa.pcms.domain.media.dto;

import kr.co.kalpa.pcms.common.dto.PageRequestDto;
import lombok.Getter;
import lombok.Setter;

/**
 * 미디어 목록 검색 조건 + 페이지(page, size).
 * keyword 는 파일명/설명을 부분일치로 찾는다.
 */
@Getter
@Setter
public class MediaSearchDto extends PageRequestDto {
    private String mediaType;
    private String category;
    private String keyword;
}
