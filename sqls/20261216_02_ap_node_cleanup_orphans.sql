-- ============================================================
-- 20261216_02_ap_node_cleanup_orphans.sql
-- 목적: 삭제된 폴더 안에 삭제되지 않고 남은 항목을 삭제 처리한다.
--
-- 왜: v0.4.8까지는 폴더를 지우면 바로 아래 항목까지만 삭제 처리되고 더 깊은 항목은 남았다.
--     화면에는 안 보이지만 공개 링크가 있으면 계속 열린다. (v0.4.9에서 원인 수정)
--
-- 실행 순서: 20261216_01_ap_node_unique_name.sql 을 먼저 실행한다.
--            v0.4.9를 배포한 뒤 실행해야 새로 남는 항목이 없다.
-- 여러 번 실행해도 안전하다. is_deleted만 바꾸며 행과 실제 파일은 지우지 않는다.
-- 상위 폴더의 child_count/total_size는 폴더를 지울 때 이미 빠졌으므로 손대지 않는다.
-- ============================================================

-- 1. 대상 미리 보기: 이 부분만 먼저 실행해 목록을 확인한다.
WITH RECURSIVE under_deleted AS (
    SELECT id, name::TEXT AS path
    FROM cms.ap_node
    WHERE is_deleted = TRUE AND node_type = 'D'
    UNION ALL
    SELECT n.id, u.path || ' / ' || n.name
    FROM cms.ap_node n
    JOIN under_deleted u ON n.parent_id = u.id
)
SELECT DISTINCT ON (n.id) n.id, n.node_type, n.is_public, u.path, n.create_dt
FROM cms.ap_node n
JOIN under_deleted u ON u.id = n.id
WHERE n.is_deleted = FALSE
ORDER BY n.id, LENGTH(u.path) DESC;

-- 2. 정리. delete_dt로 이번에 정리한 항목을 구분할 수 있다 (한 트랜잭션이라 값이 모두 같다).
BEGIN;

WITH RECURSIVE under_deleted AS (
    SELECT id
    FROM cms.ap_node
    WHERE is_deleted = TRUE AND node_type = 'D'
    UNION
    SELECT n.id
    FROM cms.ap_node n
    JOIN under_deleted u ON n.parent_id = u.id
)
UPDATE cms.ap_node
SET is_deleted = TRUE, delete_dt = CURRENT_TIMESTAMP
WHERE is_deleted = FALSE
  AND id IN (SELECT id FROM under_deleted)
RETURNING id, node_type, name, delete_dt;

COMMIT;

-- 3. 확인: 0이어야 한다.
SELECT COUNT(*) AS remaining
FROM cms.ap_node n
JOIN cms.ap_node p ON p.id = n.parent_id
WHERE n.is_deleted = FALSE AND p.is_deleted = TRUE;

-- ------------------------------------------------------------
-- 되돌리기: 2번 결과에 나온 delete_dt 값을 넣어 실행한다.
--   UPDATE cms.ap_node SET is_deleted = FALSE, delete_dt = NULL WHERE delete_dt = '<2번 결과의 delete_dt>';
-- ------------------------------------------------------------
