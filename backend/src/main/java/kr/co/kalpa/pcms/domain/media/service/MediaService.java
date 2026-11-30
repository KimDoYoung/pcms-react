package kr.co.kalpa.pcms.domain.media.service;

import kr.co.kalpa.pcms.common.dto.PageResponseDto;
import kr.co.kalpa.pcms.domain.media.dto.MediaDto;
import kr.co.kalpa.pcms.domain.media.dto.MediaSearchDto;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface MediaService {
    /** 파일을 files 에 저장하고 media 행을 만든다. mediaType 이 비면 mime/확장자로 판별한다. */
    MediaDto upload(MultipartFile file, String mediaType, String category, String description);
    PageResponseDto<MediaDto> getPage(MediaSearchDto searchDto);
    List<String> getCategories(String mediaType);
    /** 분류/설명 수정. orgFileName(확장자 제외)이 있으면 파일명도 변경한다. */
    void modify(MediaDto mediaDto);
    /** files 행과 물리 파일까지 삭제한다 (media 행은 FK CASCADE). */
    void remove(Long id);
}
