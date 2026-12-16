-- ============================================================
-- kdy987_db_schema.sql
-- 생성일: 2026-02-12
-- 수정일: 2026-02-24
-- ============================================================
-- [DROP 순서 주의] FK 의존성 역순으로 제거
--   role_menu → audit_log → users → menu → company
-- ============================================================

CREATE SCHEMA IF NOT EXISTS cms;
SET search_path TO cms;

-- 1. 사용자 테이블
DROP TABLE IF EXISTS users CASCADE;
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL UNIQUE,
    user_pw VARCHAR(200) NOT NULL,
    user_nm VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
COMMENT ON TABLE users IS '사용자';
COMMENT ON COLUMN users.id IS '사용자ID(PK)';
COMMENT ON COLUMN users.user_id IS '사용자 로그인 ID';

-- 기본 데이터 삽입
INSERT INTO users (user_id, user_pw, user_nm) VALUES
('kdy987', '$2a$10$vUYXTNVJV7h9pXpQR0W5s.E7pGvS.0OcvJqUMo3D3VFxq4nqquM3e', 'KimDoYoung'),
('admin', '$2a$10$Z3RTwwcpMPh4Egi/3P75N.x5JCu3iiUkPz7v2mwvFTHh2.nNvZX7K', 'Admin');

-- 2. 사용자 설정
DROP TABLE IF EXISTS user_settings CASCADE;
CREATE TABLE user_settings (
    setting_id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    setting_key VARCHAR(50) NOT NULL,
    setting_value TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_settings_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT uk_user_setting UNIQUE (user_id, setting_key)
);

