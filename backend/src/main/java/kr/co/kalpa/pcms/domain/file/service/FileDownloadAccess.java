package kr.co.kalpa.pcms.domain.file.service;

import kr.co.kalpa.pcms.common.security.UrlSigner;
import kr.co.kalpa.pcms.domain.file.entity.CmsFile;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * /files/{id}/download 접근 판정.
 *
 * fileId가 순번이라 공개로 두면 첨부파일 전체를 열거해 받을 수 있다. 그래서
 *  - 스티커/미디어: 본문 HTML(&lt;img&gt;, &lt;video&gt;)에 URL이 영구 저장되므로 공개
 *  - 그 외(첨부파일 등): 로그인 사용자이거나, 서버가 발급한 서명 URL일 때만 허용
 */
@Component
@RequiredArgsConstructor
public class FileDownloadAccess {

    private static final Set<String> PUBLIC_CATEGORIES = Set.of("STICKER", "MEDIA");

    private final UrlSigner urlSigner;

    public static String signPath(Long fileId) {
        return "files/" + fileId;
    }

    public boolean canDownload(CmsFile file, String exp, String sig) {
        if (file.getFileCategory() != null && PUBLIC_CATEGORIES.contains(file.getFileCategory())) return true;
        if (isLoggedIn()) return true;
        return urlSigner.verify(signPath(file.getFileId()), exp, sig);
    }

    private boolean isLoggedIn() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken);
    }
}
