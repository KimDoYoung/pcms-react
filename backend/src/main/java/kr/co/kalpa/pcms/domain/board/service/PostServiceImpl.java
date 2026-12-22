package kr.co.kalpa.pcms.domain.board.service;
import kr.co.kalpa.pcms.domain.board.entity.Post;
import kr.co.kalpa.pcms.domain.board.dto.PostDto;
import kr.co.kalpa.pcms.domain.board.dto.PostSearchDto;
import kr.co.kalpa.pcms.domain.board.dto.PostSearchResultDto;
import kr.co.kalpa.pcms.domain.board.dto.PostTotalSearchDto;
import kr.co.kalpa.pcms.domain.auth.service.UserMapper;
import kr.co.kalpa.pcms.domain.file.service.FileUploadService;

import kr.co.kalpa.pcms.common.dto.PageResponseDto;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class PostServiceImpl implements PostService {

    private static final String TABLE_NAME = "posts";
    private static final String FILE_TYPE_IMAGE = "editor-image";
    private static final String FILE_TYPE_ATTACH = "attachment";

    private static final int SEARCH_MAX_PAGE_SIZE = 100;
    private static final int SEARCH_MAX_TOKENS = 10;
    private static final int SNIPPET_LENGTH = 120;

    private final PostMapper postMapper;
    private final FileUploadService fileUploadService;
    private final UserMapper userMapper;

    @Override
    public Long register(PostDto postDto, List<MultipartFile> attachments) {
        FileUploadService.ProcessResult imageResult =
                fileUploadService.processEditorImages(postDto.getContent());

        Post post = Post.builder()
                .boardId(postDto.getBoardId())
                .title(postDto.getTitle())
                .author(postDto.getAuthor() != null ? postDto.getAuthor() : resolveCurrentUserName())
                .content(imageResult.content())
                .baseYmd(postDto.getBaseYmd())
                .isPublic(Boolean.TRUE.equals(postDto.getIsPublic()))
                .build();
        postMapper.insertPost(post);
        Long postId = post.getId();

        if (!imageResult.fileIds().isEmpty()) {
            fileUploadService.linkFiles(TABLE_NAME, postId, imageResult.fileIds(), FILE_TYPE_IMAGE);
        }

        List<Long> attachFileIds = saveAttachments(attachments);
        if (!attachFileIds.isEmpty()) {
            fileUploadService.linkFiles(TABLE_NAME, postId, attachFileIds, FILE_TYPE_ATTACH);
        }

        return postId;
    }

    @Override
    public PostDto get(Long id) {
        Post post = postMapper.selectPostById(id)
                .orElseThrow(() -> new RuntimeException("Post not found: " + id));

        if (!Boolean.TRUE.equals(post.getIsPublic()) && !isAuthenticatedUser()) {
            // 비공개 게시글은 로그인 사용자만 조회 가능. 존재 여부를 숨기기 위해 동일한 예외 사용.
            throw new RuntimeException("Post not found: " + id);
        }

        postMapper.incrementViewCount(id);
        return PostDto.builder()
                .id(post.getId())
                .boardId(post.getBoardId())
                .title(post.getTitle())
                .author(post.getAuthor())
                .content(post.getContent())
                .viewCount(post.getViewCount())
                .baseYmd(post.getBaseYmd())
                .isPublic(post.getIsPublic())
                .createdAt(post.getCreatedAt())
                .updatedAt(post.getUpdatedAt())
                .attachments(fileUploadService.getAttachments(TABLE_NAME, id))
                .build();
    }

    private boolean isAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null
                && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken);
    }

    @Override
    public void modify(PostDto postDto, List<MultipartFile> attachments) {
        if (postDto.getDeletedAttachmentIds() != null && !postDto.getDeletedAttachmentIds().isEmpty()) {
            fileUploadService.deleteAttachments(postDto.getDeletedAttachmentIds());
        }

        FileUploadService.ProcessResult imageResult =
                fileUploadService.processEditorImages(postDto.getContent());

        Post post = Post.builder()
                .id(postDto.getId())
                .title(postDto.getTitle())
                .author(postDto.getAuthor())
                .content(imageResult.content())
                .baseYmd(postDto.getBaseYmd())
                .isPublic(Boolean.TRUE.equals(postDto.getIsPublic()))
                .build();
        postMapper.updatePost(post);

        if (!imageResult.fileIds().isEmpty()) {
            fileUploadService.linkFiles(TABLE_NAME, postDto.getId(), imageResult.fileIds(), FILE_TYPE_IMAGE);
        }

        List<Long> attachFileIds = saveAttachments(attachments);
        if (!attachFileIds.isEmpty()) {
            fileUploadService.linkFiles(TABLE_NAME, postDto.getId(), attachFileIds, FILE_TYPE_ATTACH);
        }
    }

    @Override
    public void remove(Long id) {
        postMapper.deletePost(id);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDto<PostDto> getList(PostSearchDto searchDto) {
        List<Post> posts = postMapper.selectPostList(searchDto);
        int total = postMapper.selectPostCount(searchDto);

        List<PostDto> dtoList = posts.stream()
                .map(this::toDto)
                .collect(Collectors.toList());

        return PageResponseDto.<PostDto>withAll()
                .dtoList(dtoList)
                .total(total)
                .pageRequestDto(searchDto)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PostSearchResultDto> getRecentPosts(int limit) {
        // search()와 같은 이유로 비공개 글이 섞인 목록이라 서비스에서도 인증을 확인한다.
        if (!isAuthenticatedUser()) {
            throw new AccessDeniedException("인증이 필요합니다.");
        }
        return postMapper.selectRecentPosts(Math.min(Math.max(limit, 1), 20));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDto<PostSearchResultDto> search(PostTotalSearchDto searchDto) {
        // SecurityConfig에서 이미 인증을 요구하지만, 비공개 글까지 노출되는 API라 서비스에서도 한 번 더 막는다.
        if (!isAuthenticatedUser()) {
            throw new AccessDeniedException("인증이 필요합니다.");
        }
        List<String> rawTokens = splitKeyword(searchDto.getKeyword());
        if (rawTokens.isEmpty()) {
            return PageResponseDto.<PostSearchResultDto>withAll()
                    .dtoList(List.of()).total(0).pageRequestDto(searchDto).build();
        }
        if (!List.of("all", "title", "content").contains(searchDto.getTarget())) {
            searchDto.setTarget("all");
        }
        searchDto.setSize(Math.min(Math.max(searchDto.getSize(), 1), SEARCH_MAX_PAGE_SIZE));
        searchDto.setPage(Math.max(searchDto.getPage(), 1));
        searchDto.setKeywordTokens(rawTokens.stream().map(PostServiceImpl::escapeLike).toList());

        List<PostSearchResultDto> list = postMapper.searchPosts(searchDto);
        list.forEach(r -> r.setSnippet(makeSnippet(r.getSnippet(), rawTokens)));
        int total = postMapper.countSearchPosts(searchDto);
        return PageResponseDto.<PostSearchResultDto>withAll()
                .dtoList(list).total(total).pageRequestDto(searchDto).build();
    }

    private static List<String> splitKeyword(String keyword) {
        if (keyword == null || keyword.isBlank()) return List.of();
        return Arrays.stream(keyword.trim().split("\\s+"))
                .filter(t -> !t.isEmpty())
                .distinct()
                .limit(SEARCH_MAX_TOKENS)
                .toList();
    }

    // ILIKE 패턴에서 사용자가 입력한 %, _ 가 와일드카드로 해석되지 않도록 이스케이프 (SQL에서 ESCAPE '\' 지정)
    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    /**
     * 태그 제거된 본문에서 마크다운 기호를 걷어내고, 첫 번째로 등장하는 검색어 주변을 잘라 미리보기로 만든다.
     */
    private static String makeSnippet(String plain, List<String> tokens) {
        if (plain == null || plain.isBlank()) return "";
        String text = plain
                .replaceAll("!\\[[^\\]]*]\\([^)]*\\)", " ")
                .replaceAll("\\[([^\\]]*)]\\([^)]*\\)", "$1")
                .replaceAll("[#*`>|~]+", " ")
                .replace("&nbsp;", " ").replace("&lt;", "<").replace("&gt;", ">")
                .replace("&quot;", "\"").replace("&#39;", "'").replace("&amp;", "&")
                .replaceAll("\\s+", " ")
                .trim();
        String lower = text.toLowerCase();
        int hit = -1;
        for (String t : tokens) {
            int i = lower.indexOf(t.toLowerCase());
            if (i >= 0 && (hit < 0 || i < hit)) hit = i;
        }
        if (hit < 0) {
            return text.length() <= SNIPPET_LENGTH ? text : text.substring(0, SNIPPET_LENGTH) + "…";
        }
        int start = Math.max(0, hit - SNIPPET_LENGTH / 2);
        int end = Math.min(text.length(), start + SNIPPET_LENGTH);
        start = Math.max(0, end - SNIPPET_LENGTH);
        return (start > 0 ? "…" : "") + text.substring(start, end) + (end < text.length() ? "…" : "");
    }

    private List<Long> saveAttachments(List<MultipartFile> attachments) {
        if (attachments == null || attachments.isEmpty()) return List.of();
        List<Long> ids = new ArrayList<>();
        for (MultipartFile file : attachments) {
            if (!file.isEmpty()) ids.add(fileUploadService.saveAttachment(file));
        }
        return ids;
    }

    private PostDto toDto(Post post) {
        return PostDto.builder()
                .id(post.getId())
                .boardId(post.getBoardId())
                .title(post.getTitle())
                .author(post.getAuthor())
                .content(post.getContent())
                .viewCount(post.getViewCount())
                .baseYmd(post.getBaseYmd())
                .isPublic(post.getIsPublic())
                .createdAt(post.getCreatedAt())
                .updatedAt(post.getUpdatedAt())
                .attachmentCount(post.getAttachmentCount())
                .build();
    }

    private String resolveCurrentUserName() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || authentication.getName() == null) {
            return null;
        }

        return userMapper.findByUserId(authentication.getName())
                .map(user -> user.getUserNm())
                .orElse(null);
    }
}
