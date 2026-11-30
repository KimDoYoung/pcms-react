package kr.co.kalpa.pcms.domain.media.service;

import kr.co.kalpa.pcms.domain.media.dto.MediaSearchDto;
import kr.co.kalpa.pcms.domain.media.entity.Media;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Optional;

@Mapper
public interface MediaMapper {
    void insertMedia(Media media);
    Optional<Media> selectMediaById(Long id);
    void updateMedia(Media media);
    List<Media> selectMediaList(MediaSearchDto searchDto);
    int selectMediaCount(MediaSearchDto searchDto);
    List<String> selectCategories(@Param("mediaType") String mediaType);
}
