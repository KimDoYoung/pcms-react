package kr.co.kalpa.pcms.domain.file.migration;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * base64 에디터 이미지 → 파일/URL 일회성 변환 API.
 * 예) POST /pcms/admin/migrate/editor-images/jangbi?dryRun=true
 */
@Slf4j
@RestController
@RequestMapping("/admin/migrate/editor-images")
@RequiredArgsConstructor
public class EditorImageMigrationController {

    private final EditorImageMigrationService migrationService;

    @PostMapping("/{table}")
    public ResponseEntity<Map<String, Object>> migrate(
            @PathVariable String table,
            @RequestParam(defaultValue = "true") boolean dryRun) {
        if (!EditorImageMigrationService.isSupported(table)) {
            return ResponseEntity.badRequest().body(Map.of("error", "지원하지 않는 테이블: " + table));
        }
        log.info("editor image migration requested: table={}, dryRun={}", table, dryRun);
        return ResponseEntity.ok(migrationService.migrate(table, dryRun));
    }
}
