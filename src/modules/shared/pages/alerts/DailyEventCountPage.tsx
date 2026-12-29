import { useEffect, useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Activity, AlertTriangle, Cpu, RotateCcw } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/modules/shared/components/ui/button';
import { DatePicker } from '@/modules/shared/components/ui/date-picker';
import { AlertLocationCell } from '@/modules/shared/components/alerts/AlertBadges';
import { DataTable, type ColumnDef } from '@/modules/shared/components/common/DataTable';
import { ExportMenu } from '@/modules/shared/components/common/ExportMenu';
import { FilterDropdown } from '@/modules/shared/components/common/FilterDropdown';
import { PageHeader } from '@/modules/shared/components/common/PageHeader';
import { StatCard } from '@/modules/shared/components/common/StatCard';
import { localDateEndToIso, localDateStartToIso } from '@/modules/shared/constants/alerts';
import { useDailyEventCounts } from '@/modules/shared/queries/alertQueries';
import { useDevices } from '@/modules/shared/queries/deviceQueries';
import { useAllPlaces } from '@/modules/shared/queries/placeQueries';
import { alertService, getAlertErrorMessage } from '@/modules/shared/services/alertService';
import {
  fetchAllPaginatedRows,
  type ExportColumn,
} from '@/modules/shared/utils/tableExport';
import { useAllOrganizations } from '@/modules/super-admin/queries/organizationQueries';
import type { AlertsPanelMode } from '@/modules/shared/pages/alerts/AlertsPage';
import type {
  DailyCountSortField,
  DailyEventCountItem,
} from '@/modules/shared/types/dailyEventCount';
import { ROUTES } from '@/config/routes';

type DateMode = 'all' | 'today' | 'yesterday' | 'date' | 'range';

const VALID_LIMITS = new Set([10, 20, 50]);
const VALID_MODES = new Set<DateMode>(['all', 'today', 'yesterday', 'date', 'range']);
const VALID_SORT_FIELDS = new Set<DailyCountSortField>(['serialNo', 'events', 'alerts']);

