import { API_CONFIG } from '@/config/apiConfig';
import { env } from '@/config/env';
import { apiClient } from '@/modules/shared/services/apiClient';
import type { APIResponse, EquipmentType, Pagination } from '@/modules/shared/types';
import type {
  MediaDevice,
  MediaDeviceListParams,
  MediaDevicesResult,
  MediaFile,
  MediaFileListParams,
  MediaFilesResult,
  MediaKind,
} from '@/modules/shared/types/media';
import { normalizeApiError } from '@/modules/shared/utils/errorHandler';

interface BackendMediaDevice {
  id: number | string;
  serialNo: string;
  name: string | null;
  status: string;
  place: { id: number | string; name: string; type: EquipmentType } | null;
  org: { id: number | string; name: string } | null;
}

interface BackendMediaDevicesResponse {
  items: BackendMediaDevice[];
  pagination: Pagination;
}

interface BackendMediaFilesResponse {
  serialNo?: string;
  items: Array<Omit<MediaFile, 'id'> & { id?: number | string }>;
  pagination: Pagination;
  truncated: boolean;
}

function mapDevice(raw: BackendMediaDevice): MediaDevice {
  return {
    id: String(raw.id),
    serialNo: raw.serialNo,
    name: raw.name ?? null,
    status: raw.status,
    place: raw.place
      ? { id: String(raw.place.id), name: raw.place.name, type: raw.place.type }
      : null,
    org: raw.org ? { id: String(raw.org.id), name: raw.org.name } : null,
  };
}

/**
 * Build a direct HTTPS media URL from VITE_MEDIA_BASE_URL:
 *   <VITE_MEDIA_BASE_URL>/<serialNo>/<Images|Videos>/<fileName>
 */
export function buildDirectMediaUrl(
  serialNo: string | null | undefined,
  kind: MediaKind,
  fileName: string | null | undefined
): string {
  const base = env.mediaBaseUrl;
  const cleanSerial = serialNo?.trim() ?? '';
  const cleanName = fileName?.trim() ?? '';
  if (!base || !cleanSerial || !cleanName) return '';
  const folder = kind === 'image' ? 'Images' : 'Videos';
  return `${base}/${encodeURIComponent(cleanSerial)}/${folder}/${encodeURIComponent(cleanName)}`;
}

export function getMediaErrorMessage(error: unknown, fallback: string): string {
  const normalized = normalizeApiError(error, fallback);
  if (normalized.status === 401) {
    return 'Your session has expired. Please log in again.';
  }
  if (normalized.status === 404) {
    return 'Device or media file not found.';
  }
  if (normalized.status === 403) {
    return normalized.message || 'You do not have permission for this action.';
  }
  if (normalized.status === 400) {
    return normalized.message || 'Invalid filter parameters.';
  }
  return normalized.message || fallback;
}

export const mediaService = {
  async listDevices(params?: MediaDeviceListParams): Promise<MediaDevicesResult> {
    const query: Record<string, string | number> = {
      page: params?.page ?? 1,
      limit: params?.limit ?? 100,
    };
    if (params?.search?.trim()) query.search = params.search.trim();
    if (params?.orgId) query.orgId = params.orgId;

    const res = await apiClient.get<APIResponse<BackendMediaDevicesResponse>>(
      API_CONFIG.endpoints.MEDIA.devices,
      { params: query }
    );
    const data = res.data.data;
    return {
      items: (data.items ?? []).map(mapDevice),
      pagination: data.pagination,
    };
  },

  async listFiles(params: MediaFileListParams): Promise<MediaFilesResult> {
    const query: Record<string, string | number> = {
      kind: params.kind,
      page: params.page ?? 1,
      limit: params.limit ?? 24,
    };
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;

    const res = await apiClient.get<APIResponse<BackendMediaFilesResponse>>(
      API_CONFIG.endpoints.MEDIA.files(params.deviceId),
      { params: query }
    );
    const data = res.data.data;
    return {
      serialNo: data.serialNo,
      items: (data.items ?? []).map((item) => ({
        ...item,
        id: item.id !== undefined ? String(item.id) : undefined,
      })),
      pagination: data.pagination,
      truncated: Boolean(data.truncated),
    };
  },
};
