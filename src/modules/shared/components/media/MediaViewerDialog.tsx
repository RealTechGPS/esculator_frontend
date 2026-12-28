import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/modules/shared/components/ui/dialog';
import { AlertSeverityBadge } from '@/modules/shared/components/alerts/AlertBadges';
import { ALERT_TYPE_LABELS } from '@/modules/shared/constants/alerts';
import { buildDirectMediaUrl } from '@/modules/shared/services/mediaService';
import type { MediaFile } from '@/modules/shared/types/media';

interface MediaViewerDialogProps {
  serialNo: string;
  file: MediaFile | null;
  onClose: () => void;
}

export function MediaViewerDialog({
  serialNo,
  file,
  onClose,
}: MediaViewerDialogProps) {
  const [failedKey, setFailedKey] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const resolvedSerial = file?.serialNo || serialNo;
  const currentKey = file ? `${resolvedSerial}:${file.kind}:${file.name}` : '';

  const viewUrl = file ? buildDirectMediaUrl(resolvedSerial, file.kind, file.name) : '';
  const posterUrl =
    file && file.kind === 'video' && file.posterName
      ? buildDirectMediaUrl(resolvedSerial, 'image', file.posterName) || undefined
      : undefined;
  const hasError = Boolean(currentKey) && (failedKey === currentKey || !viewUrl);

  const displayTitle = file
    ? file.title?.trim() || (file.type ? ALERT_TYPE_LABELS[file.type] ?? file.type : file.name)
    : 'Media Preview';
  const occurredTimestamp = file ? file.occurredAt || file.modifiedAt : '';

  useEffect(() => {
    if (!file || file.kind !== 'video' || hasError) return;
    const video = videoRef.current;
    if (!video) return;

    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
    });
  }, [file, hasError, viewUrl]);

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="truncate pr-6 text-base font-semibold">
            {displayTitle}
          </DialogTitle>
        </DialogHeader>

        {file && (
          <div className="space-y-4">
            {hasError ? (
              <div className="flex h-64 items-center justify-center rounded-[10px] border border-dashed border-[#CBD5E1] bg-slate-50 px-4 text-center text-[14px] font-medium text-slate-600">
                Media is not available right now
              </div>
            ) : file.kind === 'image' ? (
              <img
                src={viewUrl}
                alt={displayTitle}
                className="mx-auto max-h-[60vh] w-full rounded-[10px] border border-[#E2E8F0] bg-slate-900 object-contain"
                onError={() => setFailedKey(currentKey)}
              />
            ) : (
              <video
                ref={videoRef}
                controls
                autoPlay
                playsInline
                preload="auto"
                poster={posterUrl}
                src={viewUrl}
                className="mx-auto max-h-[60vh] w-full rounded-[10px] border border-[#E2E8F0] bg-black"
                onError={() => setFailedKey(currentKey)}
              />
            )}

            <div className="space-y-3 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              {(file.severity || file.type || file.scenario !== undefined) && (
                <div className="flex flex-wrap items-center gap-2">
                  {file.severity && <AlertSeverityBadge severity={file.severity} />}
                  {file.type && (
                    <span className="rounded-full border border-slate-300 bg-slate-100 px-3 py-0.5 text-[13px] font-semibold text-slate-800">
                      {ALERT_TYPE_LABELS[file.type] ?? file.type}
                    </span>
                  )}
                  {file.scenario !== undefined && (
                    <span className="text-[13px] font-medium text-slate-600">
                      Scenario {file.scenario}
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 break-words">{displayTitle}</h3>
                {file.description && (
                  <p className="text-[14px] font-medium text-slate-700 break-words">
                    {file.description}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-3 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-medium text-slate-500">Occurred At</p>
                  <p className="text-[14px] font-semibold text-slate-900" title={occurredTimestamp}>
                    {format(new Date(occurredTimestamp), 'dd MMM yyyy, HH:mm:ss')}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-slate-500">Received At</p>
                  <p
                    className="text-[14px] font-semibold text-slate-900"
                    title={file.receivedAt ?? undefined}
                  >
                    {file.receivedAt
                      ? format(new Date(file.receivedAt), 'dd MMM yyyy, HH:mm:ss')
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-slate-500">Event ID</p>
                  <p className="font-mono text-[13px] font-semibold text-slate-900 break-all">
                    {file.eventId || '—'}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-slate-500">Operating Mode</p>
                  <p className="text-[14px] font-semibold capitalize text-slate-900">
                    {file.operatingMode || '—'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="font-medium text-slate-500">File Name</p>
                  <p className="font-mono text-[13px] font-medium text-slate-800 break-all">
                    {file.name}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
