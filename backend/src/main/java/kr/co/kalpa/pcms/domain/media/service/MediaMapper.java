package kr.co.kalpa.pcms.domain.media.service;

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
    List<Media> selectMediaList(@Param("mediaType") String mediaType, @Param("category") String category);
    List<String> selectCategories(@Param("mediaType") String mediaType);
}
