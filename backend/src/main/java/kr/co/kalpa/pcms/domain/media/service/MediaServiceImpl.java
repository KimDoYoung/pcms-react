package kr.co.kalpa.pcms.domain.media.service;

import kr.co.kalpa.pcms.common.dto.PageResponseDto;
import kr.co.kalpa.pcms.domain.file.entity.CmsFile;
import kr.co.kalpa.pcms.domain.file.service.FileMapper;
import kr.co.kalpa.pcms.domain.file.service.FileUploadService;
import kr.co.kalpa.pcms.domain.media.dto.MediaDto;
import kr.co.kalpa.pcms.domain.media.dto.MediaSearchDto;
import kr.co.kalpa.pcms.domain.media.entity.Media;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class MediaServiceImpl implements MediaService {

    private static final Set<String> MEDIA_TYPES = Set.of("VIDEO", "AUDIO");
    private static final Set<String> AUDIO_EXTENSIONS = Set.of("mp3", "wav", "m4a");

    private final MediaMapper mediaMapper;
    private final FileMapper fileMapper;
    private final FileUploadService fileUploadService;

    @Override
    public MediaDto upload(MultipartFile file, String mediaType, String category, String description) {
        CmsFile saved = fileUploadService.uploadMedia(file);
        Media media = Media.builder()
                .fileId(saved.getFileId())
                .mediaType(resolveMediaType(mediaType, saved))
                .category(trimToNull(category))
                .description(trimToNull(description))
                .build();
        mediaMapper.insertMedia(media);
        return toDto(findById(media.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponseDto<MediaDto> getPage(MediaSearchDto searchDto) {
        searchDto.setMediaType(normalizeType(searchDto.getMediaType()));
        searchDto.setCategory(trimToNull(searchDto.getCategory()));
        searchDto.setKeyword(trimToNull(searchDto.getKeyword()));
        List<MediaDto> list = mediaMapper.selectMediaList(searchDto).stream()
                .map(this::toDto)
                .toList();
        return PageResponseDto.<MediaDto>withAll()
                .pageRequestDto(searchDto)
                .dtoList(list)
                .total(mediaMapper.selectMediaCount(searchDto))
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> getCategories(String mediaType) {
        return mediaMapper.selectCategories(normalizeType(mediaType));
    }

    @Override
    public void modify(MediaDto dto) {
        Media media = findById(dto.getId());
        if (StringUtils.hasText(dto.getOrgFileName())) {
            String newName = buildFileName(dto.getOrgFileName().trim(), media.getOrgFileName());
            if (!newName.equals(media.getOrgFileName())) {
                fileMapper.updateOrgFileName(media.getFileId(), newName);
            }
        }
        mediaMapper.updateMedia(Media.builder()
                .id(media.getId())
                .category(trimToNull(dto.getCategory()))
                .description(trimToNull(dto.getDescription()))
                .build());
    }

    @Override
    public void remove(Long id) {
        Media media = findById(id);
        fileUploadService.deleteAttachments(List.of(media.getFileId()));
    }

    private Media findById(Long id) {
        return mediaMapper.selectMediaById(id)
                .orElseThrow(() -> new NoSuchElementException("존재하지 않는 미디어입니다: " + id));
    }

    // 확장자는 원본 것을 유지해야 재생 mime 판별이 깨지지 않는다.
    private String buildFileName(String baseName, String oldName) {
        if (baseName.contains("..") || baseName.contains("/") || baseName.contains("\\")) {
            throw new IllegalArgumentException("잘못된 파일명 형식입니다.");
        }
        String ext = StringUtils.getFilenameExtension(oldName);
        return ext != null ? baseName + "." + ext : baseName;
    }

    // .ogg 처럼 비디오/오디오 양쪽에 쓰이는 확장자가 있어 화면에서 지정한 종류를 우선한다.
    private String resolveMediaType(String requested, CmsFile saved) {
        String normalized = normalizeType(requested);
        if (normalized != null) return normalized;
        String mime = saved.getMimeType();
        if (mime != null && mime.startsWith("audio/")) return "AUDIO";
        if (mime != null && mime.startsWith("video/")) return "VIDEO";
        String ext = StringUtils.getFilenameExtension(saved.getOrgFileName());
        return ext != null && AUDIO_EXTENSIONS.contains(ext.toLowerCase()) ? "AUDIO" : "VIDEO";
    }

    private String normalizeType(String mediaType) {
        if (!StringUtils.hasText(mediaType)) return null;
        String upper = mediaType.trim().toUpperCase();
        if (!MEDIA_TYPES.contains(upper)) {
            throw new IllegalArgumentException("미디어 종류는 VIDEO, AUDIO만 가능합니다.");
        }
        return upper;
    }

    private String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private MediaDto toDto(Media m) {
        return MediaDto.builder()
                .id(m.getId())
                .fileId(m.getFileId())
                .mediaType(m.getMediaType())
                .category(m.getCategory())
                .description(m.getDescription())
                .orgFileName(m.getOrgFileName())
                .fileSize(m.getFileSize())
                .mimeType(m.getMimeType())
                .createdAt(m.getCreatedAt())
                .updatedAt(m.getUpdatedAt())
                .build();
    }
}
