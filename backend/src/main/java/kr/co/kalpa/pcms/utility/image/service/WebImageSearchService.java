package kr.co.kalpa.pcms.utility.image.service;

import kr.co.kalpa.pcms.utility.image.dto.WebImageSearchResultDto;
import java.util.List;

public interface WebImageSearchService {
    List<WebImageSearchResultDto> search(String keyword, String engine, boolean transparent);
}
