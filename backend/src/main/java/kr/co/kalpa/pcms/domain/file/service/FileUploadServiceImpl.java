package kr.co.kalpa.pcms.domain.file.service;
import kr.co.kalpa.pcms.common.dto.PageRequestDto;
import kr.co.kalpa.pcms.common.dto.PageResponseDto;
import kr.co.kalpa.pcms.domain.file.dto.StickerTagCountDto;
import kr.co.kalpa.pcms.common.security.UrlSigner;
import kr.co.kalpa.pcms.domain.file.entity.FileMatch;
import kr.co.kalpa.pcms.domain.file.entity.CmsFile;
import kr.co.kalpa.pcms.domain.file.dto.AttachmentDto;

import kr.co.kalpa.pcms.common.config.FileProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jsoup.Jsoup;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class FileUploadServiceImpl implements FileUploadService {

    private static final Pattern BASE64_IMG_PATTERN =
            Pattern.compile("src=\"(data:([^;\"]+);base64,([^\"]+))\"");

    private final FileProperties fileProperties;
    private final FileMapper fileMapper;
    private final UrlSigner urlSigner;

    @Override
    public ProcessResult processEditorImages(String content) {
        if (content == null || content.isBlank()) {
            return new ProcessResult(content, Collections.emptyList());
        }

        List<Long> fileIds = new ArrayList<>();
        StringBuffer sb = new StringBuffer();
        Matcher matcher = BASE64_IMG_PATTERN.matcher(content);

        while (matcher.find()) {
            String mimeType = matcher.group(2).trim();
            String base64Data = matcher.group(3).replaceAll("\\s+", "");

            String ext = mimeToExt(mimeType);
            String physicalFileName = UUID.randomUUID().toString().replace("-", "") + "." + ext;
            String folderPath = dailyFolderPath();

            try {
                Path dir = Paths.get(fileProperties.getUpload().getEditorImagesDir(), folderPath);
                Files.createDirectories(dir);
                byte[] bytes = Base64.getDecoder().decode(base64Data);
                Files.write(dir.resolve(physicalFileName), bytes);

                CmsFile cmsFile = CmsFile.builder()
                        .savedFolder(folderPath)
                        .orgFileName("editor-image." + ext)
                        .physicalFileName(physicalFileName)
                        .fileSize(bytes.length)
                        .mimeType(mimeType)
                        .build();
                fileMapper.insertFile(cmsFile);
                fileIds.add(cmsFile.getFileId());

                String url = buildImageUrl(folderPath, physicalFileName);
                matcher.appendReplacement(sb, Matcher.quoteReplacement("src=\"" + url + "\""));
                log.debug("editor image saved: {}/{}", folderPath, physicalFileName);
            } catch (IOException e) {
                throw new UncheckedIOException("에디터 이미지 저장 실패: " + physicalFileName, e);
            }
        }
        matcher.appendTail(sb);

        return new ProcessResult(sb.toString(), fileIds);
    }
    @Override
    public String uploadEditorImage(MultipartFile file) {
        String mimeType = file.getContentType();
        String ext = mimeToExt(mimeType != null ? mimeType : "");
        String physicalFileName = UUID.randomUUID().toString().replace("-", "") + "." + ext;
        String folderPath = dailyFolderPath();

        log.info("➡️ [FileUploadService] 추출된 확장자: {}, 물리 파일명: {}", ext, physicalFileName);

        try {
            Path dir = Paths.get(fileProperties.getUpload().getEditorImagesDir(), folderPath);
            Files.createDirectories(dir);
            file.transferTo(dir.resolve(physicalFileName));

            CmsFile cmsFile = CmsFile.builder()
                    .savedFolder(folderPath)
                    .orgFileName("editor-image." + ext)
                    .physicalFileName(physicalFileName)
                    .fileSize(file.getSize())
                    .mimeType(mimeType)
                    .fileCategory("EDITOR")
                    .build();
            fileMapper.insertFile(cmsFile);
            
            String finalUrl = buildImageUrl(folderPath, physicalFileName);
            log.info("✅ [FileUploadService] DB CmsFile 저장 성공, 최종 URL: {}", finalUrl);
            return finalUrl;
        } catch (IOException e) {
            log.error("❌ [FileUploadService] 물리 파일 저장 중 오류 발생!", e);
            throw new UncheckedIOException("에디터 단일 이미지 업로드 실패", e);
        }
    }
    // url 중 /editor-images/ 뒤의 상대경로. uploadEditorImage가 만드는 yyyy/MM/dd/<이름>.<확장자> 형태만 허용한다
    private static final Pattern EDITOR_IMAGE_REL_PATH =
            Pattern.compile("/editor-images/(\\d{4}/\\d{2}/\\d{2}/[0-9A-Za-z_-]+\\.[A-Za-z0-9]+)$");

    @Override
    public void overwriteEditorImage(String url, MultipartFile file) {
        if (!StringUtils.hasText(url) || file == null || file.isEmpty()) {
            throw new IllegalArgumentException("url과 file은 필수입니다.");
        }
        String mimeType = file.getContentType();
        if (mimeType == null || !mimeType.startsWith("image/")) {
            throw new IllegalArgumentException("이미지 파일만 저장할 수 있습니다.");
        }
        String path;
        try {
            path = java.net.URI.create(url.trim()).getPath();
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("잘못된 이미지 주소입니다.");
        }
        Matcher m = EDITOR_IMAGE_REL_PATH.matcher(path == null ? "" : path);
        if (!m.find()) {
            throw new IllegalArgumentException("에디터 이미지 주소가 아닙니다.");
        }
        Path baseDir = Paths.get(fileProperties.getUpload().getEditorImagesDir()).toAbsolutePath().normalize();
        Path target = baseDir.resolve(m.group(1)).normalize();
        if (!target.startsWith(baseDir) || !Files.isRegularFile(target)) {
            throw new IllegalArgumentException("덮어쓸 원본 이미지가 없습니다.");
        }
        try {
            // 같은 폴더의 임시 파일에 먼저 쓰고 교체해, 쓰는 도중 읽히는 반쪽짜리 이미지가 없도록 한다
            Path tmp = Files.createTempFile(target.getParent(), ".overwrite-", ".tmp");
            file.transferTo(tmp);
            Files.move(tmp, target, java.nio.file.StandardCopyOption.REPLACE_EXISTING,
                    java.nio.file.StandardCopyOption.ATOMIC_MOVE);
            log.info("에디터 이미지 덮어쓰기: {} ({} bytes)", target, file.getSize());
        } catch (IOException e) {
            throw new UncheckedIOException("에디터 이미지 덮어쓰기 실패", e);
        }
    }

    @Override
    public RemoteImage fetchRemoteImage(String url) {
        if (!StringUtils.hasText(url) || !url.matches("(?i)^https?://.+")) {
            throw new IllegalArgumentException("http(s) 주소만 가져올 수 있습니다.");
        }
        try {
            // 서버 내부망을 대신 조회하는 통로가 되지 않도록 사설/루프백 주소는 막는다
            String host = java.net.URI.create(url).getHost();
            for (java.net.InetAddress addr : java.net.InetAddress.getAllByName(host)) {
                if (addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress()
                        || addr.isAnyLocalAddress()) {
                    throw new IllegalArgumentException("내부 주소는 가져올 수 없습니다.");
                }
            }
            org.jsoup.Connection.Response response = Jsoup.connect(url)
                    .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36")
                    .header("Accept", "image/avif,image/webp,image/apng,image/*,*/*;q=0.8")
                    .ignoreContentType(true)
                    .maxBodySize(30 * 1024 * 1024)
                    .timeout(10000)
                    .execute();
            String contentType = response.contentType();
            if (contentType == null || !contentType.toLowerCase().startsWith("image/")) {
                throw new IllegalArgumentException("이미지 주소가 아닙니다.");
            }
            return new RemoteImage(response.bodyAsBytes(), contentType);
        } catch (IOException e) {
            throw new UncheckedIOException("이미지 가져오기 실패: " + url, e);
        }
    }

    @Override
    public Long saveAttachment(MultipartFile file) {
        String orgName = StringUtils.hasText(file.getOriginalFilename())
                ? file.getOriginalFilename() : "attachment";
        String ext = StringUtils.getFilenameExtension(orgName);
        String physicalFileName = UUID.randomUUID().toString().replace("-", "") + (ext != null ? "." + ext : "");
        String folderPath = dailyFolderPath();

        try {
            Path dir = Paths.get(fileProperties.getUpload().getAttachFilesDir(), folderPath);
            Files.createDirectories(dir);
            file.transferTo(dir.resolve(physicalFileName));

            CmsFile cmsFile = CmsFile.builder()
                    .savedFolder(folderPath)
                    .orgFileName(orgName)
                    .physicalFileName(physicalFileName)
                    .fileSize(file.getSize())
                    .mimeType(file.getContentType())
                    .fileCategory("ATTACHMENT")
                    .build();
            fileMapper.insertFile(cmsFile);
            log.debug("attachment saved: {}/{}", folderPath, physicalFileName);
            return cmsFile.getFileId();
        } catch (IOException e) {
            throw new UncheckedIOException("첨부파일 저장 실패: " + orgName, e);
        }
    }

    private static final List<String> ALLOWED_MEDIA_EXTENSIONS =
            List.of("mp4", "webm", "ogg", "mp3", "wav", "m4a");

    @Override
    public CmsFile uploadMedia(MultipartFile file) {
        String orgName = StringUtils.hasText(file.getOriginalFilename())
                ? file.getOriginalFilename() : "media";
        String ext = StringUtils.getFilenameExtension(orgName);
        boolean allowedByExt = ext != null && ALLOWED_MEDIA_EXTENSIONS.contains(ext.toLowerCase());
        String mimeType = file.getContentType();
        boolean allowedByMime = mimeType != null
                && (mimeType.startsWith("video/") || mimeType.startsWith("audio/"));
        if (!allowedByExt && !allowedByMime) {
            throw new IllegalArgumentException("지원하지 않는 미디어 형식입니다: " + orgName);
        }

        String physicalFileName = UUID.randomUUID().toString().replace("-", "") + (ext != null ? "." + ext : "");
        String folderPath = dailyFolderPath();

        try {
            Path dir = Paths.get(fileProperties.getUpload().getAttachFilesDir(), folderPath);
            Files.createDirectories(dir);
            file.transferTo(dir.resolve(physicalFileName));

            CmsFile cmsFile = CmsFile.builder()
                    .savedFolder(folderPath)
                    .orgFileName(orgName)
                    .physicalFileName(physicalFileName)
                    .fileSize(file.getSize())
                    .mimeType(mimeType)
                    .fileCategory("MEDIA")
                    .build();
            fileMapper.insertFile(cmsFile);
            log.debug("media saved: {}/{}", folderPath, physicalFileName);
            return cmsFile;
        } catch (IOException e) {
            throw new UncheckedIOException("미디어 파일 저장 실패: " + orgName, e);
        }
    }

    private static final List<String> ALLOWED_STICKER_EXTENSIONS =
            List.of("png", "svg", "webp", "gif", "jpg", "jpeg");

    @Override
    public CmsFile uploadSticker(MultipartFile file, String tag) {
        String orgName = StringUtils.hasText(file.getOriginalFilename())
                ? file.getOriginalFilename() : "sticker";
        String ext = StringUtils.getFilenameExtension(orgName);
        boolean allowedByExt = ext != null && ALLOWED_STICKER_EXTENSIONS.contains(ext.toLowerCase());
        String mimeType = file.getContentType();
        boolean allowedByMime = mimeType != null && (mimeType.startsWith("image/") || mimeType.equals("image/svg+xml"));
        if (!allowedByExt && !allowedByMime) {
            throw new IllegalArgumentException("지원하지 않는 스티커/이미지 형식입니다: " + orgName);
        }

        String physicalFileName = UUID.randomUUID().toString().replace("-", "") + (ext != null ? "." + ext : "");
        String folderPath = dailyFolderPath();

        try {
            Path dir = Paths.get(fileProperties.getUpload().getAttachFilesDir(), folderPath);
            Files.createDirectories(dir);
            file.transferTo(dir.resolve(physicalFileName));

            CmsFile cmsFile = CmsFile.builder()
                    .savedFolder(folderPath)
                    .orgFileName(orgName)
                    .physicalFileName(physicalFileName)
                    .fileSize(file.getSize())
                    .mimeType(mimeType)
                    .fileCategory("STICKER")
                    .tag(normalizeTag(tag))
                    .build();
            fileMapper.insertFile(cmsFile);
            log.debug("sticker saved: {}/{}", folderPath, physicalFileName);
            return cmsFile;
        } catch (IOException e) {
            throw new UncheckedIOException("스티커 파일 저장 실패: " + orgName, e);
        }
    }

    private String normalizeTag(String tag) {
        if (!StringUtils.hasText(tag)) {
            return null;
        }
        Set<String> uniqueTags = Arrays.stream(tag.split(","))
                .map(String::trim)
                .filter(StringUtils::hasText)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        return uniqueTags.isEmpty() ? null : String.join(", ", uniqueTags);
    }

    @Override
    public List<CmsFile> uploadStickers(List<MultipartFile> files, String tag) {
        if (files == null || files.isEmpty()) {
            return Collections.emptyList();
        }
        List<CmsFile> savedList = new ArrayList<>();
        for (MultipartFile file : files) {
            if (file != null && !file.isEmpty()) {
                savedList.add(uploadSticker(file, tag));
            }
        }
        return savedList;
    }

    @Override
    public CmsFile importStickerFromUrl(String imageUrl, String title, String tag) {
        if (!StringUtils.hasText(imageUrl)) {
            throw new IllegalArgumentException("이미지 URL이 비어있습니다.");
        }

        try {
            log.info("외부 스티커 이미지 다운로드 시작: {}", imageUrl);
            org.jsoup.Connection.Response response = Jsoup.connect(imageUrl)
                    .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36")
                    .header("Accept", "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8")
                    .referrer("https://www.bing.com/")
                    .ignoreContentType(true)
                    .maxBodySize(30 * 1024 * 1024)
                    .timeout(10000)
                    .execute();

            byte[] bytes = response.bodyAsBytes();
            if (bytes == null || bytes.length == 0) {
                throw new IllegalArgumentException("다운로드된 이미지 데이터가 비어있습니다.");
            }

            String contentType = response.contentType();
            String ext = guessExtensionFromUrlAndContentType(imageUrl, contentType);

            String safeTitle = StringUtils.hasText(title) ? title.trim().replaceAll("[\\\\/:*?\"<>|]", "_") : "web_sticker";
            if (safeTitle.length() > 50) {
                safeTitle = safeTitle.substring(0, 50);
            }
            String orgFileName = safeTitle + "." + ext;

            String physicalFileName = UUID.randomUUID().toString().replace("-", "") + "." + ext;
            String folderPath = dailyFolderPath();
            Path dir = Paths.get(fileProperties.getUpload().getAttachFilesDir(), folderPath);
            Files.createDirectories(dir);
            Files.write(dir.resolve(physicalFileName), bytes);

            CmsFile cmsFile = CmsFile.builder()
                    .savedFolder(folderPath)
                    .orgFileName(orgFileName)
                    .physicalFileName(physicalFileName)
                    .fileSize((long) bytes.length)
                    .mimeType(contentType != null ? contentType : "image/" + ext)
                    .fileCategory("STICKER")
                    .tag(normalizeTag(tag))
                    .build();
            fileMapper.insertFile(cmsFile);

            log.info("외부 스티커 다운로드 저장 완료: id={}, folder={}/{}, size={}",
                    cmsFile.getFileId(), folderPath, physicalFileName, bytes.length);
            return cmsFile;
        } catch (Exception e) {
            log.error("외부 스티커 다운로드 실패: url={}, error={}", imageUrl, e.getMessage());
            throw new RuntimeException("외부 스티커 이미지를 다운로드하지 못했습니다: " + e.getMessage(), e);
        }
    }

    private String guessExtensionFromUrlAndContentType(String url, String contentType) {
        if (contentType != null) {
            String ct = contentType.toLowerCase();
            if (ct.contains("image/png")) return "png";
            if (ct.contains("image/jpeg") || ct.contains("image/jpg")) return "jpg";
            if (ct.contains("image/webp")) return "webp";
            if (ct.contains("image/gif")) return "gif";
            if (ct.contains("image/svg")) return "svg";
        }
        if (url != null) {
            String lower = url.toLowerCase();
            int q = lower.indexOf('?');
            String path = q > 0 ? lower.substring(0, q) : lower;
            if (path.endsWith(".png")) return "png";
            if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "jpg";
            if (path.endsWith(".webp")) return "webp";
            if (path.endsWith(".gif")) return "gif";
            if (path.endsWith(".svg")) return "svg";
        }
        return "png";
    }

    @Override
    public List<CmsFile> getStickers(String keyword, List<String> tags) {
        return fileMapper.selectStickers(keyword, normalizeStickerTags(tags), null, null);
    }

    @Override
    public PageResponseDto<CmsFile> getStickerPage(String keyword, List<String> tags, PageRequestDto pageRequest) {
        List<String> normalizedTags = normalizeStickerTags(tags);
        List<CmsFile> list = fileMapper.selectStickers(
                keyword, normalizedTags, pageRequest.getSkip(), pageRequest.getSize());
        int total = fileMapper.countStickers(keyword, normalizedTags);
        return PageResponseDto.<CmsFile>withAll()
                .pageRequestDto(pageRequest)
                .dtoList(list)
                .total(total)
                .build();
    }

    @Override
    public List<StickerTagCountDto> getStickerTagCounts() {
        return fileMapper.selectStickerTagCounts();
    }

    private List<String> normalizeStickerTags(List<String> tags) {
        if (tags == null) return List.of();
        return tags.stream()
                .map(String::trim)
                .filter(t -> !t.isEmpty())
                .map(String::toLowerCase)
                .distinct()
                .toList();
    }

    @Override
    public List<String> getStickerTags() {
        return fileMapper.selectDistinctStickerTags();
    }

    @Override
    public void updateStickerTag(Long fileId, String tag) {
        fileMapper.updateFileTag(fileId, normalizeTag(tag));
    }

    @Override
    public void updateStickerTags(List<Long> fileIds, String tag) {
        if (fileIds == null || fileIds.isEmpty()) return;
        fileMapper.updateFilesTag(fileIds, normalizeTag(tag));
    }

    @Override
    public void linkFiles(String tableName, Long targetId, List<Long> fileIds, String fileType) {
        for (Long fileId : fileIds) {
            fileMapper.insertFileMatch(FileMatch.builder()
                    .tableName(tableName)
                    .targetId(targetId)
                    .fileId(fileId)
                    .fileType(fileType)
                    .build());
        }
    }

    @Override
    public List<AttachmentDto> getAttachments(String tableName, Long targetId) {
        List<FileMatch> matches = fileMapper.selectFileMatchByTarget(tableName, targetId, "attachment");
        if (matches.isEmpty()) return List.of();

        List<Long> fileIds = matches.stream().map(FileMatch::getFileId).toList();
        return fileMapper.selectFilesByIds(fileIds).stream()
                .map(f -> AttachmentDto.builder()
                        .fileId(f.getFileId())
                        .orgFileName(f.getOrgFileName())
                        .fileSize(f.getFileSize())
                        .mimeType(f.getMimeType())
                        .signedQuery(urlSigner.signQuery(FileDownloadAccess.signPath(f.getFileId())))
                        .build())
                .toList();
    }

    @Override
    public void deleteAttachments(List<Long> fileIds) {
        if (fileIds == null || fileIds.isEmpty()) return;

        List<CmsFile> files = fileMapper.selectFilesByIds(fileIds);
        fileMapper.deleteFileMatchByFileIds(fileIds);
        fileMapper.deleteFilesByIds(fileIds);

        String attachDir = fileProperties.getUpload().getAttachFilesDir();
        for (CmsFile file : files) {
            Path filePath = Paths.get(attachDir, file.getSavedFolder(), file.getPhysicalFileName());
            try {
                Files.deleteIfExists(filePath);
                log.debug("attachment deleted: {}", filePath);
            } catch (IOException e) {
                log.warn("물리 파일 삭제 실패: {}", filePath, e);
            }
        }
    }

    @Override
    public String uploadEditorImageFromFile(java.io.File file, String mimeType) {
        String ext = mimeToExt(mimeType != null ? mimeType : "");
        String physicalFileName = UUID.randomUUID().toString().replace("-", "") + "." + ext;
        String folderPath = dailyFolderPath();

        try {
            Path dir = Paths.get(fileProperties.getUpload().getEditorImagesDir(), folderPath);
            Files.createDirectories(dir);
            Files.copy(file.toPath(), dir.resolve(physicalFileName));

            CmsFile cmsFile = CmsFile.builder()
                    .savedFolder(folderPath)
                    .orgFileName(file.getName())
                    .physicalFileName(physicalFileName)
                    .fileSize(file.length())
                    .mimeType(mimeType)
                    .fileCategory("EDITOR")
                    .build();
            fileMapper.insertFile(cmsFile);
            return buildImageUrl(folderPath, physicalFileName);
        } catch (IOException e) {
            throw new UncheckedIOException("에디터 이미지(파일) 업로드 실패: " + file.getName(), e);
        }
    }

    private String dailyFolderPath() {
        LocalDate now = LocalDate.now();
        return String.format("%04d/%02d/%02d", now.getYear(), now.getMonthValue(), now.getDayOfMonth());
    }

    private String buildImageUrl(String folderPath, String physicalFileName) {
        String baseUrl = fileProperties.getImage().getBaseUrl();
        if (!baseUrl.endsWith("/")) baseUrl += "/";
        return baseUrl + folderPath + "/" + physicalFileName;
    }

    private String mimeToExt(String mimeType) {
        return switch (mimeType.toLowerCase()) {
            case "image/jpeg" -> "jpg";
            case "image/png"  -> "png";
            case "image/gif"  -> "gif";
            case "image/webp" -> "webp";
            case "image/svg+xml" -> "svg";
            default -> "bin";
        };
    }
}
