package kr.co.kalpa.pcms.domain.board.dto;

import lombok.Getter;
import lombok.Setter;

import java.time.OffsetDateTime;

@Getter
@Setter
public class PostSearchResultDto {
    private Long id;
    private Long boardId;
    private String boardNameKor;
    private String contentType;
    private String title;
    private String baseYmd;
    private Boolean isPublic;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private Integer attachmentCount;
    private String snippet;
}
