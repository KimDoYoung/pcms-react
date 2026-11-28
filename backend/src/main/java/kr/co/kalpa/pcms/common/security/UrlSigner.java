package kr.co.kalpa.pcms.common.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Base64;

/**
 * Authorization 헤더를 보낼 수 없는 리소스 요청(&lt;img src&gt;, 링크 열기)용 서명 URL 생성/검증.
 *
 * 사용법:
 *   String url = baseUrl + path + "?" + urlSigner.signQuery(path);   // 응답 DTO에 넣을 때
 *   urlSigner.verify(path, exp, sig);                                  // 리소스 서빙 전에
 *
 * 만료 시각은 1시간 단위로 올림해서, 같은 파일은 한 시간 동안 같은 URL이 나가도록 한다 (브라우저 캐시 유지).
 */
@Component
public class UrlSigner {

    private static final long WINDOW_SECONDS = 3600;

    private final byte[] key;
    private final long ttlSeconds;

    public UrlSigner(
            @Value("${pcms.url-sign.secret:${jwt.secret}}") String secret,
            @Value("${pcms.url-sign.ttl-seconds:86400}") long ttlSeconds) {
        // JWT 서명 키를 그대로 쓰지 않도록 용도 접두어를 붙여 분리
        this.key = ("url-sign:" + secret).getBytes(StandardCharsets.UTF_8);
        this.ttlSeconds = ttlSeconds;
    }

    public String signQuery(String path) {
        long now = System.currentTimeMillis() / 1000;
        long exp = ((now + ttlSeconds) / WINDOW_SECONDS + 1) * WINDOW_SECONDS;
        return "exp=" + exp + "&sig=" + sign(path, exp);
    }

    public boolean verify(String path, String exp, String sig) {
        if (path == null || exp == null || sig == null) return false;
        long expSec;
        try {
            expSec = Long.parseLong(exp);
        } catch (NumberFormatException e) {
            return false;
        }
        if (expSec < System.currentTimeMillis() / 1000) return false;
        return MessageDigest.isEqual(
                sign(path, expSec).getBytes(StandardCharsets.US_ASCII),
                sig.getBytes(StandardCharsets.US_ASCII));
    }

    private String sign(String path, long exp) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            byte[] raw = mac.doFinal((path + "|" + exp).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("URL 서명 실패", e);
        }
    }
}
