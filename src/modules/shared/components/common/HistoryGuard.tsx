import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  armHistoryGuard,
  attachPopstateGuard,
  recordLocationVisit,
} from '@/modules/shared/utils/historyGuard';

/**
 * Keeps a sentinel entry behind the app's history floor and tracks the previous
 * in-app pathname for safe back navigation across all routes.
 */
export function HistoryGuard() {
  const location = useLocation();

  useEffect(() => {
    armHistoryGuard();
    return attachPopstateGuard();
  }, []);

  useEffect(() => {
    recordLocationVisit(location.pathname);
  }, [location.pathname]);

  return null;
}
