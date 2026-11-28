package kr.co.kalpa.pcms.domain.apnode.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FileDownloadDto {
    private String savedPath;
    private String originalName;
    private String contentType;
    private Long fileSize;

    public FileDownloadDto(String savedPath, String originalName, String contentType) {
        this.savedPath = savedPath;
        this.originalName = originalName;
        this.contentType = contentType;
        this.fileSize = null;
    }
}
