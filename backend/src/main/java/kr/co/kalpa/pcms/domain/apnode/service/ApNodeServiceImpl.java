package kr.co.kalpa.pcms.domain.apnode.service;
import kr.co.kalpa.pcms.common.security.UrlSigner;
import kr.co.kalpa.pcms.domain.apnode.entity.ApNode;
import kr.co.kalpa.pcms.domain.apnode.entity.ApFile;
import kr.co.kalpa.pcms.domain.apnode.dto.ApNodeDto;
import kr.co.kalpa.pcms.domain.apnode.dto.DirectoryCreateDto;
import kr.co.kalpa.pcms.domain.apnode.dto.FileDownloadDto;
import kr.co.kalpa.pcms.domain.apnode.dto.LinkCreateDto;
import kr.co.kalpa.pcms.domain.apnode.dto.NodeMoveDto;
import kr.co.kalpa.pcms.domain.apnode.dto.NodeRenameDto;


import kr.co.kalpa.pcms.common.config.FileProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class ApNodeServiceImpl implements ApNodeService {

    private final ApNodeMapper apNodeMapper;
    private final ApFileMapper apFileMapper;
    private final FileProperties fileProperties;
    private final UrlSigner urlSigner;

    @Value("${apnode.file.base-dir}")
    private String apnodeBaseDir;

    @Value("${apnode.file.base-url}")
    private String apnodeBaseUrl;

    @Value("${aview.url}")
    private String aviewUrl;

    @Override
    @Transactional(readOnly = true)
    public List<ApNodeDto> listRoots() {
        return apNodeMapper.selectRoots().stream()
                .map(this::resolveNodeDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ApNodeDto> searchNodes(String keyword, String folderId) {
        return apNodeMapper.searchByName(keyword, folderId).stream()
                .map(node -> {
                    ApNodeDto dto = resolveNodeDto(node);
                    List<ApNode> ancestors = apNodeMapper.selectAncestors(node.getId());
                    String pathStr = ancestors.stream()
                            .map(ApNode::getName)
                            .collect(Collectors.joining(" / "));
                    dto.setPathStr(pathStr);
                    dto.setPathNodes(ancestors.stream()
                            .filter(a -> !a.getId().equals(node.getId()))
                            .map(a -> new ApNodeDto.PathItem(a.getId(), a.getName()))
                            .collect(Collectors.toList()));
                    return dto;
                })
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ApNodeDto> listChildren(String parentId) {
        return apNodeMapper.selectChildren(parentId).stream()
                .map(this::resolveNodeDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ApNodeDto> getPath(String id) {
        return apNodeMapper.selectAncestors(id).stream()
                .map(this::toBaseDto)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public ApNodeDto getNode(String id) {
        ApNode node = findNode(id);
        return resolveNodeDto(node);
    }

    @Override
    public ApNodeDto createDirectory(DirectoryCreateDto dto) {
        String[] pathSegments = dto.getName().split("/");
        String currentParentId = dto.getParentId();
        ApNode lastNode = null;

        for (String segmentName : pathSegments) {
            String name = segmentName.trim();
            if (name.isEmpty()) continue;

            // 이미 존재하는지 확인 (중복 생성 방지)
            Optional<ApNode> existing = apNodeMapper.selectByNameAndParent(name, currentParentId);
            if (existing.isPresent()) {
                lastNode = existing.get();
                ensureDirectory(lastNode);
            } else {
                int depth = 0;
                if (currentParentId != null) {
                    ApNode parent = findNode(currentParentId);
                    ensureDirectory(parent);
                    depth = parent.getDepth() + 1;
                }

                lastNode = ApNode.builder()
                        .id(UUID.randomUUID().toString())
                        .nodeType("D")
                        .parentId(currentParentId)
                        .name(name)
                        .depth(depth)
                        .build();
                apNodeMapper.insertNode(lastNode);

                if (currentParentId != null) {
                    apNodeMapper.incrementChildCount(currentParentId);
                }
            }
            currentParentId = lastNode.getId();
        }

        if (lastNode == null) {
            throw new IllegalArgumentException("유효하지 않은 폴더 이름입니다.");
        }

        return toBaseDto(lastNode);
    }

    @Override
    public ApNodeDto uploadFile(String parentId, MultipartFile file) throws IOException {
        int depth = 0;
        if (parentId != null) {
            ApNode parent = findNode(parentId);
            ensureDirectory(parent);
            depth = parent.getDepth() + 1;
        }

        // 디스크에 쓰기 전에 이름을 확정해야 DB insert 실패로 고아 파일이 남지 않는다
        String originalName = resolveUniqueName(parentId, file.getOriginalFilename());

        LocalDate today = LocalDate.now();
        String datePath = String.format("%d/%02d/%02d", today.getYear(), today.getMonthValue(), today.getDayOfMonth());
        Path saveDir = Paths.get(apnodeBaseDir, datePath);
        Files.createDirectories(saveDir);

        String ext = getExtension(originalName);
        String physicalName = UUID.randomUUID().toString().replace("-", "") + (ext.isEmpty() ? "" : ext);
        Path savePath = saveDir.resolve(physicalName);
        Files.copy(file.getInputStream(), savePath, StandardCopyOption.REPLACE_EXISTING);

        String sha256 = computeSha256(savePath);
        String relativePath = datePath + "/" + physicalName;

        Integer width = null;
        Integer height = null;
        String thumbnailPath = null;
        String uploadedContentType = file.getContentType();
        if (uploadedContentType != null && uploadedContentType.startsWith("image/")) {
            try {
                BufferedImage img = ImageIO.read(savePath.toFile());
                if (img != null) {
                    width = img.getWidth();
                    height = img.getHeight();

                    // 썸네일 생성 (최대 200x200)
                    int thumbWidth = 200;
                    int thumbHeight = 200;
                    double ratio = Math.min((double) thumbWidth / width, (double) thumbHeight / height);
                    if (ratio < 1.0) {
                        thumbWidth = (int) (width * ratio);
                        thumbHeight = (int) (height * ratio);
                    } else {
                        thumbWidth = width;
                        thumbHeight = height;
                    }

                    // 투명도를 유지하기 위해 TYPE_INT_ARGB 사용
                    BufferedImage thumb = new BufferedImage(thumbWidth, thumbHeight, BufferedImage.TYPE_INT_ARGB);
                    java.awt.Graphics2D g2d = thumb.createGraphics();
                    g2d.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION, java.awt.RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                    g2d.setRenderingHint(java.awt.RenderingHints.KEY_ANTIALIASING, java.awt.RenderingHints.VALUE_ANTIALIAS_ON);
                    g2d.drawImage(img, 0, 0, thumbWidth, thumbHeight, null);
                    g2d.dispose();

                    String thumbPhysicalName = "thumb_" + physicalName;
                    Path thumbSavePath = saveDir.resolve(thumbPhysicalName);
                    
                    // 확장자 결정 (기본값 png)
                    String extName = getExtension(originalName).replace(".", "").toLowerCase();
                    if (extName.isEmpty()) extName = "png";
                    
                    boolean success = javax.imageio.ImageIO.write(thumb, extName, thumbSavePath.toFile());
                    if (success) {
                        thumbnailPath = datePath + "/" + thumbPhysicalName;
                        log.info("썸네일 생성 완료: {}", thumbnailPath);
                    } else {
                        log.warn("썸네일 생성 실패 (지원되지 않는 포맷): {}", extName);
                    }
                }
            } catch (Exception e) {
                log.error("이미지 처리 중 예외 발생: {}", savePath, e);
            }
        }

        String nodeId = UUID.randomUUID().toString();
        ApNode node = ApNode.builder()
                .id(nodeId)
                .nodeType("F")
                .parentId(parentId)
                .name(originalName)
                .depth(depth)
                .build();
        apNodeMapper.insertNode(node);
        // 파일 노드 자신의 total_size = 파일 크기
        apNodeMapper.updateNodeTotalSize(nodeId, file.getSize());

        ApFile apFile = ApFile.builder()
                .nodeId(nodeId)
                .savedPath(relativePath)
                .originalName(originalName)
                .fileSize(file.getSize())
                .contentType(file.getContentType())
                .sha256Hash(sha256)
                .width(width)
                .height(height)
                .thumbnailPath(thumbnailPath)
                .build();
        apFileMapper.insertFile(apFile);

        if (parentId != null) {
            apNodeMapper.incrementChildCount(parentId);
            propagateTotalSize(parentId, file.getSize());
        }

        return resolveNodeDto(apNodeMapper.selectById(nodeId).orElseThrow());
    }

    @Override
    public ApNodeDto createLink(LinkCreateDto dto) {
        ApNode target = findNode(dto.getTargetId());
        if (target.isDeleted()) {
            throw new IllegalStateException("삭제된 노드에는 링크를 만들 수 없습니다.");
        }
        if ("L".equals(target.getNodeType())) {
            throw new IllegalStateException("링크의 링크는 만들 수 없습니다.");
        }

        int depth = 0;
        if (dto.getParentId() != null) {
            ApNode parent = findNode(dto.getParentId());
            ensureDirectory(parent);
            depth = parent.getDepth() + 1;
        }

        ApNode node = ApNode.builder()
                .id(UUID.randomUUID().toString())
                .nodeType("L")
                .parentId(dto.getParentId())
                .name(dto.getName())
                .depth(depth)
                .linkTargetId(dto.getTargetId())
                .build();
        apNodeMapper.insertNode(node);

        if (dto.getParentId() != null) {
            apNodeMapper.incrementChildCount(dto.getParentId());
        }

        return resolveNodeDto(apNodeMapper.selectById(node.getId()).orElseThrow());
    }

    @Override
    public ApNodeDto rename(String id, NodeRenameDto dto) {
        findNode(id);
        apNodeMapper.updateName(id, dto.getName());
        return resolveNodeDto(apNodeMapper.selectById(id).orElseThrow());
    }

    @Override
    public ApNodeDto move(String id, NodeMoveDto dto) {
        ApNode node = findNode(id);
        String oldParentId = node.getParentId();
        String newParentId = dto.getTargetParentId();

        int newDepth = 0;
        if (newParentId != null) {
            ApNode newParent = findNode(newParentId);
            ensureDirectory(newParent);
            newDepth = newParent.getDepth() + 1;
        }

        apNodeMapper.updateParent(id, newParentId, newDepth);

        if (oldParentId != null) {
            apNodeMapper.decrementChildCount(oldParentId);
            if ("F".equals(node.getNodeType())) {
                apFileMapper.selectByNodeId(id).ifPresent(f ->
                        propagateTotalSize(oldParentId, -f.getFileSize()));
            }
        }

        if (newParentId != null) {
            apNodeMapper.incrementChildCount(newParentId);
            if ("F".equals(node.getNodeType())) {
                apFileMapper.selectByNodeId(id).ifPresent(f ->
                        propagateTotalSize(newParentId, f.getFileSize()));
            }
        }

        return resolveNodeDto(apNodeMapper.selectById(id).orElseThrow());
    }

    @Override
    public void delete(String id) {
        ApNode node = findNode(id);

        // 하위 노드들 모두 소프트 삭제
        if ("D".equals(node.getNodeType())) {
            apNodeMapper.softDeleteDescendants(id);
        }

        apNodeMapper.softDelete(id);

        if (node.getParentId() != null) {
            apNodeMapper.decrementChildCount(node.getParentId());
            if ("F".equals(node.getNodeType())) {
                apFileMapper.selectByNodeId(id).ifPresent(f ->
                        propagateTotalSize(node.getParentId(), -f.getFileSize()));
            } else if ("D".equals(node.getNodeType())) {
                // 디렉토리 삭제 시 해당 디렉토리의 total_size만큼 부모들의 total_size 차감
                propagateTotalSize(node.getParentId(), -node.getTotalSize());
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public FileDownloadDto getFileForDownload(String id) {
        ApNode node = findNode(id);

        if ("L".equals(node.getNodeType())) {
            if (node.getLinkTargetId() == null) {
                throw new IllegalStateException("링크 대상이 없습니다.");
            }
            node = apNodeMapper.selectById(node.getLinkTargetId())
                    .orElseThrow(() -> new RuntimeException("링크 대상을 찾을 수 없습니다."));
            if (node.isDeleted()) {
                throw new IllegalStateException("링크 대상이 삭제되었습니다.");
            }
        }

        if (!"F".equals(node.getNodeType())) {
            throw new IllegalStateException("파일 노드가 아닙니다.");
        }

        ApFile apFile = apFileMapper.selectByNodeId(node.getId())
                .orElseThrow(() -> new RuntimeException("파일 정보를 찾을 수 없습니다."));

        return new FileDownloadDto(apFile.getSavedPath(), apFile.getOriginalName(), apFile.getContentType());
    }

    @Override
    @Transactional(readOnly = true)
    public List<FileDownloadDto> getFilesForDownload(List<String> ids) {
        List<FileDownloadDto> result = new ArrayList<>();
        for (String id : ids) {
            try {
                result.add(getFileForDownload(id));
            } catch (Exception e) {
                log.error("Skipping node {} for zip download: {}", id, e.getMessage(), e);
            }
        }
        return result;
    }

    @Override
    public String getAviewUrl(String id) {
        FileDownloadDto info = getFileForDownload(id);
        Path sourcePath = Paths.get(apnodeBaseDir, info.getSavedPath());

        String tempDirStr = fileProperties.getTempDir();
        Path targetDir = Paths.get(tempDirStr, AviewTempCleaner.AVIEW_DIR);
        try {
            Files.createDirectories(targetDir);
            String ext = getExtension(info.getOriginalName());
            String physicalName = UUID.randomUUID().toString().replace("-", "") + (ext.isEmpty() ? "" : ext);
            Path targetPath = targetDir.resolve(physicalName);
            Files.copy(sourcePath, targetPath, StandardCopyOption.REPLACE_EXISTING);

            String tempBaseUrl = apnodeBaseUrl.replace("/apnodes/", "/temp/");
            String publicUrl = tempBaseUrl + "aview/" + physicalName;

            String encodedUrl = URLEncoder.encode(publicUrl, StandardCharsets.UTF_8);
            String encodedName = URLEncoder.encode(info.getOriginalName(), StandardCharsets.UTF_8);

            return String.format("%s?url=%s&onm=%s", aviewUrl, encodedUrl, encodedName);
        } catch (IOException e) {
            log.error("AView 연동을 위한 파일 복사 실패", e);
            throw new RuntimeException("파일 보기 준비 중 오류가 발생했습니다.");
        }
    }

    @Override
    @Transactional
    public ApNodeDto updatePublicStatus(String id, boolean isPublic) {
        ApNode node = findNode(id);
        String shareKey = node.getShareKey();
        if (isPublic && (shareKey == null || shareKey.isBlank())) {
            shareKey = generateShareKey();
        }
        apNodeMapper.updatePublicStatus(id, isPublic, shareKey);
        return resolveNodeDto(findNode(id));
    }

    @Override
    @Transactional
    public ApNodeDto regenerateShareKey(String id) {
        ApNode node = findNode(id);
        String newKey = generateShareKey();
        apNodeMapper.updatePublicStatus(id, true, newKey);
        return resolveNodeDto(findNode(id));
    }

    @Override
    @Transactional
    public FileDownloadDto getFileByShareKey(String shareKey) {
        ApNode node = apNodeMapper.selectByShareKey(shareKey)
                .orElseThrow(() -> new IllegalArgumentException("공개된 파일을 찾을 수 없습니다: " + shareKey));

        if (!node.isPublic()) {
            throw new IllegalStateException("해당 파일은 비공개 상태입니다.");
        }

        apNodeMapper.incrementPublicViewCount(node.getId());

        final String targetNodeId = ("L".equals(node.getNodeType()) && node.getLinkTargetId() != null)
                ? node.getLinkTargetId()
                : node.getId();

        ApFile apFile = apFileMapper.selectByNodeId(targetNodeId)
                .orElseThrow(() -> new IllegalArgumentException("파일 정보를 찾을 수 없습니다: " + targetNodeId));

        return FileDownloadDto.builder()
                .savedPath(apFile.getSavedPath())
                .originalName(apFile.getOriginalName())
                .contentType(apFile.getContentType())
                .fileSize(apFile.getFileSize())
                .build();
    }

    private String generateShareKey() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    }

    private String buildPublicUrl(String shareKey, String filename) {
        String base = apnodeBaseUrl.replace("/apnodes/", "/public/files/");
        if (!base.endsWith("/")) {
            base += "/";
        }
        String encodedName = URLEncoder.encode(filename, StandardCharsets.UTF_8).replace("+", "%20");
        return base + shareKey + "/" + encodedName;
    }

    /**
     * startId 노드부터 루트까지 조상 전체에 delta를 전파한다.
     */
    private void propagateTotalSize(String startId, long delta) {
        List<ApNode> ancestors = apNodeMapper.selectAncestors(startId);
        if (ancestors.isEmpty()) return;
        String ids = "{" + ancestors.stream()
                .map(ApNode::getId)
                .collect(java.util.stream.Collectors.joining(",")) + "}";
        apNodeMapper.updateTotalSizeForAncestors(ids, delta);
    }

    private ApNode findNode(String id) {
        return apNodeMapper.selectById(id)
                .orElseThrow(() -> new RuntimeException("노드를 찾을 수 없습니다: " + id));
    }

    private void ensureDirectory(ApNode node) {
        if (!"D".equals(node.getNodeType())) {
            throw new IllegalStateException("디렉토리가 아닙니다: " + node.getName());
        }
    }

    private ApNodeDto resolveNodeDto(ApNode node) {
        ApNodeDto dto = toBaseDto(node);

        if ("F".equals(node.getNodeType())) {
            apFileMapper.selectByNodeId(node.getId()).ifPresent(f -> applyFileInfo(dto, f));
        } else if ("L".equals(node.getNodeType()) && node.getLinkTargetId() != null) {
            apNodeMapper.selectById(node.getLinkTargetId()).ifPresentOrElse(
                    target -> {
                        if (target.isDeleted()) {
                            dto.setBrokenLink(true);
                        } else {
                            apFileMapper.selectByNodeId(target.getId())
                                    .ifPresent(f -> applyFileInfo(dto, f));
                        }
                    },
                    () -> dto.setBrokenLink(true)
            );
        }
        return dto;
    }

    private ApNodeDto toBaseDto(ApNode node) {
        return ApNodeDto.builder()
                .id(node.getId())
                .nodeType(node.getNodeType())
                .parentId(node.getParentId())
                .name(node.getName())
                .depth(node.getDepth())
                .createDt(node.getCreateDt())
                .modifyDt(node.getModifyDt())
                .childCount(node.getChildCount())
                .totalSize(node.getTotalSize())
                .linkTargetId(node.getLinkTargetId())
                .isPublic(node.isPublic())
                .shareKey(node.getShareKey())
                .publicViewCount(node.getPublicViewCount())
                .publicUrl(node.isPublic() && node.getShareKey() != null ? buildPublicUrl(node.getShareKey(), node.getName()) : null)
                .build();
    }

    private void applyFileInfo(ApNodeDto dto, ApFile f) {
        dto.setOriginalName(f.getOriginalName());
        dto.setFileSize(f.getFileSize());
        dto.setContentType(f.getContentType());
        dto.setWidth(f.getWidth());
        dto.setHeight(f.getHeight());
        dto.setFileUrl(signedUrl(f.getSavedPath()));
        if (f.getThumbnailPath() != null) {
            dto.setThumbnailUrl(signedUrl(f.getThumbnailPath()));
        }
    }

    private String signedUrl(String path) {
        return apnodeBaseUrl + path + "?" + urlSigner.signQuery(path);
    }

    /** 같은 부모 아래 이름이 겹치면 "이름 (1).ext", "이름 (2).ext" ... 처럼 비어 있는 이름을 찾는다. */
    private String resolveUniqueName(String parentId, String name) {
        if (apNodeMapper.selectByNameAndParent(name, parentId).isEmpty()) return name;

        int dot = name.lastIndexOf('.');
        boolean hasExt = dot > 0 && dot < name.length() - 1;
        String base = hasExt ? name.substring(0, dot) : name;
        String ext = hasExt ? name.substring(dot) : "";

        for (int i = 1; ; i++) {
            String candidate = base + " (" + i + ")" + ext;
            if (apNodeMapper.selectByNameAndParent(candidate, parentId).isEmpty()) return candidate;
        }
    }

    private String getExtension(String filename) {
        if (filename == null) return "";
        int idx = filename.lastIndexOf('.');
        return idx >= 0 ? filename.substring(idx) : "";
    }

    private String computeSha256(Path path) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream is = Files.newInputStream(path)) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = is.read(buf)) > 0) digest.update(buf, 0, n);
            }
            byte[] hash = digest.digest();
            StringBuilder hex = new StringBuilder();
            for (byte b : hash) hex.append(String.format("%02x", b));
            return hex.toString();
        } catch (NoSuchAlgorithmException | IOException e) {
            log.warn("SHA-256 계산 실패: {}", path);
            return null;
        }
    }
}
