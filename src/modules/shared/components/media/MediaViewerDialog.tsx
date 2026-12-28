import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/modules/shared/components/ui/dialog';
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
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="truncate pr-6 text-base font-semibold">
            {file?.name || 'Media Preview'}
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
                alt={file.name}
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

            <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1">
              <p className="font-mono font-medium text-slate-900 break-all">{file.name}</p>
              <p className="text-slate-600">
                {format(new Date(file.modifiedAt), 'dd MMM yyyy, HH:mm:ss')}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
