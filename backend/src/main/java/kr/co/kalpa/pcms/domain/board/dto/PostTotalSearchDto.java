package kr.co.kalpa.pcms.domain.board.dto;

import kr.co.kalpa.pcms.common.dto.PageRequestDto;
import lombok.Getter;
import lombok.Setter;
import lombok.ToString;

import java.util.List;

/**
 * 게시판 통합검색 조건. boardIds가 비어 있으면 전체 게시판을 대상으로 한다.
 */
@Getter
@Setter
@ToString
public class PostTotalSearchDto extends PageRequestDto {
    private String keyword;
    /** all | title | content */
    private String target = "all";
    private List<Long> boardIds;
    private String startBaseYmd;
    private String endBaseYmd;

    /** 공백으로 분리된 검색어(ILIKE 와일드카드 이스케이프 완료). 서비스에서 채운다. */
    private List<String> keywordTokens;
}
