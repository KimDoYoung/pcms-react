/**
 * MobileRouteElement
 *
 * 목적: mobileRouteConfig의 라우트 하나를 실제 화면으로 바꾼다.
 *       Component가 있으면 그것을, 없으면 MobilePlaceholder("준비 중")를 그린다.
 * 사용법: App.tsx에서 MOBILE_ROUTES.map(r => ({ path: r.path, element: <MobileRouteElement route={r} /> }))
 * props:
 *   - route: MobileRoute - mobileRouteConfig의 라우트 정의
 */
import type { MobileRoute } from '@/mobile/mobileRouteConfig'
import MobilePlaceholder from '@/mobile/components/MobilePlaceholder'

export default function MobileRouteElement({ route }: { route: MobileRoute }) {
  const { Component } = route
  if (Component) return <Component />
  return <MobilePlaceholder title={route.title} desktopPath={route.desktopPath} />
}
