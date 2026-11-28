package kr.co.kalpa.pcms.domain.file.migration;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

/**
 * 테이블/컬럼명은 ${}로 치환되므로 반드시 {@link EditorImageMigrationService}의 화이트리스트를 거친 값만 전달한다.
 */
@Mapper
public interface EditorImageMigrationMapper {
    List<Long> selectIdsWithBase64(@Param("table") String table, @Param("column") String column);
    String selectContent(@Param("table") String table, @Param("column") String column, @Param("id") Long id);
    int updateContent(@Param("table") String table, @Param("column") String column,
                      @Param("id") Long id, @Param("content") String content);
}
