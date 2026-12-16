package kr.co.kalpa.pcms.domain.apnode.service;
import kr.co.kalpa.pcms.domain.apnode.dto.ApNodeDto;
import kr.co.kalpa.pcms.domain.apnode.dto.DirectoryCreateDto;
import kr.co.kalpa.pcms.domain.apnode.dto.FileDownloadDto;
import kr.co.kalpa.pcms.domain.apnode.dto.LinkCreateDto;
import kr.co.kalpa.pcms.domain.apnode.dto.NodeMoveDto;
import kr.co.kalpa.pcms.domain.apnode.dto.NodeRenameDto;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

public interface ApNodeService {
    List<ApNodeDto> listRoots();
    List<ApNodeDto> listChildren(String parentId);
    List<ApNodeDto> getPath(String id);
    ApNodeDto getNode(String id);

    /** folderId 아래(하위 폴더 포함)에서 이름으로 찾는다. folderId가 null이면 전체. 최대 100건. */
    List<ApNodeDto> searchNodes(String keyword, String folderId);

    ApNodeDto createDirectory(DirectoryCreateDto dto);
    ApNodeDto uploadFile(String parentId, MultipartFile file) throws IOException;
    ApNodeDto createLink(LinkCreateDto dto);

    ApNodeDto rename(String id, NodeRenameDto dto);
    ApNodeDto move(String id, NodeMoveDto dto);
    void delete(String id);

    FileDownloadDto getFileForDownload(String id);
    List<FileDownloadDto> getFilesForDownload(List<String> ids);

    String getAviewUrl(String id);

    ApNodeDto updatePublicStatus(String id, boolean isPublic);
    ApNodeDto regenerateShareKey(String id);
    FileDownloadDto getFileByShareKey(String shareKey);
}