export function DailyEventCountPage({
  panelMode = 'user',
  fixedOrgId,
}: {
  panelMode?: AlertsPanelMode;
  fixedOrgId?: string;
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isSuperAdmin = panelMode === 'super-admin';
  const hasFixedOrg = Boolean(fixedOrgId);
  const canFilterOrgAndPlace = panelMode === 'super-admin' || panelMode === 'admin';

  const dashboardRoute = isSuperAdmin
    ? ROUTES.SUPER_ADMIN.DASHBOARD
    : panelMode === 'admin'
    ? ROUTES.ADMIN.DASHBOARD
    : ROUTES.USER.DASHBOARD;
  const alertsRoute = isSuperAdmin
    ? ROUTES.SUPER_ADMIN.ALERTS
    : panelMode === 'admin'
    ? ROUTES.ADMIN.ALERTS
    : ROUTES.USER.ALERTS;

  const [{ todayStr, yesterdayStr }] = useState(() => ({
    todayStr: format(new Date(), 'yyyy-MM-dd'),
    yesterdayStr: format(subDays(new Date(), 1), 'yyyy-MM-dd'),
  }));

  const rawMode = searchParams.get('mode') as DateMode | null;
  const mode: DateMode = rawMode && VALID_MODES.has(rawMode) ? rawMode : 'today';
  const selectedDate = searchParams.get('date') || todayStr;
  const fromParam = searchParams.get('from') || todayStr;
  const toParam = searchParams.get('to') || todayStr;

  const orgId = hasFixedOrg
    ? (fixedOrgId ?? 'ALL')
    : canFilterOrgAndPlace
    ? (searchParams.get('orgId') ?? 'ALL')
    : 'ALL';
  const placeId = canFilterOrgAndPlace ? (searchParams.get('placeId') ?? 'ALL') : 'ALL';
  const deviceId = searchParams.get('deviceId') ?? 'ALL';

  const rawSortBy = searchParams.get('sortBy') as DailyCountSortField | null;
  const sortBy: DailyCountSortField =
    rawSortBy && VALID_SORT_FIELDS.has(rawSortBy) ? rawSortBy : 'events';
  const sortOrder: 'asc' | 'desc' = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';

  const rawPage = Number(searchParams.get('page') ?? '1');
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const rawLimit = Number(searchParams.get('limit') ?? '20');
  const limit = VALID_LIMITS.has(rawLimit) ? rawLimit : 20;

  const { fromDate, toDate } = useMemo(() => {
    if (mode === 'all') return { fromDate: '', toDate: '' };
    if (mode === 'yesterday') return { fromDate: yesterdayStr, toDate: yesterdayStr };
    if (mode === 'date') return { fromDate: selectedDate, toDate: selectedDate };
    if (mode === 'range') return { fromDate: fromParam, toDate: toParam };
    return { fromDate: todayStr, toDate: todayStr };
  }, [mode, todayStr, yesterdayStr, selectedDate, fromParam, toParam]);

  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v || v === 'ALL') next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const { data: orgs = [] } = useAllOrganizations(
    { status: 'all' },
    canFilterOrgAndPlace && !hasFixedOrg
  );
  const { data: places = [], isSuccess: placesLoaded } = useAllPlaces(
    {
      orgId: canFilterOrgAndPlace && orgId !== 'ALL' ? orgId : undefined,
      status: 'all',
    },
    canFilterOrgAndPlace && (!hasFixedOrg || orgId !== 'ALL')
  );

  const isInvalidFixedOrgPlace =
    hasFixedOrg &&
    placesLoaded &&
    placeId !== 'ALL' &&
    places.every((p) => String(p.id) !== String(placeId));

  useEffect(() => {
    if (!isInvalidFixedOrgPlace) return;
    const next = new URLSearchParams(searchParams);
    next.delete('placeId');
    next.delete('deviceId');
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  }, [isInvalidFixedOrgPlace, searchParams, setSearchParams]);

  const effectivePlaceId = isInvalidFixedOrgPlace ? 'ALL' : placeId;

  const { data: devicesData, isSuccess: devicesLoaded } = useDevices(
    {
      page: 1,
      limit: 100,
      status: isSuperAdmin ? 'all' : 'ASSIGNED',
      ...(canFilterOrgAndPlace && orgId !== 'ALL' ? { orgId } : {}),
      ...(canFilterOrgAndPlace && effectivePlaceId !== 'ALL' ? { placeId: effectivePlaceId } : {}),
    },
    !hasFixedOrg || orgId !== 'ALL'
  );
  const devices = devicesData?.items ?? [];

  const isInvalidFixedOrgDevice =
    hasFixedOrg &&
    devicesLoaded &&
    deviceId !== 'ALL' &&
    devices.every((d) => String(d.id) !== String(deviceId));

  useEffect(() => {
    if (!isInvalidFixedOrgDevice) return;
    const next = new URLSearchParams(searchParams);
    next.delete('deviceId');
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  }, [isInvalidFixedOrgDevice, searchParams, setSearchParams]);

  const effectiveDeviceId = isInvalidFixedOrgDevice ? 'ALL' : deviceId;

  const fromIso = fromDate ? localDateStartToIso(fromDate) : undefined;
  const toIso = toDate ? localDateEndToIso(toDate) : undefined;

  const baseQueryParams = {
    ...(fromIso ? { from: fromIso } : {}),
    ...(toIso ? { to: toIso } : {}),
    ...(canFilterOrgAndPlace && orgId !== 'ALL' ? { orgId } : {}),
    ...(canFilterOrgAndPlace && effectivePlaceId !== 'ALL' ? { placeId: effectivePlaceId } : {}),
    ...(effectiveDeviceId !== 'ALL' ? { deviceId: effectiveDeviceId } : {}),
    sortBy,
    sortOrder,
  };

  const { data, isLoading, isError, error, refetch } = useDailyEventCounts(
    { ...baseQueryParams, page, limit },
    !invalidDateRange
  );

  const summary = data?.summary ?? { totalDevices: 0, totalEvents: 0, totalAlerts: 0 };

  const handleSort = (key: string) => {
    if (!VALID_SORT_FIELDS.has(key as DailyCountSortField)) return;
    const nextField = key as DailyCountSortField;
    const nextOrder =
      sortBy === nextField ? (sortOrder === 'asc' ? 'desc' : 'asc') : nextField === 'serialNo' ? 'asc' : 'desc';
    updateParams({ sortBy: nextField, sortOrder: nextOrder });
  };

  const columns: ColumnDef<DailyEventCountItem>[] = [
    {
      key: 'serialNo',
      header: 'Device ID',
      sortable: true,
      render: (r) => (
        <div className="min-w-[140px]">
          <p className="font-mono text-[14px] font-semibold text-slate-900">{r.serialNo}</p>
          {r.deviceName && <p className="max-w-[180px] truncate text-[12px] text-slate-500">{r.deviceName}</p>}
        </div>
      ),
    },
    {
      key: 'place',
      header: 'Location',
      render: (r) =>
        r.place ? <AlertLocationCell name={r.place.name} type={r.place.type} /> : <span className="text-[13px] text-slate-400">Unassigned</span>,
    },
    ...(canFilterOrgAndPlace
      ? [{
          key: 'org',
          header: 'Organization',
          render: (r: DailyEventCountItem) => (
            <span className="block max-w-[180px] truncate text-[14px] font-medium text-slate-800">{r.org?.name || '—'}</span>
          ),
        }]
      : []),
    {
      key: 'events',
      header: 'Events',
      sortable: true,
      render: (r) => <span className="text-[15px] font-bold text-slate-900 tabular-nums">{r.eventsCount}</span>,
    },
    {
      key: 'alerts',
      header: 'Alerts',
      sortable: true,
      render: (r) => (
        <span className={`text-[15px] font-bold tabular-nums ${r.alertsCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
          {r.alertsCount}
        </span>
      ),
    },
  ];

  const hasActiveFilters = mode !== 'today' || (!hasFixedOrg && orgId !== 'ALL') || placeId !== 'ALL' || deviceId !== 'ALL';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily Event Count"
        breadcrumbs={[{ label: 'Dashboard', to: dashboardRoute }, { label: 'Daily Event Count' }]}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Devices" value={invalidDateRange ? 0 : summary.totalDevices} icon={<Cpu className="h-5 w-5" />} accentColor="primary" />
        <StatCard title="Total Events" value={invalidDateRange ? 0 : summary.totalEvents} icon={<Activity className="h-5 w-5" />} accentColor="accent" />
        <StatCard title="Total Alerts" value={invalidDateRange ? 0 : summary.totalAlerts} icon={<AlertTriangle className="h-5 w-5" />} accentColor="warning" />
      </div>

      <div className="space-y-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-[8px] border border-[#E2E8F0] bg-slate-50 p-1">
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yesterday' },
                { key: 'date', label: 'Date' },
                { key: 'range', label: 'From – To' },
              ] as Array<{ key: DateMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  updateParams({
                    mode: opt.key,
                    date: opt.key === 'date' ? selectedDate : null,
                    from: opt.key === 'range' ? fromParam : null,
                    to: opt.key === 'range' ? toParam : null,
                  })
                }
                className={`cursor-pointer rounded-[6px] px-3 py-1.5 text-xs font-semibold transition ${
                  mode === opt.key ? 'bg-[#123B32] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'date' && (
              <DatePicker
                ariaLabel="Select date"
                value={selectedDate}
                onChange={(v) => updateParams({ date: v || todayStr })}
                className="w-44"
              />
            )}
            {mode === 'range' && (
              <>
                <DatePicker
                  label="From"
                  ariaLabel="From date"
                  value={fromParam}
                  onChange={(v) => updateParams({ from: v || todayStr })}
                  className="w-48"
                />
                <DatePicker
                  label="To"
                  ariaLabel="To date"
                  value={toParam}
                  onChange={(v) => updateParams({ to: v || todayStr })}
                  className="w-48"
                />
              </>
            )}
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-3 border-t border-[#F1F5F9] pt-3 sm:grid-cols-2 ${canFilterOrgAndPlace ? (hasFixedOrg ? 'lg:grid-cols-3' : 'lg:grid-cols-4') : 'lg:grid-cols-2'}`}>
          {canFilterOrgAndPlace && !hasFixedOrg && (
            <FilterDropdown
              value={orgId}
              onChange={(v) => updateParams({ orgId: v, placeId: 'ALL', deviceId: 'ALL' })}
              allLabel="All Organizations"
              options={orgs.map((o) => ({ label: o.name, value: o.id }))}
            />
          )}
          {canFilterOrgAndPlace && (
            <FilterDropdown
              value={placeId}
              onChange={(v) => updateParams({ placeId: v, deviceId: 'ALL' })}
              allLabel="All Locations"
              options={places.map((p) => ({ label: p.name, value: p.id }))}
            />
          )}
          <FilterDropdown
            value={deviceId}
            onChange={(v) => updateParams({ deviceId: v })}
            allLabel="All Devices"
            options={devices.map((d) => ({
              label: d.name ? `${d.serialNo} · ${d.name}` : d.serialNo,
              value: d.id,
            }))}
          />
          <div className="flex items-center gap-2 sm:justify-end">
            <FilterDropdown
              value={String(limit)}
              onChange={(v) => updateParams({ limit: v === 'ALL' ? '20' : v })}
              allLabel="20"
              options={[
                { label: '10 / page', value: '10' },
                { label: '20 / page', value: '20' },
                { label: '50 / page', value: '50' },
              ]}
              className="w-32"
            />
            {hasActiveFilters && (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {invalidDateRange && (
          <p className="text-xs text-red-600">
            From date must be earlier than or equal to To date.
          </p>
        )}
      </div>

      <DataTable
        data={invalidDateRange ? [] : (data?.items ?? [])}
        columns={columns}
        keyExtractor={(r) => r.deviceId}
        isLoading={isLoading && !invalidDateRange}
        exportAction={
          <ExportMenu<DailyEventCountItem>
            fileBase={
              mode === 'all' ? 'daily-event-count-all' : `daily-event-count-${fromDate}-to-${toDate}`
            }
            title="Daily Event Count"
            subtitle={mode === 'all' ? 'All dates' : `Date range: ${fromDate} to ${toDate}`}
            sheetName="Daily Event Count"
            disabled={isLoading || isError || invalidDateRange || summary.totalDevices === 0}
            columns={
              [
                { header: 'Device ID', accessor: (r) => r.serialNo },
                { header: 'Device Name', accessor: (r) => r.deviceName ?? '' },
                { header: 'Location', accessor: (r) => r.place?.name ?? '' },
                ...(canFilterOrgAndPlace
                  ? [{ header: 'Organization', accessor: (r: DailyEventCountItem) => r.org?.name ?? '' }]
                  : []),
                { header: 'Events', accessor: (r) => r.eventsCount, isNumber: true },
                { header: 'Alerts', accessor: (r) => r.alertsCount, isNumber: true },
              ] satisfies ExportColumn<DailyEventCountItem>[]
            }
            getRows={() =>
              fetchAllPaginatedRows(async (exportPage, exportLimit) => {
                const res = await alertService.getDailyEventCounts({
                  ...baseQueryParams,
                  page: exportPage,
                  limit: exportLimit,
                });
                return { items: res.items, totalPages: res.pagination.totalPages || 1 };
              })
            }
          />
        }
        isError={isError && !invalidDateRange}
        errorMessage={getAlertErrorMessage(error, 'Unable to load daily event counts.')}
        onRetry={() => void refetch()}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        page={data?.pagination.page ?? page}
        pageSize={data?.pagination.limit ?? limit}
        total={invalidDateRange ? 0 : (data?.pagination.total ?? 0)}
        totalPages={invalidDateRange ? 1 : Math.max(1, data?.pagination.totalPages ?? 1)}
        onPageChange={(nextPage) => updateParams({ page: String(nextPage) }, false)}
        emptyTitle="No devices found"
        onRowClick={(r) => {
          const params = new URLSearchParams({
            deviceId: r.deviceId,
            ...(fromDate ? { from: fromDate } : {}),
            ...(toDate ? { to: toDate } : {}),
            ...(canFilterOrgAndPlace && orgId !== 'ALL' ? { orgId } : {}),
          });
          navigate(`${alertsRoute}?${params.toString()}`);
        }}
      />
    </div>
  );
}
