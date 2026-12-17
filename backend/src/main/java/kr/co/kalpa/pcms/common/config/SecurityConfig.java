package kr.co.kalpa.pcms.common.config;

import kr.co.kalpa.pcms.common.security.JwtAccessDeniedHandler;
import kr.co.kalpa.pcms.common.security.JwtAuthenticationEntryPoint;
import kr.co.kalpa.pcms.common.security.JwtFilter;
import kr.co.kalpa.pcms.common.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.security.SecurityProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Profile;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.RegexRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtUtil jwtUtil;
    private final StringRedisTemplate redisTemplate;
    private final JwtAuthenticationEntryPoint authenticationEntryPoint;
    private final JwtAccessDeniedHandler accessDeniedHandler;

    @Value("${pcms.cors.allowed-origins:http://localhost:5173}")
    private String allowedOrigins;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            // 파일관리 Quick Look 이 PDF/HTML 을 iframe 으로 띄운다. 기본 X-Frame-Options: DENY 는 이를 막고,
            // SAMEORIGIN 은 개발 환경(5173 → 8585)에서 막히므로 CSP frame-ancestors 로 자기 자신 + 허용 origin 만 연다.
            .headers(headers -> headers
                .frameOptions(frame -> frame.disable())
                .contentSecurityPolicy(csp -> csp.policyDirectives(
                    "frame-ancestors 'self' " + String.join(" ", allowedOrigins.split(","))))
            )
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // 인증 전 호출: 로그인/토큰 재발급, 헬스체크, 에러, API 문서
                .requestMatchers(
                    new AntPathRequestMatcher("/auth/**"),
                    new AntPathRequestMatcher("/health"),
                    new AntPathRequestMatcher("/error"),
                    new AntPathRequestMatcher("/swagger-ui/**"),
                    new AntPathRequestMatcher("/swagger-ui.html"),
                    new AntPathRequestMatcher("/v3/api-docs/**")
                ).permitAll()
                // SPA 정적 파일. SPA 화면 경로는 SpaForwardFilter가 index.html로 forward한다.
                // /assets는 AssetController API와 겹치므로 확장자가 있는 파일만 연다.
                .requestMatchers(
                    new AntPathRequestMatcher("/", "GET"),
                    new AntPathRequestMatcher("/index.html", "GET"),
                    new AntPathRequestMatcher("/*.js", "GET"),
                    new AntPathRequestMatcher("/*.css", "GET"),
                    new AntPathRequestMatcher("/*.ico", "GET"),
                    new AntPathRequestMatcher("/*.png", "GET"),
                    new AntPathRequestMatcher("/*.svg", "GET"),
                    new AntPathRequestMatcher("/*.webmanifest", "GET"),
                    new RegexRequestMatcher("^/assets/[^/]+\\.[A-Za-z0-9]+(\\?.*)?$", "GET")
                ).permitAll()
                // <img src>, 링크 다운로드처럼 Authorization 헤더 없이 브라우저가 직접 여는 리소스
                .requestMatchers(
                    new AntPathRequestMatcher("/editor-images/**", "GET"),
                    new AntPathRequestMatcher("/apnodes/**", "GET"),
                    new AntPathRequestMatcher("/temp/**", "GET"),
                    new AntPathRequestMatcher("/files/*/download", "GET"),
                    new AntPathRequestMatcher("/files/*/download/**", "GET"),
                    new AntPathRequestMatcher("/public/files/**", "GET")
                ).permitAll()
                // post url 공유(카톡 등) 조회용 공개 read-only 접근
                .requestMatchers(
                    new AntPathRequestMatcher("/boards/*", "GET"),
                    new AntPathRequestMatcher("/boards/*/posts/*", "GET")
                ).permitAll()
                .anyRequest().authenticated()
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint(authenticationEntryPoint)
                .accessDeniedHandler(accessDeniedHandler)
            )
            .addFilterBefore(new JwtFilter(jwtUtil, redisTemplate), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    /**
     * SPA 화면 요청을 Security보다 먼저 index.html로 보낸다. 개발 모드는 Vite가 화면을 서빙하므로 등록하지 않는다.
     */
    @Bean
    @Profile("!development")
    public FilterRegistrationBean<SpaForwardFilter> spaForwardFilter() {
        FilterRegistrationBean<SpaForwardFilter> bean = new FilterRegistrationBean<>(new SpaForwardFilter());
        bean.setOrder(SecurityProperties.DEFAULT_FILTER_ORDER - 1);
        bean.setDispatcherTypes(DispatcherType.REQUEST);
        return bean;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(allowedOrigins.split(",")));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
