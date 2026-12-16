package kr.co.kalpa.pcms.domain.apnode.service;

import kr.co.kalpa.pcms.common.config.FileProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class AviewTempCleanerTest {

    private static final String UUID_A = "0123456789abcdef0123456789abcdef";
    private static final String UUID_B = "fedcba9876543210fedcba9876543210";

    @TempDir
    Path temp;

    private AviewTempCleaner cleaner;

    @BeforeEach
    void setUp() {
        FileProperties props = new FileProperties();
        props.setTempDir(temp.toString());
        cleaner = new AviewTempCleaner(props);
    }

    private Path create(Path path, int hoursAgo) throws IOException {
        Files.createDirectories(path.getParent());
        Files.writeString(path, "x");
        Files.setLastModifiedTime(path, FileTime.from(Instant.now().minus(Duration.ofHours(hoursAgo))));
        return path;
    }

    @Test
    void deletesOnlyOldCopies() throws IOException {
        Path old = create(temp.resolve("aview/" + UUID_A + ".docx"), 25);
        Path recent = create(temp.resolve("aview/" + UUID_B + ".docx"), 23);
        Path otherName = create(temp.resolve("aview/keep.docx"), 100);
        Path subFolder = create(temp.resolve("aview/sub/" + UUID_A + ".docx"), 100);
        Path outside = create(temp.resolve(UUID_A + ".docx"), 100);

        cleaner.clean();

        assertThat(old).doesNotExist();
        assertThat(recent).exists();
        assertThat(otherName).exists();
        assertThat(subFolder).exists();
        assertThat(outside).exists();
    }

    @Test
    void ignoresMissingFolder() {
        assertThat(cleaner.deleteOlderThan(Instant.now())).isZero();
    }
}
