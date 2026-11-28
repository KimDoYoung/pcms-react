package kr.co.kalpa.pcms.domain.file.migration;

import kr.co.kalpa.pcms.domain.file.service.FileUploadService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 본문 HTML에 base64로 박혀 있는 이미지를 파일로 떼어내고 URL로 치환하는 일회성 마이그레이션.
 * 파일은 실행 중인 서버의 editor-images 디렉터리에 저장되고 URL도 그 서버 기준으로 생성되므로
 * 반드시 운영 서버(jskn)에서 실행해야 한다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EditorImageMigrationService {

    private static final String FILE_TYPE_IMAGE = "editor-image";

    // table_name(file_match) → 본문 컬럼
    private static final Map<String, String> TARGETS = Map.of(
            "jangbi", "spec",
            "posts", "content",
            "diary", "content",
            "movie_review", "content"
    );

    private final EditorImageMigrationMapper migrationMapper;
    private final FileUploadService fileUploadService;
    private final TransactionTemplate transactionTemplate;

    public static boolean isSupported(String table) {
        return TARGETS.containsKey(table);
    }

    /**
     * @param dryRun true면 대상 id 목록만 반환하고 변경하지 않는다.
     */
    public Map<String, Object> migrate(String table, boolean dryRun) {
        String column = TARGETS.get(table);
        if (column == null) throw new IllegalArgumentException("지원하지 않는 테이블: " + table);

        List<Long> ids = migrationMapper.selectIdsWithBase64(table, column);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("table", table);
        result.put("targetIds", ids);
        if (dryRun) {
            result.put("dryRun", true);
            return result;
        }

        List<Long> done = new ArrayList<>();
        List<Map<String, Object>> failed = new ArrayList<>();
        int imageCount = 0;
        // 한 행이 수 MB라 전체를 한 트랜잭션으로 묶지 않고 행 단위로 커밋한다.
        for (Long id : ids) {
            try {
                Integer n = transactionTemplate.execute(status -> migrateRow(table, column, id));
                imageCount += n == null ? 0 : n;
                done.add(id);
            } catch (Exception e) {
                log.error("editor image migration failed: {}#{}", table, id, e);
                failed.add(Map.of("id", id, "error", String.valueOf(e.getMessage())));
            }
        }
        result.put("migratedIds", done);
        result.put("imageCount", imageCount);
        result.put("failed", failed);
        log.info("editor image migration {}: rows={}, images={}, failed={}", table, done.size(), imageCount, failed.size());
        return result;
    }

    private int migrateRow(String table, String column, Long id) {
        String content = migrationMapper.selectContent(table, column, id);
        FileUploadService.ProcessResult r = fileUploadService.processEditorImages(content);
        if (r.fileIds().isEmpty()) return 0;
        migrationMapper.updateContent(table, column, id, r.content());
        fileUploadService.linkFiles(table, id, r.fileIds(), FILE_TYPE_IMAGE);
        return r.fileIds().size();
    }
}
