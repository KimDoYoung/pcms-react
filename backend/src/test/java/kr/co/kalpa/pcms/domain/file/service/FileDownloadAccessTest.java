package kr.co.kalpa.pcms.domain.file.service;

import kr.co.kalpa.pcms.common.security.UrlSigner;
import kr.co.kalpa.pcms.domain.file.entity.CmsFile;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class FileDownloadAccessTest {

    private final UrlSigner signer = new UrlSigner("test-secret", 86400);
    private final FileDownloadAccess access = new FileDownloadAccess(signer);

    private CmsFile file(long id, String category) {
        return CmsFile.builder().fileId(id).fileCategory(category).build();
    }

    private String[] signed(long id) {
        String q = signer.signQuery(FileDownloadAccess.signPath(id));
        String exp = q.replaceAll(".*exp=([^&]+).*", "$1");
        String sig = q.replaceAll(".*sig=([^&]+).*", "$1");
        return new String[]{exp, sig};
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void stickerAndMediaArePublic() {
        assertThat(access.canDownload(file(1, "STICKER"), null, null)).isTrue();
        assertThat(access.canDownload(file(2, "MEDIA"), null, null)).isTrue();
    }

    @Test
    void attachmentNeedsLoginOrSignature() {
        assertThat(access.canDownload(file(3, "ATTACHMENT"), null, null)).isFalse();
        assertThat(access.canDownload(file(3, null), null, null)).isFalse();

        String[] s = signed(3);
        assertThat(access.canDownload(file(3, "ATTACHMENT"), s[0], s[1])).isTrue();
        // 다른 파일 id에 같은 서명 재사용 불가
        assertThat(access.canDownload(file(4, "ATTACHMENT"), s[0], s[1])).isFalse();
    }

    @Test
    void anonymousTokenIsNotLogin() {
        SecurityContextHolder.getContext().setAuthentication(
                new AnonymousAuthenticationToken("k", "anonymousUser", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS")));
        assertThat(access.canDownload(file(3, "ATTACHMENT"), null, null)).isFalse();
    }

    @Test
    void loggedInUserCanDownload() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("admin", null, List.of()));
        assertThat(access.canDownload(file(3, "ATTACHMENT"), null, null)).isTrue();
    }
}
