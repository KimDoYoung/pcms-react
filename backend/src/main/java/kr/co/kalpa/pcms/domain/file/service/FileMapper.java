package kr.co.kalpa.pcms.domain.file.service;
import kr.co.kalpa.pcms.domain.file.entity.CmsFile;
import kr.co.kalpa.pcms.domain.file.entity.FileMatch;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import kr.co.kalpa.pcms.domain.file.dto.StickerTagCountDto;

import java.util.List;

@Mapper
public interface FileMapper {
    void insertFile(CmsFile file);
    void insertFileMatch(FileMatch fileMatch);
    List<FileMatch> selectFileMatchByTarget(
            @Param("tableName") String tableName,
            @Param("targetId") Long targetId,
            @Param("fileType") String fileType
    );
    List<CmsFile> selectFilesByIds(@Param("fileIds") List<Long> fileIds);
    CmsFile selectFileById(@Param("fileId") Long fileId);
    List<CmsFile> selectFilesByMimePrefix(@Param("mimePrefix") String mimePrefix);
    List<CmsFile> selectStickers(
            @Param("keyword") String keyword,
            @Param("tags") List<String> tags,
            @Param("offset") Integer offset,
            @Param("limit") Integer limit
    );
    int countStickers(@Param("keyword") String keyword, @Param("tags") List<String> tags);
    List<StickerTagCountDto> selectStickerTagCounts();
    List<String> selectDistinctStickerTags();
    void deleteFileMatchByTarget(
            @Param("tableName") String tableName,
            @Param("targetId") Long targetId,
            @Param("fileType") String fileType
    );
    void deleteFileMatchByFileIds(@Param("fileIds") List<Long> fileIds);
    void deleteFilesByIds(@Param("fileIds") List<Long> fileIds);
    void updateOrgFileName(@Param("fileId") Long fileId, @Param("orgFileName") String orgFileName);
    void updateFileTag(@Param("fileId") Long fileId, @Param("tag") String tag);
    void updateFilesTag(@Param("fileIds") List<Long> fileIds, @Param("tag") String tag);
}
