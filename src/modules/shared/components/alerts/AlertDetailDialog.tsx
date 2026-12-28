import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ChevronDown, ChevronRight, Copy, ImageIcon, VideoIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/modules/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/modules/shared/components/ui/dialog';
import { ErrorState } from '@/modules/shared/components/common/ErrorState';
import { LoadingSkeleton } from '@/modules/shared/components/common/LoadingSkeleton';
import {
  AlertLocationCell,
  AlertSeverityBadge,
} from '@/modules/shared/components/alerts/AlertBadges';
import { ALERT_TYPE_LABELS } from '@/modules/shared/constants/alerts';
import { useAlert } from '@/modules/shared/queries/alertQueries';
import { getAlertErrorMessage } from '@/modules/shared/services/alertService';
import { buildDirectMediaUrl } from '@/modules/shared/services/mediaService';
import type { AlertSeverity } from '@/modules/shared/types';
import { normalizeApiError } from '@/modules/shared/utils/errorHandler';

interface AlertDetailDialogProps {
  alertId: string;
  isSuperAdmin: boolean;
  onClose: () => void;
}

const SEVERITY_ACCENT: Record<
  AlertSeverity,
  { topBar: string; headerBg: string; headerBorder: string }
> = {
  CRITICAL: {
    topBar: 'bg-red-600',
    headerBg: 'bg-red-50/75',
    headerBorder: 'border-red-200/80',
  },
  WARNING: {
    topBar: 'bg-amber-500',
    headerBg: 'bg-amber-50/75',
    headerBorder: 'border-amber-200/80',
  },
  INFO: {
    topBar: 'bg-sky-600',
    headerBg: 'bg-sky-50/75',
    headerBorder: 'border-sky-200/80',
  },
};

function MediaUnavailableBox() {
  return (
    <div className="flex aspect-video w-full max-h-[340px] items-center justify-center rounded-[10px] border border-dashed border-[#CBD5E1] bg-slate-50 px-4 text-center text-[13px] font-medium text-slate-600">
      Media is not available right now
    </div>
  );
}

