import React from 'react';
import { Users, X, Info, Shield, Plus, Monitor, Trash, LogOut } from 'lucide-react';
import { Guard } from '../types';

interface OnlineUsersModalProps {
  onClose: () => void;
  onlineGuards: Guard[];
  currentUser: any;
  onSimulateNewUser: () => void;
  onClearSimulatedUsers: () => void;
  onLogout?: () => void;
}

export const OnlineUsersModal: React.FC<OnlineUsersModalProps> = ({
  onClose,
  onlineGuards,
  currentUser,
  onSimulateNewUser,
  onClearSimulatedUsers,
  onLogout
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div 
        className="relative bg-slate-900 border border-slate-800/80 rounded-2xl w-full max-w-md p-6 shadow-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
          id="close-online-users-btn"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-emerald-500/15 text-emerald-400 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-white">Sistem &amp; Perangkat Online</h3>
            <p className="text-xs text-slate-400">Daftar pengguna dan perangkat yang memantau SafeRT saat ini</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Active Devices */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Perangkat Aktif (Real-Time)</span>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                {onlineGuards.filter(g => g.isOnline && !g.isManual).length} Aktif
              </span>
            </h4>

            <div className="space-y-2">
              {onlineGuards.filter(g => g.isOnline && !g.isManual).map((g) => {
                const isMe = (g as any).isCurrentUserDevice;
                if (isMe) {
                  return (
                    <div key={g.id} className="p-3 bg-cyan-950/40 border border-cyan-800/30 rounded-xl flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-base shrink-0">
                          Saya
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-slate-100 truncate">{g.name || 'Tamu / Ops'}</p>
                            <span className="text-[9px] bg-cyan-500/20 text-cyan-300 px-1 rounded uppercase font-semibold">Aktif</span>
                          </div>
                          <p className="text-xs text-slate-400">ID: {g.name.toLowerCase().replace(/\s+/g, '')} &bull; Browser Utama</p>
                          <p className="text-[10px] text-slate-500 italic truncate font-mono">
                            Lokasi: {g.lat && g.lng ? `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}` : 'GPS Aktif'}
                          </p>
                        </div>
                      </div>
                      {onLogout && (
                        <button
                          onClick={() => {
                            onClose();
                            onLogout();
                          }}
                          className="p-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/35 hover:border-red-500/55 text-red-400 hover:text-white rounded-xl transition-all cursor-pointer shrink-0 flex items-center justify-center"
                          title="Keluar dari Sesi"
                        >
                          <LogOut className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={g.id} className="p-3 bg-slate-800/40 border border-slate-800 rounded-xl flex items-center gap-3 transition-colors hover:bg-slate-800/60">
                    {g.photo || g.avatarId ? (
                      <img 
                        src={g.photo || `https://i.pravatar.cc/80?img=${g.avatarId}`} 
                        className="w-10 h-10 rounded-lg object-cover ring-2 ring-emerald-500/20 shrink-0" 
                        alt="" 
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-semibold text-sm shrink-0">
                        {g.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-100 truncate">{g.name}</p>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 live-dot"></span>
                      </div>
                      <p className="text-xs text-slate-400">{g.role} &bull; IP: 192.168.1.{Math.floor(Math.random() * 200 + 10)}</p>
                      <p className="text-[10px] text-slate-500 italic truncate font-mono">
                        Perangkat: {g.phone ? 'Smartphone (Android/iOS)' : 'Monitor Utama'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Connected Manual Guards */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Personil Bertugas Tanpa Perangkat (Offline-Tracker)
            </h4>
            <div className="space-y-1.5">
              {onlineGuards.filter(g => g.isManual).map((g) => (
                <div key={g.id} className="p-2.5 bg-slate-800/20 border border-slate-800/50 rounded-lg flex items-center justify-between text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                    <span><strong>{g.name}</strong> ({g.role})</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono italic">Manual Add</span>
                </div>
              ))}
              {onlineGuards.filter(g => g.isManual).length === 0 && (
                <p className="text-[11px] text-slate-500 italic text-center py-2 bg-slate-950/20 rounded">
                  Tidak ada personil manual aktif saat ini.
                </p>
              )}
            </div>
          </div>

          <div className="p-3 bg-amber-500/15 text-amber-300 rounded-xl text-xs space-y-1">
            <p className="font-semibold flex items-center gap-1.5">
              <Info className="w-4 h-4 shrink-0" />
              Real-Time Sync Aktif
            </p>
            <p className="text-slate-400 leading-relaxed text-[11px]">
              Setiap kali seseorang membuka web ini di HP atau PC yang berbeda, mereka akan otomatis terdaftar sebagai pengguna online, dan posisinya dipantau secara real-time pada <b>Peta Area</b>.
            </p>
          </div>

          {/* Actions for testing */}
          <div className="pt-3 border-t border-slate-800 flex gap-2">
            <button
              onClick={onSimulateNewUser}
              className="flex-1 py-2 px-3 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Simulasikan Perangkat Pengakses
            </button>
            <button
              onClick={onClearSimulatedUsers}
              className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-400 hover:text-white transition-colors"
              title="Bersihkan simulasi"
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
