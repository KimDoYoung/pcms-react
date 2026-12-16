package kr.co.kalpa.pcms.domain.apnode.service;

import kr.co.kalpa.pcms.common.config.FileProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/**
 * AView로 볼 때 {@code temp/aview}에 만든 복사본을 지운다.
 * 로그인 없이 열리는 경로라 오래 남겨 두지 않는다. 원본은 apnodes에 있으므로 지워도 다시 열 수 있다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AviewTempCleaner {

    static final String AVIEW_DIR = "aview";

    // 열어 둔 AView 탭을 새로고침하면 파일을 다시 받아 가므로 하루는 남겨 둔다.
    private static final Duration MAX_AGE = Duration.ofHours(24);

    // getAviewUrl이 만드는 이름(하이픈 없는 UUID + 확장자)만 지운다.
    private static final Pattern COPY_NAME = Pattern.compile("[0-9a-f]{32}(\\..*)?");

    private final FileProperties fileProperties;

    @Scheduled(initialDelay = 1, fixedDelay = 60, timeUnit = TimeUnit.MINUTES)
    public void clean() {
        int deleted = deleteOlderThan(Instant.now().minus(MAX_AGE));
        if (deleted > 0) log.info("AView 임시 파일 {}개 삭제", deleted);
    }

    int deleteOlderThan(Instant limit) {
        Path dir = Paths.get(fileProperties.getTempDir(), AVIEW_DIR);
        if (!Files.isDirectory(dir)) return 0;

        int deleted = 0;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(dir)) {
            for (Path file : files) {
                if (!COPY_NAME.matcher(file.getFileName().toString()).matches()) continue;
                try {
                    if (Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)
                            && Files.getLastModifiedTime(file).toInstant().isBefore(limit)
                            && Files.deleteIfExists(file)) {
                        deleted++;
                    }
                } catch (IOException e) {
                    // 하나가 실패해도 나머지는 계속 지운다.
                    log.warn("AView 임시 파일 삭제 실패: {}", file, e);
                }
            }
        } catch (IOException e) {
            log.warn("AView 임시 폴더를 읽지 못했습니다: {}", dir, e);
        }
        return deleted;
    }
}
