package kr.co.kalpa.pcms.common.config;

import kr.co.kalpa.pcms.common.security.SignedResourceInterceptor;
import kr.co.kalpa.pcms.common.security.UrlSigner;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Paths;

@Configuration
@RequiredArgsConstructor
public class WebMvcConfig implements WebMvcConfigurer {

    private final FileProperties fileProperties;
    private final UrlSigner urlSigner;

    @Value("${apnode.file.base-dir}")
    private String apnodeBaseDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String editorImagesDir = fileProperties.getUpload().getEditorImagesDir();
        String absolutePath = Paths.get(editorImagesDir).toAbsolutePath().normalize().toString();

        // 이미지편집기가 같은 파일명으로 덮어쓸 수 있으므로 브라우저가 매번 재검증(ETag/Last-Modified → 대개 304)하게 한다
        registry.addResourceHandler("/editor-images/**")
                .addResourceLocations("file:" + absolutePath + "/")
                .setCacheControl(CacheControl.noCache());

        String apnodeAbsolutePath = Paths.get(apnodeBaseDir).toAbsolutePath().normalize().toString();
        registry.addResourceHandler("/apnodes/**")
                .addResourceLocations("file:" + apnodeAbsolutePath + "/");

        String tempAbsolutePath = Paths.get(fileProperties.getTempDir()).toAbsolutePath().normalize().toString();
        registry.addResourceHandler("/temp/**")
                .addResourceLocations("file:" + tempAbsolutePath + "/");
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // 파일관리 원본/썸네일은 비공개 파일이므로 ApNodeService가 내려준 서명 URL로만 접근 허용
        registry.addInterceptor(new SignedResourceInterceptor(urlSigner, "/apnodes/"))
                .addPathPatterns("/apnodes/**");
    }
}
