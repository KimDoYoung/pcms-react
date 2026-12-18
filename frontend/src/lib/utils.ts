import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parse, parseISO, isValid } from "date-fns";
import { ko, enUS } from "date-fns/locale";

/**
 * Tailwind CSS 클래스 합치기 유틸리티
 * 조건부 클래스 할당(clsx)과 클래스 중복 제거(twMerge)를 동시에 처리합니다.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 날짜 포맷팅 유틸리티
 * @param dateInput - string 또는 Date 객체 ('yyyy-mm-dd', 'yyyymmdd', ISO 문자열 등)
 * @param time_display - true이면 시간(HH:mm:ss) 포함, 기본값 false
 * @param dayofweek - true이면 요일 포함, 기본값 false
 * @param short - true이면 단축 요일 (토 / Sat), 기본값 false. dayofweek=true일 때만 유효
 * @param english - true이면 영어 요일, 기본값 false. dayofweek=true일 때만 유효
 * @returns 포맷팅된 날짜 문자열 (예: '2026-04-11 14:30:00 (토요일)')
 */
export function formatDate(
  dateInput: string | Date | undefined,
  dayofweek = true,
  short = true,
  english = false,
  time_display = false,
): string {
  if (!dateInput) return "-";

  let date: Date;
  if (dateInput instanceof Date) {
    date = dateInput;
  } else if (dateInput.length === 8) {
    date = parse(dateInput, "yyyyMMdd", new Date());
  } else {
    date = parseISO(dateInput);
  }

  if (!isValid(date)) return "Invalid Date : " + dateInput;

  let result = format(date, "yyyy-MM-dd");

  if (time_display) {
    result += " " + format(date, "HH:mm:ss");
  }

  if (dayofweek) {
    const pattern = short ? "EEE" : "EEEE";
    const locale = english ? enUS : ko;
    result += ` (${format(date, pattern, { locale })})`;
  }

  return result;
}

/**
 * 날짜 문자열에서 요일을 반환합니다.
 * @param dateStr - 'yyyy-mm-dd' 또는 'yyyymmdd' 형식
 * @param short - true이면 단축 요일 (토 / Sat), false이면 전체 (토요일 / Saturday)
 * @param english - true이면 영어, false이면 한국어
 */
export const getDayOfWeek = (dateStr: string, short = false, english = false): string => {
  try {
    const d = dateStr.length === 8
      ? parse(dateStr, "yyyyMMdd", new Date())
      : parseISO(dateStr);
    if (!isValid(d)) return "";
    const pattern = short ? "EEE" : "EEEE";
    const locale = english ? enUS : ko;
    return format(d, pattern, { locale });
  } catch (e) {
    console.error("Invalid date format", e);
    return "";
  }
}

/**
 * Date 또는 날짜 문자열을 yyyymmdd 형식으로 변환합니다.
 * @param input - Date 객체, 'yyyy-mm-dd', 또는 'yyyymmdd' 형식의 문자열
 * @returns 'yyyymmdd' 형식의 날짜 문자열 (예: '20260412')
 */
export const formatYmd = (input: Date | string): string => {
  if (input instanceof Date) {
    return format(input, "yyyyMMdd");
  }
  return input.replace(/\D/g, "");
}

/**
 * Date를 파일명에 쓰기 좋은 yyyyMMdd_HHmmss 형식으로 변환합니다.
 * @param input - Date 객체 또는 epoch millis (예: File.lastModified)
 * @returns 'yyyyMMdd_HHmmss' 형식의 문자열 (예: '20261215_143005')
 */
export function formatTimestamp(input: Date | number): string {
  return format(input, "yyyyMMdd_HHmmss");
}

/**
 * 파일 크기를 사람이 읽기 쉬운 문자열로 변환합니다.
 * @param bytes - 바이트 단위의 파일 크기
 * @returns 포맷팅된 파일 크기 문자열 (예: '1.5 MB', '320.0 KB')
 */
export function formatFileSize(bytes: number) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

/**
 * yyyymmdd / yyyy-MM-dd / Date 입력값을 일 단위로 이동한 yyyymmdd 문자열로 반환합니다.
 */
export function addYmd(input: string | Date, days: number): string {
  const date = addDate(input, days)
  if (!isValid(date)) return ''

  return format(date, 'yyyyMMdd')
}

/**
 * yyyymmdd / yyyy-MM-dd / Date 입력값을 일 단위로 이동한 Date 객체로 반환합니다.
 */
export function addDate(input: string | Date, days: number): Date {
  const normalizedYmd = formatYmd(input)
  if (!/^\d{8}$/.test(normalizedYmd)) return new Date(NaN)

  const date = parse(normalizedYmd, 'yyyyMMdd', new Date())
  if (!isValid(date)) return new Date(NaN)

  date.setDate(date.getDate() + days)
  return date
}

