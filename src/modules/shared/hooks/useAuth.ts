import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/config/routes';
import { queryClient } from '@/modules/shared/queries/queryClient';
import { authService } from '@/modules/shared/services/authService';
import { getHomeRoute } from '@/modules/shared/utils/authRedirect';
import { lockHistoryFloorAtCurrent } from '@/modules/shared/utils/historyGuard';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { clearSession } from '@/redux/slices/authSlice';

export function useAuth() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { user, token, role, selectedOrgId, isAuthenticated, bootstrapping, authError } =
    useAppSelector((s) => s.auth);

  const isSuperAdmin = role === 'Super Admin';
  const isAdmin = role === 'Admin';
  const isUser = Boolean(role && !isSuperAdmin && !isAdmin);

  const dashboardRoute = getHomeRoute(user, selectedOrgId);

  const logout = useCallback(async () => {
    await authService.logout().catch(() => undefined);
    navigate(ROUTES.LOGIN, { replace: true });
    lockHistoryFloorAtCurrent();
    queryClient.clear();
    dispatch(clearSession());
  }, [dispatch, navigate]);

  return {
    user,
    token,
    role,
    isAuthenticated,
    bootstrapping,
    authError,
    isSuperAdmin,
    isAdmin,
    isUser,
    dashboardRoute,
    logout,
  };
}
