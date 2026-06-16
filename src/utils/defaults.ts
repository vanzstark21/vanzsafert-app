import { Guard, Camera, Zone, Incident, PatrolLog, Checkpoint } from '../types';

export const DEFAULT_GUARDS: Guard[] = [];

export const DEFAULT_CAMERAS: Camera[] = [];

export const DEFAULT_ZONES: Zone[] = [
  { id: 'zA', name: 'Zona A', label: 'Area Depan', color: '#22d3ee', guardId: 'SRT-02' },
  { id: 'zB', name: 'Zona B', label: 'Area Gudang', color: '#10b981', guardId: 'SRT-04' },
  { id: 'zC', name: 'Zona C', label: 'Area Belakang', color: '#f59e0b', guardId: 'SRT-09' },
  { id: 'zD', name: 'Zona D', label: 'Area Parkiran', color: '#a78bfa', guardId: 'SRT-07' },
];

export const DEFAULT_INCIDENTS: Incident[] = [
  { id: '1', title: 'Pintu Gudang Tidak Terkunci', severity: 'tinggi', category: 'akses', status: 'aktif', loc: 'Gudang Logistik', time: '21:35', desc: 'Sensor pintu mendeteksi posisi terbuka di luar jam operasional.', by: 'Otomatis (Sensor)' },
  { id: '2', title: 'Tamu Tanpa Identitas', severity: 'sedang', category: 'akses', status: 'proses', loc: 'Gerbang Utama', time: '20:10', desc: 'Tamu masuk tanpa kartu pengenal terdaftar, sedang diverifikasi.', by: 'Ahmad Fauzi' },
  { id: '3', title: 'Lampu Lorong Mati', severity: 'rendah', category: 'fasilitas', status: 'selesai', loc: 'Gedung A Lt.2', time: '18:42', desc: '3 titik lampu padam, sudah dilaporkan ke teknisi.', by: 'Siti Rahayu' },
  { id: '4', title: 'Anjing Liar di Area', severity: 'rendah', category: 'lainnya', status: 'selesai', loc: 'Halaman Belakang', time: '16:20', desc: 'Hewan liar terdeteksi, sudah diusir petugas.', by: 'Budi Santoso' },
  { id: '5', title: 'Pergerakan Mencurigakan', severity: 'sedang', category: 'pencurian', status: 'proses', loc: 'Parkiran Blok B', time: '22:05', desc: 'AI mendeteksi aktivitas tidak biasa pada kendaraan.', by: 'Sistem AI' },
];

export const DEFAULT_PATROL_LOGS: PatrolLog[] = [
  { id: '1', name: 'Budi Santoso', photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80', zone: 'Zona A', date: '12 Jun', dur: '1:52:10', cp: '6/6', status: 'Selesai' },
  { id: '2', name: 'Dewi Lestari', photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80', zone: 'Zona C', date: '12 Jun', dur: '1:48:20', cp: '6/6', status: 'Selesai' },
  { id: '3', name: 'Ahmad Fauzi', photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80', zone: 'Zona A', date: '11 Jun', dur: '1:32:05', cp: '6/6', status: 'Selesai' },
  { id: '4', name: 'Rizki Ramadhan', photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80', zone: 'Zona D', date: '11 Jun', dur: '1:55:40', cp: '5/6', status: 'Terlewat' },
];

export const DEFAULT_CHECKPOINTS: Checkpoint[] = [
  { id: 1, code: 'SRT-CP-01', name: 'Gerbang Utama', icon: '🚪', dist: '0 m', done: true, time: '21:02' },
  { id: 2, code: 'SRT-CP-02', name: 'Area Parkir', icon: '🅿️', dist: '120 m', done: true, time: '21:11' },
  { id: 3, code: 'SRT-CP-03', name: 'Gedung A - Lobi', icon: '🏢', dist: '340 m', done: false },
  { id: 4, code: 'SRT-CP-04', name: 'Gudang Logistik', icon: '📦', dist: '520 m', done: false },
  { id: 5, code: 'SRT-CP-05', name: 'Halaman Belakang', icon: '🌳', dist: '780 m', done: false },
  { id: 6, code: 'SRT-CP-06', name: 'Pos Pusat', icon: '🛖', dist: '1.1 km', done: false },
];