/**
 * 천단위로 콤마를 추가하여 숫자를 포맷팅합니다.
 * @param count 숫자(number) 또는 undefined
 * @param defaultValue count가 undefined일 때 반환할 기본값
 * @returns 포맷팅된 숫자 문자열 또는 기본값
 */
export function formatCount(count: number | undefined, defaultValue = '-'): string {
  if (count === undefined || count === null) return defaultValue
  return count.toLocaleString('en-US')
}
/**
 * 비용(cost) 숫자를 천단위로 콤마를 추가하여 포맷팅합니다.
 * @param cost 숫자(number) 또는 null/undefined
 * @param defaultValue cost가 null/undefined일 때 반환할 기본값 (기본값은 '0')
 * @returns 포맷팅된 비용 문자열 또는 기본값
 */
export function formatCost(cost: number | null | undefined, defaultValue = '0'): string {
  if (cost === undefined || cost === null) return defaultValue
  return cost.toLocaleString('en-US')
}

/**
 * HTTP/HTTPS 환경 모두에서 동작하는 클립보드 텍스트 복사 유틸리티.
 * navigator.clipboard는 보안 컨텍스트(HTTPS 또는 localhost)에서만 동작하므로,
 * 배포 환경이 HTTP(예: http://jskn.iptime.org)인 경우를 위해 execCommand fallback을 둔다.
 * @param text 클립보드에 복사할 문자열
 */
export async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch (err) {
      console.warn('navigator.clipboard 실패, fallback 사용:', err)
    }
  }

  const textArea = document.createElement('textarea')
  textArea.value = text
  textArea.style.position = 'fixed'
  textArea.style.left = '-999999px'
  textArea.style.top = '-999999px'
  document.body.appendChild(textArea)
  textArea.focus()
  textArea.select()
  try {
    const successful = document.execCommand('copy')
    textArea.remove()
    if (!successful) throw new Error('execCommand 복사 실패')
  } catch (err) {
    textArea.remove()
    throw new Error('클립보드 복사 최종 실패: ' + err)
  }
}

/**
 * HTML을 클립보드에 text/html(+ text/plain 대체 텍스트)로 복사한다.
 * 리치 텍스트 에디터(TipTap 등)에서 Ctrl+V 하면 HTML 그대로(예: <img>는 이미지로) 붙여넣어진다.
 * HTTP 배포 환경에서도 동작하도록 navigator.clipboard 대신 copy 이벤트에 데이터를 심는 방식을 fallback으로 둔다.
 * @param html 복사할 HTML 문자열
 * @param plainText HTML을 지원하지 않는 곳에 붙여넣을 때 쓰일 텍스트
 */
export async function copyHtmlToClipboard(html: string, plainText: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        }),
      ])
      return
    } catch (err) {
      console.warn('navigator.clipboard.write 실패, fallback 사용:', err)
    }
  }

  const onCopy = (e: ClipboardEvent) => {
    e.clipboardData?.setData('text/html', html)
    e.clipboardData?.setData('text/plain', plainText)
    e.preventDefault()
  }
  document.addEventListener('copy', onCopy)
  try {
    if (!document.execCommand('copy')) throw new Error('execCommand 복사 실패')
  } finally {
    document.removeEventListener('copy', onCopy)
  }
}

/**
 * 날짜를 "n분 전" 같은 상대 시간 문자열로 포맷팅합니다. 7일 이상 지나면 로케일 날짜로 표시합니다.
 * @param dateString 날짜 문자열 또는 Date
 */
export function formatRelativeTime(dateString: string | Date): string {
  if (!dateString) return ''

  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()

  // 미래의 시간이 간혹 시스템 시간차로 인입될 경우에 대응
  if (diffMs < 0) {
    return '방금 전'
  }

  const diffSec = Math.floor(diffMs / 1000)
  const diffMin = Math.floor(diffSec / 60)
  const diffHr = Math.floor(diffMin / 60)
  const diffDays = Math.floor(diffHr / 24)

  if (diffSec < 60) {
    return '방금 전'
  } else if (diffMin < 60) {
    return `${diffMin}분 전`
  } else if (diffHr < 24) {
    return `${diffHr}시간 전`
  } else if (diffDays < 7) {
    return `${diffDays}일 전`
  } else {
    return date.toLocaleDateString()
  }
}

/**
 * 요소가 화면에 렌더링되어 있는지 여부.
 * 탭 레이아웃은 비활성 탭을 display:none 으로 숨긴 채 마운트를 유지하므로,
 * document/window 전역 단축키 핸들러는 이 함수로 자신이 활성 탭에 속하는지 확인해야 한다.
 */
export function isElementVisible(el: Element | null | undefined): boolean {
  return !!el && el.getClientRects().length > 0
}
