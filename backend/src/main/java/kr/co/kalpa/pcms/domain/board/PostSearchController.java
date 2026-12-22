package kr.co.kalpa.pcms.domain.board;

import kr.co.kalpa.pcms.common.dto.PageResponseDto;
import kr.co.kalpa.pcms.domain.board.dto.PostSearchResultDto;
import kr.co.kalpa.pcms.domain.board.dto.PostTotalSearchDto;
import kr.co.kalpa.pcms.domain.board.service.PostService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 게시판 통합검색 (전체 게시판의 게시글 검색).
 * 경로를 3단계(/boards/posts/search)로 둔 이유: SecurityConfig가 공유 URL용으로 GET /boards/* 를 permitAll 하므로
 * /boards/search 처럼 1단계로 두면 로그인 없이 비공개 글까지 검색되는 구멍이 생긴다.
 */
@RestController
@Slf4j
@RequiredArgsConstructor
public class PostSearchController {

    private final PostService postService;

    @GetMapping("/boards/posts/search")
    public ResponseEntity<PageResponseDto<PostSearchResultDto>> search(PostTotalSearchDto searchDto) {
        log.info("search posts: {}", searchDto);
        return ResponseEntity.ok(postService.search(searchDto));
    }

    /** 최근 수정한 게시글 (상단 게시판 메뉴의 '최근 수정' 바로가기용) */
    @GetMapping("/boards/posts/recent")
    public ResponseEntity<List<PostSearchResultDto>> recent(@RequestParam(defaultValue = "5") int limit) {
        return ResponseEntity.ok(postService.getRecentPosts(limit));
    }
}
