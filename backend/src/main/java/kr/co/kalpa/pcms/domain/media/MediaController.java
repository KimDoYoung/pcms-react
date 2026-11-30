package kr.co.kalpa.pcms.domain.media;

import jakarta.validation.Valid;
import kr.co.kalpa.pcms.common.dto.PageResponseDto;
import kr.co.kalpa.pcms.domain.media.dto.MediaDto;
import kr.co.kalpa.pcms.domain.media.dto.MediaSearchDto;
import kr.co.kalpa.pcms.domain.media.service.MediaService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/media")
@Slf4j
@RequiredArgsConstructor
public class MediaController {

    private final MediaService mediaService;

    /** 검색 조건: mediaType, category, keyword / 페이지: page(1부터), size */
    @GetMapping
    public ResponseEntity<?> getPage(MediaSearchDto searchDto) {
        try {
            PageResponseDto<MediaDto> page = mediaService.getPage(searchDto);
            return ResponseEntity.ok(page);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }

    @GetMapping("/categories")
    public ResponseEntity<List<String>> getCategories(
            @RequestParam(value = "mediaType", required = false) String mediaType) {
        return ResponseEntity.ok(mediaService.getCategories(mediaType));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "mediaType", required = false) String mediaType,
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "description", required = false) String description) {
        try {
            return ResponseEntity.ok(mediaService.upload(file, mediaType, category, description));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        }
    }

    @PutMapping("/{id:[0-9]+}")
    public ResponseEntity<?> modify(@PathVariable Long id, @RequestBody @Valid MediaDto mediaDto) {
        mediaDto.setId(id);
        try {
            mediaService.modify(mediaDto);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(e.getMessage());
        }
    }

    @DeleteMapping("/{id:[0-9]+}")
    public ResponseEntity<?> remove(@PathVariable Long id) {
        try {
            mediaService.remove(id);
            return ResponseEntity.noContent().build();
        } catch (NoSuchElementException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(e.getMessage());
        }
    }
}
