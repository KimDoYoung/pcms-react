package kr.co.kalpa.pcms.common.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 정적 리소스 경로(예: /apnodes/**)를 {@link UrlSigner} 서명이 유효할 때만 서빙한다.
 * prefix 뒤의 경로(예: 2026/07/11/xxx.jpg)가 서명 대상이다.
 */
@RequiredArgsConstructor
public class SignedResourceInterceptor implements HandlerInterceptor {

    private final UrlSigner urlSigner;
    private final String prefix;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        String uri = request.getRequestURI().substring(request.getContextPath().length());
        String path = uri.startsWith(prefix) ? uri.substring(prefix.length()) : null;
        if (urlSigner.verify(path, request.getParameter("exp"), request.getParameter("sig"))) {
            return true;
        }
        response.sendError(HttpServletResponse.SC_FORBIDDEN);
        return false;
    }
}
