export type GuardStatus = 'patrol' | 'duty' | 'break' | 'off';
export type IncidentSeverity = 'tinggi' | 'sedang' | 'rendah';
export type IncidentStatus = 'aktif' | 'proses' | 'selesai';

export interface Guard {
  id: string;
  name: string;
  role: string;
  status: GuardStatus;
  loc: string;
  shift: string;
  phone: string;
  isManual?: boolean;
  isOnline?: boolean;
  lat?: number;
  lng?: number;
  lastActive?: number;
  photo?: string;
  avatarId?: number;
}

export interface Camera {
  id: string;
  name: string;
  status: 'online' | 'offline';
  motion: boolean;
  url?: string;
  custom?: boolean;
}

export interface Zone {
  id: string;
  name: string;
  label: string;
  color: string;
  guardId?: string;
}

export interface Incident {
  id: string;
  title: string;
  severity: IncidentSeverity;
  category: string;
  status: IncidentStatus;
  loc: string;
  time: string;
  desc: string;
  by: string;
  isAduan?: boolean; // True if it is a resident complaint / user report
}

export interface PatrolLog {
  id: string;
  name: string;
  photo?: string;
  zone: string;
  date: string;
  dur: string;
  cp: string;
  status: 'Selesai' | 'Terlewat';
}

export interface Checkpoint {
  id: number;
  code: string;
  name: string;
  icon: string;
  dist: string;
  done: boolean;
  time?: string;
}
