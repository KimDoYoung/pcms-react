package kr.co.kalpa.pcms.domain.file.service;
import kr.co.kalpa.pcms.domain.file.dto.AttachmentDto;

import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface FileUploadService {

    /**
     * HTML content에서 base64 이미지를 추출해 디스크에 저장하고 URL로 치환한다.
     * files 테이블에 기록하며, file_match 연결은 호출자가 linkFiles로 처리한다.
     */
    ProcessResult processEditorImages(String content);

    /**
     * 마크다운 등에서 단일 이미지를 업로드받아 UUID 기반 파일명으로 저장하고 URL을 반환한다.
     */
    String uploadEditorImage(MultipartFile file);

    /** 기존 에디터 이미지 파일(url이 가리키는 파일)을 같은 파일명 그대로 새 내용으로 덮어쓴다. */
    void overwriteEditorImage(String url, MultipartFile file);

    /** 외부 이미지 URL을 서버에서 대신 받아온다 (브라우저가 CORS로 직접 못 받는 이미지를 이미지편집기에서 열기 위함). */
    RemoteImage fetchRemoteImage(String url);

    record RemoteImage(byte[] bytes, String contentType) {}

    /**
     * 로컬 File 객체(ZIP 해제된 이미지 등)를 에디터 이미지로 업로드하고 URL을 반환한다.
     */
    String uploadEditorImageFromFile(java.io.File file, String mimeType);

    /**
     * 첨부파일을 디스크에 저장하고 files 테이블에 기록한다. fileId를 반환한다.
     */
    Long saveAttachment(MultipartFile file);

    /**
     * 비디오/오디오 미디어 파일을 저장한다. 허용 mime type이 아니면 예외를 던진다.
     */
    kr.co.kalpa.pcms.domain.file.entity.CmsFile uploadMedia(MultipartFile file);

    /**
     * 스티커/작은 이미지(PNG, SVG, GIF, WEBP 등)를 저장한다.
     */
    kr.co.kalpa.pcms.domain.file.entity.CmsFile uploadSticker(MultipartFile file, String tag);

    /**
     * 여러 개의 스티커/작은 이미지를 일괄 저장한다.
     */
    List<kr.co.kalpa.pcms.domain.file.entity.CmsFile> uploadStickers(List<MultipartFile> files, String tag);

    /**
     * 외부 웹 이미지 URL로부터 이미지를 다운로드하여 스티커로 영구 저장한다.
     */
    kr.co.kalpa.pcms.domain.file.entity.CmsFile importStickerFromUrl(String imageUrl, String title, String tag);

    /**
     * 스티커 목록을 조회한다 (키워드 검색 + 다중 태그 필터, 태그는 하나라도 일치하면 포함).
     */
    List<kr.co.kalpa.pcms.domain.file.entity.CmsFile> getStickers(String keyword, List<String> tags);

    /**
     * 스티커 목록을 페이지 단위로 조회한다 (getStickers와 동일한 검색 조건 + 전체 건수).
     */
    kr.co.kalpa.pcms.common.dto.PageResponseDto<kr.co.kalpa.pcms.domain.file.entity.CmsFile> getStickerPage(
            String keyword, List<String> tags, kr.co.kalpa.pcms.common.dto.PageRequestDto pageRequest);

    /**
     * 스티커 태그별 사용 건수를 조회한다.
     */
    List<kr.co.kalpa.pcms.domain.file.dto.StickerTagCountDto> getStickerTagCounts();

    /**
     * 등록된 스티커 태그 목록을 조회한다.
     */
    List<String> getStickerTags();

    /**
     * 스티커 태그를 수정한다.
     */
    void updateStickerTag(Long fileId, String tag);

    /**
     * 여러 스티커의 태그를 일괄 수정한다.
     */
    void updateStickerTags(List<Long> fileIds, String tag);

    /**
     * file_match 테이블에 파일 연결 정보를 기록한다.
     */
    void linkFiles(String tableName, Long targetId, List<Long> fileIds, String fileType);

    /**
     * 특정 레코드에 연결된 첨부파일 목록을 조회한다.
     */
    List<AttachmentDto> getAttachments(String tableName, Long targetId);

    /**
     * 첨부파일을 삭제한다: 물리 파일 + files + file_match 레코드 모두 제거.
     */
    void deleteAttachments(List<Long> fileIds);

    record ProcessResult(String content, List<Long> fileIds) {}
}
