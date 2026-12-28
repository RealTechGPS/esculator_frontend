import { Ban } from 'lucide-react';
import { Button } from '@/modules/shared/components/ui/button';
import { Card } from '@/modules/shared/components/ui/card';
import { ROUTES } from '@/config/routes';
import { useAuth } from '@/modules/shared/hooks/useAuth';
import { useSafeBack } from '@/modules/shared/hooks/useSafeBack';

export function ForbiddenPage() {
  const { isAuthenticated, dashboardRoute } = useAuth();
  const fallbackRoute = isAuthenticated ? dashboardRoute : ROUTES.LOGIN;
  const { goBack } = useSafeBack(fallbackRoute);

  return (
    <Card className="max-w-md p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
        <Ban className="h-6 w-6" />
      </div>
      <h1 className="text-lg font-bold text-slate-900">Access Restricted</h1>
      <p className="mt-2 text-sm text-slate-500">
        You do not have permission to view this section. Contact your administrator if you require access.
      </p>
      <Button variant="outline" className="mt-5" onClick={goBack}>
        Go Back
      </Button>
    </Card>
  );
}
