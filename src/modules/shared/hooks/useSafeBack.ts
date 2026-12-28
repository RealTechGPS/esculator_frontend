import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { canSafelyGoBack, getPreviousPathname } from '@/modules/shared/utils/historyGuard';

export function useSafeBack(fallbackTo: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const canGoBack = canSafelyGoBack();
  const previousPathname = getPreviousPathname(location.pathname);

  const goBack = useCallback(() => {
    if (canSafelyGoBack()) {
      navigate(-1);
      return;
    }
    navigate(fallbackTo);
  }, [navigate, fallbackTo]);

  return { canGoBack, previousPathname, goBack };
}
