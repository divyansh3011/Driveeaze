import type { MaintenanceStatus, VehicleStatus } from '../../types';
import type { StatusTone } from '../../components/common/UI';

export const VEHICLE_STATUS_OPTIONS: VehicleStatus[] = [
  'Available',
  'Booked',
  'Maintenance',
  'Breakdown',
  'Inactive',
];

export const VEHICLE_STATUS_TONE: Record<VehicleStatus, StatusTone> = {
  Available: 'success',
  Booked: 'info',
  Maintenance: 'warning',
  Breakdown: 'danger',
  Inactive: 'neutral',
};

export const MAINTENANCE_STATUS_TONE: Record<MaintenanceStatus, StatusTone> = {
  Scheduled: 'info',
  'In Progress': 'warning',
  Completed: 'success',
};

export const VEHICLE_STATUS_GUIDE: Record<VehicleStatus, string> = {
  Available: 'Ready for lesson dispatch and compatible breakdown swaps.',
  Booked: 'Actively assigned to scheduled lessons.',
  Maintenance: 'Blocked from new bookings until service finishes.',
  Breakdown: 'Unavailable for dispatch. Reassign active lessons immediately.',
  Inactive: 'Retired or paused from fleet while preserving full audit history.',
};

export const VEHICLE_TRANSITIONS: Record<VehicleStatus, VehicleStatus[]> = {
  Available: ['Booked', 'Maintenance', 'Breakdown', 'Inactive'],
  Booked: ['Available', 'Maintenance', 'Breakdown', 'Inactive'],
  Maintenance: ['Available', 'Breakdown', 'Inactive'],
  Breakdown: ['Maintenance', 'Available', 'Inactive'],
  Inactive: ['Available', 'Maintenance'],
};