export function AlertDetailDialog({
  alertId,
  isSuperAdmin,
  onClose,
}: AlertDetailDialogProps) {
  const open = Boolean(alertId);
  const { data: alert, isLoading, isError, error, refetch } = useAlert(alertId, open);

  const [imgErrorId, setImgErrorId] = useState('');
  const [vidErrorId, setVidErrorId] = useState('');
  const [expandedDetailsId, setExpandedDetailsId] = useState('');
  const [expandedPayloadId, setExpandedPayloadId] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const detailsExpanded = Boolean(alertId) && expandedDetailsId === alertId;
  const payloadExpanded = Boolean(alertId) && expandedPayloadId === alertId;

  const imageUrl = buildDirectMediaUrl(alert?.device?.serialNo, 'image', alert?.imageName);
  const videoUrl = buildDirectMediaUrl(alert?.device?.serialNo, 'video', alert?.videoName);
  const imageFailed = imgErrorId === alertId || !imageUrl;
  const videoFailed = vidErrorId === alertId || !videoUrl;

  useEffect(() => {
    if (!open || !alert?.hasVideo || videoFailed) return;
    const video = videoRef.current;
    if (!video) return;

    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
    });
  }, [open, alert?.id, alert?.hasVideo, videoFailed]);

  useEffect(() => {
    if (!isError || !alertId) return;
    const normalized = normalizeApiError(error);
    if (normalized.status === 403 || normalized.status === 404) {
      toast.error(normalized.message || 'Alert not found.');
      onClose();
    }
  }, [isError, error, alertId, onClose]);

  const handleCopyPayload = async () => {
    if (!alert?.rawPayload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(alert.rawPayload, null, 2));
      toast.success('Payload copied.');
    } catch {
      toast.error('Unable to copy payload.');
    }
  };

  const accent = alert ? SEVERITY_ACCENT[alert.severity] : null;
  const typeLabel = alert ? ALERT_TYPE_LABELS[alert.type] ?? alert.type : '';
  const displayTitle = alert ? alert.title?.trim() || typeLabel : 'Alert Details';
  const showTypeTag = Boolean(
    alert && typeLabel && displayTitle.toLowerCase() !== typeLabel.toLowerCase()
  );
  const hasBothMedia = Boolean(alert?.hasImage && alert?.hasVideo);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-5xl flex-col overflow-hidden p-0 sm:p-0">
        {isLoading ? (
          <div className="overflow-y-auto p-6">
            <DialogTitle className="mb-4">Alert Details</DialogTitle>
            <LoadingSkeleton rows={5} />
          </div>
        ) : isError || !alert ? (
          <div className="overflow-y-auto p-6">
            <DialogTitle className="mb-4">Alert Details</DialogTitle>
            <ErrorState
              message={getAlertErrorMessage(error, 'Unable to load alert details.')}
              onRetry={() => void refetch()}
            />
          </div>
        ) : (
          <>
            <div className={`h-1 w-full shrink-0 ${accent?.topBar ?? 'bg-slate-300'}`} />

            <div
              className={`shrink-0 border-b px-5 pb-4 pt-4 pr-12 sm:px-6 ${
                accent ? `${accent.headerBg} ${accent.headerBorder}` : 'bg-white border-[#E2E8F0]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <AlertSeverityBadge severity={alert.severity} />
                {showTypeTag && (
                  <span className="rounded-full border border-slate-300/80 bg-white/80 px-2.5 py-0.5 text-[12px] font-semibold text-slate-700">
                    {typeLabel}
                  </span>
                )}
              </div>

              <DialogTitle className="mt-2 text-xl font-bold leading-snug tracking-tight text-slate-900 break-words">
                {displayTitle}
              </DialogTitle>

              {alert.description && (
                <p className="mt-1 text-[14px] leading-relaxed text-slate-700 break-words">
                  {alert.description}
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-[#E2E8F0] px-5 py-3.5 sm:grid-cols-4 sm:gap-x-0 sm:divide-x sm:divide-[#E2E8F0] sm:px-6">
                <div className="min-w-0 sm:pr-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Occurred At
                  </p>
                  <p
                    className="mt-0.5 text-[14px] font-semibold tabular-nums text-slate-900"
                    title={alert.occurredAt}
                  >
                    {format(new Date(alert.occurredAt), 'dd MMM yyyy, HH:mm:ss')}
                  </p>
                </div>

                <div className="min-w-0 sm:px-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Location
                  </p>
                  <div className="mt-0.5">
                    <AlertLocationCell name={alert.place?.name} type={alert.place?.type} />
                  </div>
                </div>

                <div className="min-w-0 sm:px-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Device
                  </p>
                  <p
                    className="mt-0.5 truncate text-[14px] font-semibold text-slate-900"
                    title={alert.device?.name || alert.device?.serialNo || undefined}
                  >
                    {alert.device?.name || alert.device?.serialNo || '—'}
                  </p>
                  {alert.device?.name && alert.device?.serialNo && (
                    <p className="truncate font-mono text-[11px] font-medium text-slate-500">
                      {alert.device.serialNo}
                    </p>
                  )}
                </div>

                <div className="min-w-0 sm:pl-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Organization
                  </p>
                  <p
                    className="mt-0.5 truncate text-[14px] font-semibold text-slate-900"
                    title={alert.org?.name ?? undefined}
                  >
                    {alert.org?.name || '—'}
                  </p>
                </div>
              </div>

              <div className="space-y-4 px-5 py-4 sm:px-6">
                {alert.hasImage || alert.hasVideo ? (
                  <div
                    className={`grid grid-cols-1 gap-4 ${
                      hasBothMedia ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
                    }`}
                  >
                    {alert.hasImage && (
                      <div className="space-y-1.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                          Image
                        </p>
                        {imageFailed ? (
                          <MediaUnavailableBox />
                        ) : (
                          <img
                            src={imageUrl}
                            alt={displayTitle}
                            className="aspect-video w-full max-h-[340px] rounded-[10px] border border-[#E2E8F0] bg-slate-950 object-contain"
                            onError={() => setImgErrorId(alertId)}
                          />
                        )}
                      </div>
                    )}

                    {alert.hasVideo && (
                      <div className="space-y-1.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <VideoIcon className="h-3.5 w-3.5 text-slate-400" />
                          Video
                        </p>
                        {videoFailed ? (
                          <MediaUnavailableBox />
                        ) : (
                          <video
                            ref={videoRef}
                            controls
                            autoPlay
                            playsInline
                            preload="auto"
                            src={videoUrl}
                            className="aspect-video w-full max-h-[340px] rounded-[10px] border border-[#E2E8F0] bg-black object-contain"
                            onError={() => setVidErrorId(alertId)}
                          />
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-[13px] font-medium text-slate-500">No media attached</p>
                )}

                <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                  <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC]">
                    <button
                      type="button"
                      aria-expanded={detailsExpanded}
                      onClick={() => setExpandedDetailsId(detailsExpanded ? '' : alertId)}
                      className="flex w-full items-center gap-1.5 px-3.5 py-2.5 text-left text-[13px] font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
                    >
                      {detailsExpanded ? (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-500" />
                      )}
                      More details
                    </button>
                    <div className="collapse-panel" data-open={detailsExpanded}>
                      <div className="collapse-panel-inner">
                        <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] px-3.5 py-3 text-xs sm:grid-cols-3">
                          <div>
                            <p className="font-medium text-slate-500">Received At</p>
                            <p
                              className="mt-0.5 tabular-nums font-medium text-slate-800"
                              title={alert.receivedAt}
                            >
                              {format(new Date(alert.receivedAt), 'dd MMM yyyy, HH:mm:ss')}
                            </p>
                          </div>
                          <div>
                            <p className="font-medium text-slate-500">Notified At</p>
                            <p className="mt-0.5 tabular-nums font-medium text-slate-800">
                              {alert.notifiedAt
                                ? format(new Date(alert.notifiedAt), 'dd MMM yyyy, HH:mm:ss')
                                : 'Pending'}
                            </p>
                          </div>
                          <div>
                            <p className="font-medium text-slate-500">Operating Mode</p>
                            <p className="mt-0.5 font-medium capitalize text-slate-800">
                              {alert.operatingMode || '—'}
                            </p>
                          </div>
                          <div>
                            <p className="font-medium text-slate-500">Scenario</p>
                            <p className="mt-0.5 font-medium text-slate-800">
                              Scenario {alert.scenario}
                            </p>
                          </div>
                          <div className="sm:col-span-2">
                            <p className="font-medium text-slate-500">Event ID</p>
                            <p className="mt-0.5 select-all break-all font-mono font-medium text-slate-800">
                              {alert.eventId}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {isSuperAdmin && alert.rawPayload !== undefined && (
                    <div className="rounded-[10px] border border-[#E2E8F0] bg-white">
                      <div className="flex items-center justify-between px-3.5 py-2">
                        <button
                          type="button"
                          aria-expanded={payloadExpanded}
                          onClick={() => setExpandedPayloadId(payloadExpanded ? '' : alertId)}
                          className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
                        >
                          {payloadExpanded ? (
                            <ChevronDown className="h-4 w-4 text-slate-500" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-500" />
                          )}
                          Raw Payload
                        </button>
                        {payloadExpanded && alert.rawPayload && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleCopyPayload()}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </Button>
                        )}
                      </div>
                      <div className="collapse-panel" data-open={payloadExpanded}>
                        <div className="collapse-panel-inner">
                          <pre className="max-h-56 overflow-auto border-t border-[#E2E8F0] bg-slate-50 p-3 text-[12px] text-slate-900">
                            {JSON.stringify(alert.rawPayload, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
