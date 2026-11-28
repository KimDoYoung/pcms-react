package kr.co.kalpa.pcms.common.security;

import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class UrlSignerTest {

    private final UrlSigner signer = new UrlSigner("test-secret", 86400);

    private Map<String, String> parse(String query) {
        Map<String, String> m = new HashMap<>();
        for (String kv : query.split("&")) {
            String[] p = kv.split("=", 2);
            m.put(p[0], p[1]);
        }
        return m;
    }

    @Test
    void verifiesOwnSignature() {
        Map<String, String> q = parse(signer.signQuery("2026/07/11/abc.jpg"));
        assertThat(signer.verify("2026/07/11/abc.jpg", q.get("exp"), q.get("sig"))).isTrue();
    }

    @Test
    void rejectsOtherPathTamperedExpOrMissing() {
        Map<String, String> q = parse(signer.signQuery("2026/07/11/abc.jpg"));
        assertThat(signer.verify("2026/07/11/other.jpg", q.get("exp"), q.get("sig"))).isFalse();
        assertThat(signer.verify("2026/07/11/abc.jpg", String.valueOf(Long.parseLong(q.get("exp")) + 3600), q.get("sig"))).isFalse();
        assertThat(signer.verify("2026/07/11/abc.jpg", null, null)).isFalse();
        assertThat(signer.verify("2026/07/11/abc.jpg", "x", q.get("sig"))).isFalse();
    }

    @Test
    void rejectsExpiredAndOtherKey() {
        UrlSigner expired = new UrlSigner("test-secret", -7200);
        Map<String, String> q = parse(expired.signQuery("a.jpg"));
        assertThat(signer.verify("a.jpg", q.get("exp"), q.get("sig"))).isFalse();

        Map<String, String> q2 = parse(new UrlSigner("other-secret", 86400).signQuery("a.jpg"));
        assertThat(signer.verify("a.jpg", q2.get("exp"), q2.get("sig"))).isFalse();
    }

    @Test
    void sameUrlWithinWindowForBrowserCache() {
        assertThat(signer.signQuery("a.jpg")).isEqualTo(signer.signQuery("a.jpg"));
    }
}
