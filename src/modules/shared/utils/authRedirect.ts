import { ROUTES } from '@/config/routes';
import type { User } from '@/modules/shared/types';

/**
 * Single source of truth for each role's landing/home route.
 * Used on login, PublicRoute, RootRedirect, ForbiddenPage, and NotFoundPage.
 */
export function getHomeRoute(user: User | null, selectedOrgId?: string | null): string {
  if (!user) return ROUTES.LOGIN;

  if (user.role === 'Super Admin') {
    return ROUTES.SUPER_ADMIN.DASHBOARD;
  }

  if (user.role === 'Admin') {
    const orgs = user.orgs ?? [];
    if (orgs.length === 1) {
      return ROUTES.ADMIN.DASHBOARD;
    }
    const hasValidSelection =
      Boolean(selectedOrgId) && orgs.some((o) => o.id === selectedOrgId);
    return hasValidSelection ? ROUTES.ADMIN.DASHBOARD : ROUTES.ADMIN.SELECT_ORGANIZATION;
  }

  return ROUTES.USER.DASHBOARD;
}
