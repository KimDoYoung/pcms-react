package kr.co.kalpa.pcms.common.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * 브라우저 주소창 접근/새로고침(GET + Accept: text/html)으로 들어온 SPA 경로를 index.html로 forward한다.
 *
 * React 라우트(/jangbi, /diary/3 ...)와 REST API 경로가 겹치기 때문에, 예전처럼 SPA 경로를
 * Security permitAll로 열면 같은 경로의 API(PUT/DELETE 포함)까지 인증 없이 열린다.
 * 이 필터를 Spring Security보다 앞에 두어 화면 요청은 API 컨트롤러에 닿기 전에 index.html로 보내고,
 * API 경로는 모두 인증을 요구하도록 분리한다. Accept 헤더를 조작해도 API 데이터 대신 index.html만 받는다.
 */
public class SpaForwardFilter extends OncePerRequestFilter {

    // frontend routeConfig.ts / App.tsx / mobile/mobileRouteConfig.ts(/m 하위)의 최상위 경로 세그먼트
    private static final Set<String> SPA_ROOTS = Set.of(
            "login", "m", "apnode", "assets", "boards", "calendar", "diary", "image-editor", "jangbi",
            "movie", "posts", "practice", "settings", "snote", "stickers", "user-info", "utility",
            "videos", "wisdom"
    );

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        if (isSpaNavigation(request)) {
            request.getRequestDispatcher("/index.html").forward(request, response);
            return;
        }
        chain.doFilter(request, response);
    }

    static boolean isSpaNavigation(HttpServletRequest request) {
        if (!"GET".equals(request.getMethod())) return false;
        String accept = request.getHeader("Accept");
        if (accept == null || !accept.contains("text/html")) return false;

        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (path.isEmpty() || "/".equals(path)) return true;

        String[] segments = path.substring(1).split("/");
        // 마지막 세그먼트에 '.'이 있으면 정적 파일(/assets/index-xxx.js 등)
        if (segments[segments.length - 1].contains(".")) return false;
        return SPA_ROOTS.contains(segments[0]);
    }
}
