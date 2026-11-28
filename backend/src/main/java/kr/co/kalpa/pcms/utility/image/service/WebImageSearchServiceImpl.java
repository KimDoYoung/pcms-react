package kr.co.kalpa.pcms.utility.image.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import kr.co.kalpa.pcms.utility.image.dto.WebImageSearchResultDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class WebImageSearchServiceImpl implements WebImageSearchService {

    @Value("${google.search.api-key:}")
    private String googleApiKey;

    @Value("${google.search.cx:}")
    private String googleCx;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private final Map<String, List<WebImageSearchResultDto>> searchCache = new ConcurrentHashMap<>();

    private static final String DEFAULT_USER_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

    // Naver chunk patterns
    private static final Pattern NAVER_ORIG_PATTERN = Pattern.compile("\"originalUrl\":\"([^\"]+)\"");
    private static final Pattern NAVER_TITLE_PATTERN = Pattern.compile("\"artclTitle\":\"([^\"]+)\"");
    private static final Pattern NAVER_CNTS_PATTERN = Pattern.compile("\"cntsUrl\":\"([^\"]+)\"");
    private static final Pattern NAVER_THUMB_PATTERN = Pattern.compile("\"thumb332\":\"([^\"]+)\"");
    private static final Pattern NAVER_THUMB280_PATTERN = Pattern.compile("\"thumb280\":\"([^\"]+)\"");

    // Daum chunk patterns
    private static final Pattern DAUM_ORIG_PATTERN = Pattern.compile("oimgurl:\\s*\"([^\"]+)\"");
    private static final Pattern DAUM_TITLE_PATTERN = Pattern.compile("org_title:\\s*\"([^\"]+)\"");
    private static final Pattern DAUM_DOC_PATTERN = Pattern.compile("docurl:\\s*\"([^\"]+)\"");
    private static final Pattern DAUM_THUMB_PATTERN = Pattern.compile("url:\\s*\"([^\"]+)\"");

    @Override
    public List<WebImageSearchResultDto> search(String keyword, String engine, boolean transparent) {
        if (!StringUtils.hasText(keyword)) {
            return Collections.emptyList();
        }

        String trimmed = keyword.trim();
        String effectiveEngine = StringUtils.hasText(engine) ? engine.trim().toLowerCase() : "naver";

        String cacheKey = effectiveEngine + ":" + transparent + ":" + trimmed.toLowerCase();
        List<WebImageSearchResultDto> cached = searchCache.get(cacheKey);
        if (cached != null) {
            return cached;
        }

        List<WebImageSearchResultDto> results = Collections.emptyList();

        switch (effectiveEngine) {
            case "daum":
                results = searchDaum(trimmed, transparent);
                if (results.isEmpty()) {
                    results = searchNaver(trimmed, transparent);
                }
                break;

            case "bing":
                results = searchBing(trimmed, transparent);
                break;

            case "google":
                if (StringUtils.hasText(googleApiKey) && StringUtils.hasText(googleCx)) {
                    results = searchGoogle(trimmed, transparent);
                }
                if (results.isEmpty()) {
                    results = searchNaver(trimmed, transparent);
                }
                break;

            case "naver":
            default:
                results = searchNaver(trimmed, transparent);
                if (results.isEmpty()) {
                    results = searchDaum(trimmed, transparent);
                }
                break;
        }

        if (!results.isEmpty()) {
            searchCache.put(cacheKey, results);
        }
        return results;
    }

    /**
     * Naver 이미지 검색 (국내 짤/스티커/카페/블로그 이미지에 최적화)
     */
    private List<WebImageSearchResultDto> searchNaver(String keyword, boolean transparent) {
        List<WebImageSearchResultDto> list = new ArrayList<>();
        Set<String> seenUrls = new HashSet<>();

        try {
            String searchQuery = buildKoreanQuery(keyword, transparent);
            String encoded = URLEncoder.encode(searchQuery, StandardCharsets.UTF_8);
            String url = "https://search.naver.com/search.naver?where=image&sm=tab_jum&query=" + encoded;
            log.info("Naver 이미지 검색 요청: query='{}', url={}", searchQuery, url);

            Document doc = Jsoup.connect(url)
                    .userAgent(DEFAULT_USER_AGENT)
                    .header("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7")
                    .timeout(6000)
                    .get();

            String html = doc.html();
            Matcher m = NAVER_ORIG_PATTERN.matcher(html);

            while (m.find()) {
                String orig = m.group(1).replace("\\u0026", "&");
                if (seenUrls.contains(orig)) {
                    continue;
                }
                seenUrls.add(orig);

                int start = Math.max(0, m.start() - 300);
                int end = Math.min(html.length(), m.end() + 600);
                String chunk = html.substring(start, end);

                String title = extractTitleFromNaver(chunk, keyword);
                String thumb = extractThumbFromNaver(chunk, orig);
                String sourceUrl = extractSourceFromNaver(chunk, orig);

                list.add(WebImageSearchResultDto.builder()
                        .title(title)
                        .imageUrl(orig)
                        .thumbnailUrl(thumb)
                        .sourceUrl(sourceUrl)
                        .format(guessFormat(orig))
                        .build());

                if (list.size() >= 50) {
                    break;
                }
            }
            log.info("Naver 이미지 검색 완료: keyword='{}', 결과 건수={}", keyword, list.size());
        } catch (Exception e) {
            log.warn("Naver 이미지 검색 오류 (keyword={}): {}", keyword, e.getMessage());
        }
        return list;
    }

    /**
     * Daum 이미지 검색 (카카오/티스토리 짤방 모음에 최적화)
     */
    private List<WebImageSearchResultDto> searchDaum(String keyword, boolean transparent) {
        List<WebImageSearchResultDto> list = new ArrayList<>();
        Set<String> seenUrls = new HashSet<>();

        try {
            String searchQuery = buildKoreanQuery(keyword, transparent);
            String encoded = URLEncoder.encode(searchQuery, StandardCharsets.UTF_8);
            String url = "https://search.daum.net/search?w=img&q=" + encoded;
            log.info("Daum 이미지 검색 요청: query='{}', url={}", searchQuery, url);

            Document doc = Jsoup.connect(url)
                    .userAgent(DEFAULT_USER_AGENT)
                    .header("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7")
                    .timeout(6000)
                    .get();

            String html = doc.html();
            Matcher m = DAUM_ORIG_PATTERN.matcher(html);

            while (m.find()) {
                String orig = m.group(1).replace("\\u0026", "&");
                if (seenUrls.contains(orig)) {
                    continue;
                }
                seenUrls.add(orig);

                int start = Math.max(0, m.start() - 500);
                int end = Math.min(html.length(), m.end() + 200);
                String chunk = html.substring(start, end);

                String title = extractTitleFromDaum(chunk, keyword);
                String thumb = extractThumbFromDaum(chunk, orig);
                String sourceUrl = extractSourceFromDaum(chunk, orig);

                list.add(WebImageSearchResultDto.builder()
                        .title(title)
                        .imageUrl(orig)
                        .thumbnailUrl(thumb)
                        .sourceUrl(sourceUrl)
                        .format(guessFormat(orig))
                        .build());

                if (list.size() >= 60) {
                    break;
                }
            }
            log.info("Daum 이미지 검색 완료: keyword='{}', 결과 건수={}", keyword, list.size());
        } catch (Exception e) {
            log.warn("Daum 이미지 검색 오류 (keyword={}): {}", keyword, e.getMessage());
        }
        return list;
    }

    /**
     * Bing 이미지 검색 (글로벌/해외 이미지 검색)
     */
    private List<WebImageSearchResultDto> searchBing(String keyword, boolean transparent) {
        List<WebImageSearchResultDto> list = new ArrayList<>();
        try {
            String searchQuery = keyword;
            if (transparent) {
                String lower = keyword.toLowerCase();
                if (!lower.contains("스티커") && !lower.contains("sticker") && !lower.contains("png") && !lower.contains("투명")) {
                    searchQuery += " sticker png";
                }
            }

            String encoded = URLEncoder.encode(searchQuery, StandardCharsets.UTF_8);
            String url = "https://www.bing.com/images/search?q=" + encoded + "&form=HDRSC2&first=1";
            log.info("Bing 이미지 검색 요청: query='{}', url={}", searchQuery, url);

            Document doc = Jsoup.connect(url)
                    .userAgent(DEFAULT_USER_AGENT)
                    .header("Accept-Language", "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7")
                    .timeout(6000)
                    .get();

            Elements links = doc.select("a.iusc");
            for (Element link : links) {
                String mAttr = link.attr("m");
                if (!StringUtils.hasText(mAttr)) {
                    continue;
                }

                try {
                    JsonNode node = objectMapper.readTree(mAttr);
                    String murl = node.path("murl").asText("");
                    String turl = node.path("turl").asText("");
                    String title = node.path("t").asText("");
                    if (!StringUtils.hasText(title)) {
                        title = node.path("desc").asText("");
                    }
                    String purl = node.path("purl").asText("");

                    if (StringUtils.hasText(murl)) {
                        String cleanTitle = cleanHtml(title.replaceAll("[\uE000-\uF8FF]", "").trim());
                        if (!StringUtils.hasText(cleanTitle)) {
                            cleanTitle = keyword;
                        }

                        list.add(WebImageSearchResultDto.builder()
                                .title(cleanTitle)
                                .imageUrl(murl)
                                .thumbnailUrl(StringUtils.hasText(turl) ? turl : murl)
                                .sourceUrl(purl)
                                .format(guessFormat(murl))
                                .build());
                    }
                } catch (Exception e) {
                    log.trace("Bing image metadata parsing failed: {}", e.getMessage());
                }

                if (list.size() >= 40) {
                    break;
                }
            }
            log.info("Bing 이미지 검색 완료: keyword='{}', 결과 건수={}", keyword, list.size());
        } catch (Exception e) {
            log.warn("Bing 이미지 검색 오류 (keyword={}): {}", keyword, e.getMessage());
        }
        return list;
    }

    /**
     * Google Custom Search JSON API 연동
     */
    private List<WebImageSearchResultDto> searchGoogle(String keyword, boolean transparent) {
        List<WebImageSearchResultDto> list = new ArrayList<>();
        try {
            String searchQuery = keyword;
            if (transparent) {
                String lower = keyword.toLowerCase();
                if (!lower.contains("스티커") && !lower.contains("png") && !lower.contains("투명")) {
                    searchQuery += " 스티커";
                }
            }

            String encodedQuery = URLEncoder.encode(searchQuery, StandardCharsets.UTF_8);
            StringBuilder urlBuilder = new StringBuilder("https://customsearch.googleapis.com/customsearch/v1?")
                    .append("key=").append(googleApiKey)
                    .append("&cx=").append(googleCx)
                    .append("&searchType=image")
                    .append("&q=").append(encodedQuery)
                    .append("&num=10");

            if (transparent) {
                urlBuilder.append("&fileType=png");
            }

            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(5))
                    .build();

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(urlBuilder.toString()))
                    .timeout(Duration.ofSeconds(8))
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode items = root.path("items");
                if (items.isArray()) {
                    for (JsonNode item : items) {
                        String link = item.path("link").asText("");
                        String title = item.path("title").asText("");
                        JsonNode imageNode = item.path("image");
                        String thumb = imageNode.path("thumbnailLink").asText(link);
                        int width = imageNode.path("width").asInt(0);
                        int height = imageNode.path("height").asInt(0);

                        if (StringUtils.hasText(link)) {
                            list.add(WebImageSearchResultDto.builder()
                                    .title(cleanHtml(title))
                                    .imageUrl(link)
                                    .thumbnailUrl(thumb)
                                    .sourceUrl(item.path("image").path("contextLink").asText(""))
                                    .width(width > 0 ? width : null)
                                    .height(height > 0 ? height : null)
                                    .format(guessFormat(link))
                                    .build());
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Google Custom Search API error: {}", e.getMessage());
        }
        return list;
    }

    private String buildKoreanQuery(String keyword, boolean transparent) {
        String lower = keyword.toLowerCase();
        if (transparent) {
            if (!lower.contains("스티커") && !lower.contains("짤") && !lower.contains("png") && !lower.contains("투명")) {
                return keyword + " 짤";
            }
        }
        return keyword;
    }

    private String extractTitleFromNaver(String chunk, String fallback) {
        Matcher tm = NAVER_TITLE_PATTERN.matcher(chunk);
        if (tm.find()) {
            try {
                String decoded = URLDecoder.decode(tm.group(1), StandardCharsets.UTF_8);
                return cleanHtml(decoded);
            } catch (Exception e) {
                return cleanHtml(tm.group(1));
            }
        }
        return fallback;
    }

    private String extractThumbFromNaver(String chunk, String fallback) {
        Matcher thm = NAVER_THUMB_PATTERN.matcher(chunk);
        if (thm.find()) {
            return thm.group(1).replace("\\u0026", "&");
        }
        Matcher thm2 = NAVER_THUMB280_PATTERN.matcher(chunk);
        if (thm2.find()) {
            return thm2.group(1).replace("\\u0026", "&");
        }
        return fallback;
    }

    private String extractSourceFromNaver(String chunk, String fallback) {
        Matcher cm = NAVER_CNTS_PATTERN.matcher(chunk);
        if (cm.find()) {
            try {
                return URLDecoder.decode(cm.group(1), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return cm.group(1);
            }
        }
        return fallback;
    }

    private String extractTitleFromDaum(String chunk, String fallback) {
        Matcher tm = DAUM_TITLE_PATTERN.matcher(chunk);
        if (tm.find()) {
            return cleanHtml(tm.group(1));
        }
        return fallback;
    }

    private String extractThumbFromDaum(String chunk, String fallback) {
        Matcher thm = DAUM_THUMB_PATTERN.matcher(chunk);
        if (thm.find()) {
            return thm.group(1).replace("\\u0026", "&");
        }
        return fallback;
    }

    private String extractSourceFromDaum(String chunk, String fallback) {
        Matcher cm = DAUM_DOC_PATTERN.matcher(chunk);
        if (cm.find()) {
            return cm.group(1).replace("\\u0026", "&");
        }
        return fallback;
    }

    private String cleanHtml(String text) {
        if (!StringUtils.hasText(text)) {
            return "";
        }
        return text.replaceAll("<[^>]+>", "").replace("&quot;", "\"").replace("&amp;", "&").trim();
    }

    private String guessFormat(String url) {
        if (!StringUtils.hasText(url)) {
            return "png";
        }
        String lower = url.toLowerCase();
        int queryIdx = lower.indexOf('?');
        String path = queryIdx > 0 ? lower.substring(0, queryIdx) : lower;
        if (path.endsWith(".png")) return "png";
        if (path.endsWith(".gif")) return "gif";
        if (path.endsWith(".webp")) return "webp";
        if (path.endsWith(".svg")) return "svg";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "jpg";
        return "png";
    }
}
