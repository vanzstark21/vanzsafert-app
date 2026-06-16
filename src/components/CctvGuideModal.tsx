import React from 'react';
import { HelpCircle, ExternalLink, RefreshCw, X } from 'lucide-react';

interface CctvGuideModalProps {
  onClose: () => void;
}

export const CctvGuideModal: React.FC<CctvGuideModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div 
        className="relative bg-slate-900 border border-slate-800/80 rounded-2xl w-full max-w-2xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
          id="close-cctv-guide-btn"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-cyan-500/15 text-cyan-400 rounded-xl">
            <HelpCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-white">Panduan Koneksi CCTV Setempat</h3>
            <p className="text-xs text-slate-400">Cara menyambungkan NVR, DVR, atau Kamera IP fisik Anda ke SafeRT</p>
          </div>
        </div>

        <div className="space-y-5 text-sm text-slate-300 leading-relaxed">
          <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
            <h4 className="font-semibold text-cyan-300 mb-2">💡 Tantangan Utama Protokol RTSP</h4>
            <p className="text-xs text-slate-400">
              Kamera pengawas (IP Camera/DVR) umumnya mentransmisikan video menggunakan protokol <code className="text-amber-400 px-1 py-0.5 bg-amber-500/10 rounded font-mono break-all">rtsp://</code>. Browser web modern (Chrome, Safari, Firefox) <strong>tidak mendukung</strong> pemutaran protokol RTSP secara langsung. 
            </p>
            <p className="text-xs text-slate-400 mt-2">
              Untuk mengatasinya, Anda harus <strong>mentranscoding</strong> feed RTSP menjadi protokol web-friendly seperti <strong>HLS (.m3u8)</strong> atau <strong>MJPEG (.mjpg/stream)</strong>.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-white flex items-center gap-2 mb-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-cyan-500 text-slate-900 text-xs font-bold">1</span>
              Gunakan Transcoder Ringan (Sangat Direkomendasikan)
            </h4>
            <p className="text-xs text-slate-400 mb-2">
              Anda dapat menginstal software transcoder gratis di komputer server lokal, PC Windows, atau Raspberry Pi yang berada di jaringan yang sama dengan kamera CCTV.
            </p>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-800/40 p-3 rounded-lg border border-slate-700/50">
                <b className="text-white block mb-1">Pilihan A: go2rtc / MediaMTX</b>
                <span className="text-slate-400 block mb-2">Sangat ringan, hemat RAM, dan mendukung konversi real-time ultra cepat ke HLS / WebRTC.</span>
                <span className="text-cyan-400">Langkah instalasi:</span>
                <ul className="list-disc pl-4 mt-1 space-y-1 text-slate-400">
                  <li>Download <b>MediaMTX</b> atau <b>go2rtc</b></li>
                  <li>Masukkan rtsp URL Anda di file config</li>
                  <li>Ambil link HLS <code className="font-mono text-[10px] text-cyan-300">http://localhost:8554/mystream/index.m3u8</code></li>
                </ul>
              </div>
              <div className="bg-slate-800/40 p-3 rounded-lg border border-slate-700/50">
                <b className="text-white block mb-1">Pilihan B: HP sebagai IP Cam Demo</b>
                <span className="text-slate-400 block mb-2">Sangat mudah untuk uji coba. Gunakan HP Android/iOS bekas sebagai CCTV server.</span>
                <span className="text-cyan-400">Langkah instalasi:</span>
                <ul className="list-disc pl-4 mt-1 space-y-1 text-slate-400">
                  <li>Download app gratis <b>"IP Webcam"</b> di Play Store</li>
                  <li>Klik "Start Server" di bagian bawah</li>
                  <li>Ambil link MJPEG <code className="font-mono text-[10px] text-cyan-300">http://192.168.x.x:8080/video</code></li>
                </ul>
              </div>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-white flex items-center gap-2 mb-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-cyan-500 text-slate-900 text-xs font-bold">2</span>
              Tambahkan URL Stream ke SafeRT
            </h4>
            <p className="text-xs text-slate-400">
              Setelah mendapatkan URL Web-Friendly, klik tombol <strong>"Tambah Kamera"</strong> di halaman CCTV Monitoring, masukkan detail kamera dan URL Anda. CCTV Anda akan langsung tampil di grid real-time.
            </p>
            <div className="mt-2 p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-xs text-slate-400 space-y-1">
              <p><span className="text-emerald-400">Contoh format URL HLS:</span></p>
              <p className="text-cyan-300 break-all">http://192.168.1.100:8554/kamera-utama/index.m3u8</p>
              <p className="mt-2"><span className="text-emerald-400">Contoh format URL MJPEG:</span></p>
              <p className="text-cyan-300 break-all">http://192.168.1.102:8080/video</p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-white flex items-center gap-2 mb-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-cyan-500 text-slate-900 text-xs font-bold">3</span>
              Penyelesaian Masalah (Troubleshooting)
            </h4>
            <ul className="list-disc pl-4 text-xs text-slate-400 space-y-2">
              <li>
                <strong className="text-white">Kendala Jaringan (CORS):</strong> Pastikan PC pengakses SafeRT dan Server Transcoder CCTV berada dalam satu segmen Wi-Fi atau LAN yang sama.
              </li>
              <li>
                <strong className="text-white">Keamanan HTTPS:</strong> Jika web SafeRT diakses melalui HTTPS, maka URL stream dari CCTV idealnya juga harus menggunakan protokol aman HTTPS agar stream tidak diblok oleh browser karena masalah <i>Mixed Content</i>.
              </li>
              <li>
                <strong className="text-white">RTSP Langsung:</strong> Jika DVR mendukung Direct Web Socket, Anda juga dapat menggunakan player WebRTC yang diletakkan lokal.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800/80 flex justify-end">
          <button 
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-sm text-white transition-colors"
          >
            Mengerti &amp; Hubungkan
          </button>
        </div>
      </div>
    </div>
  );
};
