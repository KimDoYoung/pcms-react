import type { ComponentProps } from 'react';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * NoSavePasswordInput 컴포넌트
 * 용도: 화면에는 ●●● 로 가려지지만 브라우저가 "비밀번호를 저장하시겠습니까?" 를 묻지 않는 입력창.
 *       로그인 비밀번호가 아닌 문서 암호(snote 등)처럼 브라우저/비밀번호 관리자에 저장되면 안 되는 값에 사용.
 * 사용법:
 *   <NoSavePasswordInput value={pw} onChange={(e) => setPw(e.target.value)} placeholder="비밀번호" />
 * props:
 *   shadcn Input 의 모든 props (type 제외). type 은 내부에서 항상 "text" 로 고정된다.
 */

type NoSavePasswordInputProps = Omit<ComponentProps<typeof Input>, 'type'>;

const NoSavePasswordInput = ({ className, ...props }: NoSavePasswordInputProps) => (
  // type="password" 는 autocomplete="off" 를 줘도 Chrome 이 저장 팝업을 띄우므로
  // type="text" + -webkit-text-security 로 마스킹만 하여 브라우저의 비밀번호 필드 감지를 피한다.
  <Input
    {...props}
    type="text"
    autoComplete="off"
    autoCorrect="off"
    autoCapitalize="off"
    spellCheck={false}
    data-1p-ignore
    data-lpignore="true"
    data-bwignore
    className={cn('[-webkit-text-security:disc]', className)}
  />
);

export default NoSavePasswordInput;
