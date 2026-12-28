import type { AlertSeverity, AlertType, EquipmentType, Pagination } from '@/modules/shared/types';

export type MediaKind = 'image' | 'video';

export interface MediaDevice {
  id: string;
  serialNo: string;
  name: string | null;
  status: string;
  place: {
    id: string;
    name: string;
    type: EquipmentType;
  } | null;
  org: {
    id: string;
    name: string;
  } | null;
}

export interface MediaFile {
  id?: string;
  eventId?: string;
  scenario?: number;
  operatingMode?: string | null;
  type?: AlertType;
  severity?: AlertSeverity;
  title?: string | null;
  description?: string | null;
  name: string;
  kind: MediaKind;
  serialNo?: string;
  size?: number | null;
  modifiedAt: string;
  occurredAt?: string;
  receivedAt?: string;
  contentType: string;
  posterName?: string | null;
}

export interface MediaDeviceListParams {
  search?: string;
  orgId?: string;
  page?: number;
  limit?: number;
}

export interface MediaFileListParams {
  deviceId: string;
  kind: MediaKind;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface MediaDevicesResult {
  items: MediaDevice[];
  pagination: Pagination;
}

export interface MediaFilesResult {
  serialNo?: string;
  items: MediaFile[];
  pagination: Pagination;
  truncated: boolean;
}
