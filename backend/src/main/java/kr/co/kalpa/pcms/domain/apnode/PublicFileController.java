package kr.co.kalpa.pcms.domain.apnode;

import kr.co.kalpa.pcms.domain.apnode.dto.FileDownloadDto;
import kr.co.kalpa.pcms.domain.apnode.service.ApNodeService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * 공개(Public) 공유 링크 파일 서빙 컨트롤러.
 * 로그인 인증 없이 shareKey를 통해 브라우저 인라인 열람(이미지, PDF 등) 및 다운로드를 제공한다.
 */
@RestController
@RequestMapping("/public/files")
@Slf4j
@RequiredArgsConstructor
public class PublicFileController {

    private final ApNodeService apNodeService;

    @Value("${apnode.file.base-dir}")
    private String apnodeBaseDir;

    @GetMapping("/{shareKey}")
    public ResponseEntity<?> viewByShareKey(@PathVariable String shareKey) {
        return servePublicFile(shareKey, false);
    }

    @GetMapping("/{shareKey}/{filename:.+}")
    public ResponseEntity<?> viewByShareKeyWithName(
            @PathVariable String shareKey,
            @PathVariable String filename) {
        return servePublicFile(shareKey, false);
    }

    @GetMapping("/{shareKey}/download")
    public ResponseEntity<?> downloadByShareKey(@PathVariable String shareKey) {
        return servePublicFile(shareKey, true);
    }

    @GetMapping("/{shareKey}/download/{filename:.+}")
    public ResponseEntity<?> downloadByShareKeyWithName(
            @PathVariable String shareKey,
            @PathVariable String filename) {
        return servePublicFile(shareKey, true);
    }

    private ResponseEntity<?> servePublicFile(String shareKey, boolean attachment) {
        try {
            FileDownloadDto info = apNodeService.getFileByShareKey(shareKey);
            Path filePath = Paths.get(apnodeBaseDir, info.getSavedPath());

            if (!Files.exists(filePath)) {
                log.warn("공개 파일 물리 경로 존재하지 않음: {}", filePath);
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body("파일을 찾을 수 없습니다.");
            }

            Resource resource = new FileSystemResource(filePath);
            String encodedName = URLEncoder.encode(info.getOriginalName(), StandardCharsets.UTF_8).replace("+", "%20");

            String contentType = info.getContentType();
            if (contentType == null || contentType.isBlank()) {
                try {
                    contentType = Files.probeContentType(filePath);
                } catch (Exception e) {
                    contentType = "application/octet-stream";
                }
            }
            if (contentType == null) {
                contentType = "application/octet-stream";
            }

            String dispositionType = attachment ? "attachment" : "inline";

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CONTENT_DISPOSITION, dispositionType + "; filename*=UTF-8''" + encodedName)
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=3600")
                    .body(resource);

        } catch (IllegalArgumentException e) {
            log.warn("공개 파일 조회 실패: shareKey={}, reason={}", shareKey, e.getMessage());
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(e.getMessage());
        } catch (IllegalStateException e) {
            log.warn("공개 파일 비공개 접근 차단: shareKey={}, reason={}", shareKey, e.getMessage());
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(e.getMessage());
        } catch (Exception e) {
            log.error("공개 파일 서빙 중 예외 발생: shareKey={}, error={}", shareKey, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("파일 처리 중 오류가 발생했습니다.");
        }
    }
}
