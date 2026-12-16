-- ============================================================
-- 20261216_01_ap_node_unique_name.sql
-- 목적: ap_node 이름 중복 검사를 삭제되지 않은 항목에만 적용한다.
--
-- 왜: 기존 제약 UNIQUE (parent_id, name, is_deleted)는 같은 폴더에 같은 이름의 "삭제된" 항목도
--     하나만 허용한다. 그래서 a.txt를 지우고 다시 올린 뒤 또 지우면 삭제가 실패하고,
--     그런 항목이 하위에 있으면 폴더 삭제도 통째로 실패한다.
--
-- 실행 순서: 이 파일 → 20261216_02_ap_node_cleanup_orphans.sql
-- 여러 번 실행해도 안전하다. 데이터는 바꾸지 않는다.
-- ============================================================

BEGIN;

ALTER TABLE cms.ap_node DROP CONSTRAINT IF EXISTS uk_parent_name;

CREATE UNIQUE INDEX IF NOT EXISTS uk_ap_node_live_name
    ON cms.ap_node (parent_id, name)
    WHERE is_deleted = FALSE;

COMMIT;

-- 확인: uk_ap_node_live_name 한 줄만 나와야 한다.
SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'cms' AND tablename = 'ap_node'
  AND indexname IN ('uk_parent_name', 'uk_ap_node_live_name');

-- ------------------------------------------------------------
-- 되돌리기 (같은 이름의 삭제된 항목이 둘 이상 생긴 뒤에는 실패한다)
--   BEGIN;
--   DROP INDEX cms.uk_ap_node_live_name;
--   ALTER TABLE cms.ap_node ADD CONSTRAINT uk_parent_name UNIQUE (parent_id, name, is_deleted);
--   COMMIT;
-- ------------------------------------------------------------