-- 3. 일기 (Diary)
DROP TABLE IF EXISTS diary CASCADE;
CREATE TABLE diary (
    id BIGSERIAL PRIMARY KEY,
    ymd VARCHAR(8) NOT NULL UNIQUE,
    content TEXT,
    summary VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_diary_ymd ON diary(ymd);

-- 4. 장비 (Jangbi)
DROP TABLE IF EXISTS jangbi CASCADE;
CREATE TABLE jangbi (
    id BIGSERIAL PRIMARY KEY,
    ymd VARCHAR(8) NOT NULL,
    item VARCHAR(100) NOT NULL,
    location VARCHAR(200),
    cost INTEGER,
    spec TEXT,
    lvl VARCHAR(1) NOT NULL DEFAULT '2',
    modify_dt TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. 파일 정보 (Files)
DROP TABLE IF EXISTS files CASCADE;
CREATE TABLE files (
    file_id BIGSERIAL PRIMARY KEY,
    saved_folder VARCHAR(500) NOT NULL,
    org_file_name VARCHAR(255) NOT NULL,
    physical_file_name VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100),
    file_category VARCHAR(50) DEFAULT 'ATTACHMENT',
    tag VARCHAR(200),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_files_physical_name ON files(physical_file_name);
CREATE INDEX idx_files_org_file_name ON files(org_file_name);
CREATE INDEX idx_files_category ON files(file_category);
CREATE INDEX idx_files_tag ON files(tag);

-- 6. 파일 매칭 (File Match)
DROP TABLE IF EXISTS file_match CASCADE;
CREATE TABLE file_match (
    id BIGSERIAL PRIMARY KEY,
    table_name VARCHAR(100) NOT NULL,
    target_id BIGINT NOT NULL,
    file_id BIGINT NOT NULL,
    file_type VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_file_match_file FOREIGN KEY (file_id) REFERENCES files(file_id) ON DELETE CASCADE,
    CONSTRAINT uk_target_file UNIQUE (table_name, target_id, file_id, file_type)
);
CREATE INDEX idx_file_match_table_target ON file_match(table_name, target_id);
CREATE INDEX idx_file_match_type ON file_match(table_name, target_id, file_type);

-- 7. 할 일 (Todo)
DROP TABLE IF EXISTS todo CASCADE;
CREATE TABLE todo (
    id BIGSERIAL PRIMARY KEY,
    content VARCHAR(300) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. 게시판 마스터 (Boards)
DROP TABLE IF EXISTS boards CASCADE;
CREATE TABLE boards (
    id BIGSERIAL PRIMARY KEY,
    board_code VARCHAR(50) NOT NULL UNIQUE,
    board_name_kor VARCHAR(100) NOT NULL,
    content_type VARCHAR(10) NOT NULL DEFAULT 'html',
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_boards_name_kor ON boards(board_name_kor);

-- 9. 게시글 (Posts)
DROP TABLE IF EXISTS posts CASCADE;
CREATE TABLE posts (
    id BIGSERIAL PRIMARY KEY,
    board_id BIGINT NOT NULL,
    title VARCHAR(500) NOT NULL,
    author VARCHAR(100) NOT NULL DEFAULT '관리자',
    content TEXT,
    view_count INTEGER NOT NULL DEFAULT 0,
    base_ymd VARCHAR(8) NOT NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_posts_board FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX idx_posts_board_id ON posts(board_id);
CREATE INDEX idx_posts_base_ymd ON posts(base_ymd);
CREATE INDEX idx_posts_title ON posts(title);

-- 10. 캘린더 (Calendar)
DROP TABLE IF EXISTS calendar CASCADE;
CREATE TABLE calendar (
    id SERIAL PRIMARY KEY,
    gubun CHAR(1) NOT NULL,
    sorl CHAR(1) NOT NULL DEFAULT 'S',
    ymd VARCHAR(8) NOT NULL,
    content VARCHAR(200) NOT NULL,
    color VARCHAR(20) NOT NULL DEFAULT 'blue' CHECK (color IN ('blue','red','green','purple','orange','pink','yellow','teal','indigo','gray','rose','sky')),
    created_dt TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_calendar_gubun_ymd ON calendar(gubun, ymd);
CREATE INDEX idx_calendar_sorl ON calendar(sorl);

-- 11. 공공데이터 캘린더
DROP TABLE IF EXISTS calendar_public CASCADE;
CREATE TABLE calendar_public (
    id SERIAL PRIMARY KEY,
    data_type VARCHAR(10) NOT NULL,
    ymd VARCHAR(8) NOT NULL,
    content VARCHAR(200) NOT NULL,
    created_dt TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_calendar_public_ymd_type UNIQUE (ymd, data_type)
);

-- 1. 트리 구조 (노드) 테이블
DROP TABLE IF EXISTS ap_node CASCADE;
CREATE TABLE ap_node (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), -- PostgreSQL 표준 UUID 사용
    node_type CHAR(1) NOT NULL CHECK (node_type IN ('F', 'D', 'L')), -- F:파일, D:디렉토리, L:링크
    parent_id UUID,
    name VARCHAR(255) NOT NULL,
    depth INT NOT NULL DEFAULT 0,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    delete_dt TIMESTAMP WITH TIME ZONE,
    create_dt TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    modify_dt TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- 디렉토리 전용 필드 (캐시)
    child_count INT DEFAULT 0,
    total_size BIGINT DEFAULT 0,

    -- 링크 전용 필드 (L 타입일 때만 사용)
    link_target_id UUID REFERENCES ap_node(id) ON DELETE SET NULL,

    -- 공개 공유 필드
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    share_key VARCHAR(64) UNIQUE,
    public_view_count INT NOT NULL DEFAULT 0,

    -- 제약 조건
    CONSTRAINT fk_node_parent FOREIGN KEY (parent_id) REFERENCES ap_node(id) ON DELETE RESTRICT,
    CONSTRAINT chk_depth CHECK (depth >= 0 AND depth <= 20)
);

-- 인덱스
CREATE INDEX idx_ap_node_parent ON ap_node(parent_id);
CREATE INDEX idx_ap_node_type_deleted ON ap_node(node_type, is_deleted);
CREATE INDEX idx_ap_node_public ON ap_node(is_public, share_key);
-- 동일 부모 내 이름 중복 방지 (삭제되지 않은 노드들 중에서만)
CREATE UNIQUE INDEX uk_ap_node_live_name ON ap_node(parent_id, name) WHERE is_deleted = FALSE;

-- 코멘트
COMMENT ON TABLE ap_node IS '파일/디렉토리 트리 노드';
COMMENT ON COLUMN ap_node.node_type IS 'F:파일, D:디렉토리, L:링크';

-- 2. 파일 상세 정보 테이블
DROP TABLE IF EXISTS ap_file CASCADE;
CREATE TABLE ap_file (
    node_id UUID PRIMARY KEY,
    saved_path VARCHAR(1000) NOT NULL,
    original_name VARCHAR(500) NOT NULL,
    file_size BIGINT NOT NULL,
    content_type VARCHAR(100),
    sha256_hash CHAR(64),
    
    -- 이미지 전용 필드
    width INT,
    height INT,
    thumbnail_path VARCHAR(500),
    
    upload_dt TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT fk_file_node FOREIGN KEY (node_id) REFERENCES ap_node(id) ON DELETE CASCADE
);

-- 인덱스
CREATE INDEX idx_ap_file_hash ON ap_file(sha256_hash);
CREATE INDEX idx_ap_file_content_type ON ap_file(content_type);

COMMENT ON TABLE ap_file IS '파일 상세 메타데이터';

---
-- 3. modify_dt 자동 업데이트를 위한 트리거 (PostgreSQL 필수 단계)
---
CREATE OR REPLACE FUNCTION update_modify_dt_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.modify_dt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trg_update_ap_node_modify_dt
    BEFORE UPDATE ON ap_node
    FOR EACH ROW
    EXECUTE FUNCTION update_modify_dt_column();

-- 한자 사전 캐시 테이블 (Naver 한자 사전 조회 결과를 저장해 재호출 방지)
DROP TABLE IF EXISTS hanja_dic CASCADE;
CREATE TABLE hanja_dic (
    id         BIGSERIAL PRIMARY KEY,
    korean     VARCHAR(100) NOT NULL,   -- 검색한 한글 단어 (e.g. '운명')
    hanja      VARCHAR(100) NOT NULL,   -- 한자 (e.g. '運命')
    meaning    TEXT,                    -- 뜻풀이 (첫 번째 mean_item 텍스트)
    created_at TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_hanja_dic_korean ON hanja_dic(korean);

-- -----------------------------------------------------------

CREATE TABLE hdd (
  id integer NOT NULL,
  volumn_name varchar(50) DEFAULT NULL,
  gubun char(1) NOT NULL,
  path varchar(500) DEFAULT NULL,
  file_name varchar(300) DEFAULT NULL,
  name varchar(300) NOT NULL,
  pdir varchar(300) DEFAULT NULL,
  extension varchar(50) DEFAULT NULL,
  size double precision DEFAULT NULL,
  sha1_cd varchar(100) DEFAULT NULL,
  srch_key varchar(300) DEFAULT NULL,
  last_modified_ymd varchar(20) DEFAULT NULL,
  pid integer DEFAULT NULL,
  right_pid integer DEFAULT NULL,
  PRIMARY KEY (id)
);

CREATE INDEX idx_hdd_vol_name ON hdd (volumn_name);
CREATE INDEX idx_hdd_pid ON hdd (pid);


CREATE TABLE movie (
  id SERIAL PRIMARY KEY,
  mid varchar(10) DEFAULT NULL,
  gubun char(1) NOT NULL,
  title1 varchar(200) NOT NULL,
  title2 varchar(200) DEFAULT NULL,
  title3 varchar(200) DEFAULT NULL,
  category varchar(100) DEFAULT NULL,
  gamdok varchar(100) DEFAULT NULL,
  make_year varchar(10) DEFAULT NULL,
  nara varchar(50) DEFAULT NULL,
  dvd_id varchar(5) DEFAULT NULL,
  title1num varchar(100) DEFAULT NULL,
  title1title2 varchar(400) DEFAULT NULL
);

-- 컬럼 코멘트 설정
COMMENT ON TABLE movie IS '영화';
COMMENT ON COLUMN movie.id IS 'ID';
COMMENT ON COLUMN movie.mid IS '영화id';
COMMENT ON COLUMN movie.gubun IS '구분';
COMMENT ON COLUMN movie.title1 IS '제목(한글)';
COMMENT ON COLUMN movie.title2 IS '제목(영어)';
COMMENT ON COLUMN movie.title3 IS '제목(제작국언엉)';
COMMENT ON COLUMN movie.category IS '분야';
COMMENT ON COLUMN movie.gamdok IS '감독';
COMMENT ON COLUMN movie.make_year IS '제작년';
COMMENT ON COLUMN movie.nara IS '제작국적';
COMMENT ON COLUMN movie.dvd_id IS 'DVD ID';
COMMENT ON COLUMN movie.title1num IS '검색문자열';
COMMENT ON COLUMN movie.title1title2 IS '검색어';


CREATE TABLE movie_review (
  id SERIAL PRIMARY KEY,
  title varchar(200) NOT NULL,
  nara varchar(30) DEFAULT NULL,
  year char(4) DEFAULT NULL,
  lvl integer DEFAULT NULL,
  ymd varchar(8) DEFAULT NULL,
  content text DEFAULT NULL,
  lastmodify_dt timestamp DEFAULT NULL
);

-- 컬럼 코멘트 설정
COMMENT ON COLUMN movie_review.id IS '일련번호';
COMMENT ON COLUMN movie_review.title IS '제목';
COMMENT ON COLUMN movie_review.nara IS '제작국가';
COMMENT ON COLUMN movie_review.year IS '제작년도';
COMMENT ON COLUMN movie_review.lvl IS '총평점수';
COMMENT ON COLUMN movie_review.ymd IS '본일자';
COMMENT ON COLUMN movie_review.content IS '감상';
COMMENT ON COLUMN movie_review.lastmodify_dt IS '최종수정일시';



select * from cms.hdd limit 100;
select * from cms.movie limit 100;
select * from cms.movie_review  limit 100;


-- drop table cms.daily_logs;
CREATE TABLE cms.daily_logs (
    id         BIGSERIAL PRIMARY KEY,                  -- 대용량 데이터를 대비한 Auto Increment PK
    ymd        CHAR(8) NOT NULL,                       -- 날짜 (예: '20260619'), 인덱싱 및 고정 길이 고려
    title      VARCHAR(100) NOT NULL,                  -- 활동/기록 이름 (예: '아침체조', '혈압측정')
    value      VARCHAR(255) NOT NULL,                  -- 달력에 표기할 값/이모지 (예: '🤸', '150/80')
    color      VARCHAR(30) DEFAULT 'gray' NOT NULL,    -- 뱃지 color
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(), -- 생성일시 (타임존 포함)
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()  -- 수정일시 (타임존 포함)
);

-- 3. 코멘트 추가 (데이터베이스 문서화용)
COMMENT ON TABLE cms.daily_logs IS '일별 활동 및 건강 데이터 측정 기록 로그';
COMMENT ON COLUMN cms.daily_logs.id IS '로그 고유 ID';
COMMENT ON COLUMN cms.daily_logs.ymd IS '기록 일자 (YYYYMMDD)';
COMMENT ON COLUMN cms.daily_logs.title IS '기록 명칭 (예: 아침체조, 혈압측정)';
COMMENT ON COLUMN cms.daily_logs.value IS '달력 표시 내용 (이모지 또는 측정값)';
COMMENT ON COLUMN cms.daily_logs.color IS '뱃지 테마 색상 (예: HEX 코드 또는 테일윈드 색상명)';
COMMENT ON COLUMN cms.daily_logs.created_at IS '로그 생성일시';
COMMENT ON COLUMN cms.daily_logs.updated_at IS '로그 수정일시';

-- 4. 인덱스 생성
-- 달력 기능 특성상 특정 월(202606%)이나 기간 조회가 빈번하므로 ymd 필드에 인덱스는 필수입니다.
CREATE INDEX idx_daily_logs_ymd ON cms.daily_logs (ymd);


-- drop table cms.assets;
CREATE TABLE cms.assets (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    atype      VARCHAR(20) NOT NULL,                    -- 자산 타입
    name       TEXT NOT NULL,                           -- 자산 이름 / 이름표
    value      TEXT NOT NULL,                           -- 실제 데이터 본문 (마크다운, 기호, 텍스트 등)
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_atype CHECK (atype IN ('EMOJI', 'SYMBOL', 'PHRASE', 'TEMPLATE'))
);

COMMENT ON TABLE cms.assets IS '에디터에서 삽입할 이모지/특수문자/상용구/템플릿 자산';
COMMENT ON COLUMN cms.assets.id IS '자산 고유 ID';
COMMENT ON COLUMN cms.assets.atype IS '자산 타입 (EMOJI, SYMBOL, PHRASE, TEMPLATE)';
COMMENT ON COLUMN cms.assets.name IS '자산 이름 / 이름표';
COMMENT ON COLUMN cms.assets.value IS '실제 데이터 본문 (이모지, 기호 등)';
COMMENT ON COLUMN cms.assets.created_at IS '생성일시';
COMMENT ON COLUMN cms.assets.updated_at IS '수정일시';

-- atype 필터 조회가 빈번하므로 인덱스 생성
CREATE INDEX idx_assets_atype ON cms.assets (atype);


-- drop table cms.image_work;
CREATE TABLE cms.image_work (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_by  VARCHAR(50) NOT NULL,                   -- 작업 소유 사용자 (users.user_id)
    title       VARCHAR(200) NOT NULL,                  -- 작업 제목
    json_data   TEXT NOT NULL,                          -- 캔버스 아이템/스타일/이미지 등 편집 상태 JSON 직렬화 값
    created_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_image_work_user FOREIGN KEY (created_by) REFERENCES cms.users(user_id) ON DELETE CASCADE
);

COMMENT ON TABLE cms.image_work IS '이미지 에디터 임시 보관(작업본) 목록 — 사용자별 스코프';
COMMENT ON COLUMN cms.image_work.id IS '작업본 고유 ID';
COMMENT ON COLUMN cms.image_work.created_by IS '작업 소유 사용자 (users.user_id)';
COMMENT ON COLUMN cms.image_work.title IS '작업 제목';
COMMENT ON COLUMN cms.image_work.json_data IS '캔버스 아이템/스타일/이미지 등 편집 상태 JSON 직렬화 값';
COMMENT ON COLUMN cms.image_work.created_at IS '생성일시';
COMMENT ON COLUMN cms.image_work.updated_at IS '수정일시';

-- 사용자별 목록 조회(updated_at desc)가 빈번하므로 복합 인덱스 생성
CREATE INDEX idx_image_work_created_by_updated_at ON cms.image_work (created_by, updated_at DESC);


-- drop table cms.media;
CREATE TABLE cms.media (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_id     BIGINT NOT NULL UNIQUE,                 -- 실제 파일 (files.file_id)
    media_type  VARCHAR(10) NOT NULL,                   -- VIDEO / AUDIO
    category    VARCHAR(50),                            -- 분류 (자유입력)
    description TEXT,                                   -- 설명
    created_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_media_file FOREIGN KEY (file_id) REFERENCES cms.files(file_id) ON DELETE CASCADE,
    CONSTRAINT chk_media_type CHECK (media_type IN ('VIDEO', 'AUDIO'))
);

COMMENT ON TABLE cms.media IS '미디어관리(비디오/오디오) 메타정보 — 파일 자체는 files 테이블에 저장';
COMMENT ON COLUMN cms.media.id IS '미디어 고유 ID';
COMMENT ON COLUMN cms.media.file_id IS '실제 파일 (files.file_id)';
COMMENT ON COLUMN cms.media.media_type IS '미디어 종류 (VIDEO, AUDIO)';
COMMENT ON COLUMN cms.media.category IS '분류';
COMMENT ON COLUMN cms.media.description IS '설명';
COMMENT ON COLUMN cms.media.created_at IS '생성일시';
COMMENT ON COLUMN cms.media.updated_at IS '수정일시';

-- 목록은 종류 탭 + 분류 필터로 조회하므로 복합 인덱스 생성
CREATE INDEX idx_media_type_category ON cms.media (media_type, category);

-- 이관: 기존 files.file_category='MEDIA' 파일을 media 테이블로 등록
INSERT INTO cms.media (file_id, media_type, created_at, updated_at)
SELECT f.file_id,
       CASE WHEN f.mime_type LIKE 'audio/%' THEN 'AUDIO' ELSE 'VIDEO' END,
       f.created_at, f.created_at
FROM cms.files f
WHERE f.file_category = 'MEDIA'
  AND NOT EXISTS (SELECT 1 FROM cms.media m WHERE m.file_id = f.file_id);
