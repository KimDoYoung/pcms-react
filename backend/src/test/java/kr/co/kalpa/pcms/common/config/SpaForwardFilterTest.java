package kr.co.kalpa.pcms.common.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

class SpaForwardFilterTest {

    private static final String BROWSER_ACCEPT = "text/html,application/xhtml+xml,*/*;q=0.8";

    private MockHttpServletRequest req(String method, String uri, String accept) {
        MockHttpServletRequest r = new MockHttpServletRequest(method, "/pcms" + uri);
        r.setContextPath("/pcms");
        if (accept != null) r.addHeader("Accept", accept);
        return r;
    }

    private String run(MockHttpServletRequest r) throws Exception {
        MockHttpServletResponse res = new MockHttpServletResponse();
        new SpaForwardFilter().doFilter(r, res, new MockFilterChain());
        return res.getForwardedUrl();
    }

    @Test
    void forwardsBrowserNavigationToSpaRoutes() throws Exception {
        assertThat(run(req("GET", "/", BROWSER_ACCEPT))).isEqualTo("/index.html");
        assertThat(run(req("GET", "/jangbi", BROWSER_ACCEPT))).isEqualTo("/index.html");
        assertThat(run(req("GET", "/jangbi/269", BROWSER_ACCEPT))).isEqualTo("/index.html");
        assertThat(run(req("GET", "/jangbi/269/edit", BROWSER_ACCEPT))).isEqualTo("/index.html");
        assertThat(run(req("GET", "/posts/html/171", BROWSER_ACCEPT))).isEqualTo("/index.html");
        assertThat(run(req("GET", "/assets", BROWSER_ACCEPT))).isEqualTo("/index.html");
        assertThat(run(req("GET", "/m", BROWSER_ACCEPT))).isEqualTo("/index.html");
        assertThat(run(req("GET", "/m/files/abc123", BROWSER_ACCEPT))).isEqualTo("/index.html");
    }

    @Test
    void passesThroughApiCalls() throws Exception {
        assertThat(run(req("GET", "/jangbi/269", "application/json, text/plain, */*"))).isNull();
        assertThat(run(req("GET", "/jangbi", null))).isNull();
        assertThat(run(req("PUT", "/jangbi", BROWSER_ACCEPT))).isNull();
        assertThat(run(req("DELETE", "/diary/3", BROWSER_ACCEPT))).isNull();
    }

    @Test
    void passesThroughStaticAndNonSpaPaths() throws Exception {
        assertThat(run(req("GET", "/assets/index-abc123.js", BROWSER_ACCEPT))).isNull();
        assertThat(run(req("GET", "/files/12/download", BROWSER_ACCEPT))).isNull();
        assertThat(run(req("GET", "/editor-images/2026/11/28/a.png", BROWSER_ACCEPT))).isNull();
        assertThat(run(req("GET", "/swagger-ui/index.html", BROWSER_ACCEPT))).isNull();
        assertThat(run(req("GET", "/health", BROWSER_ACCEPT))).isNull();
    }
}
