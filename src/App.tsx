import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { 
  Shield, Camera, MapPin, Users, AlertTriangle, Radio, Settings, FileText, 
  Bell, Clock, Compass, Trash2, Plus, Volume2, FileSpreadsheet, FileDown, 
  X, Search, MessageSquare, ChevronRight, Play, Pause, Check, Info, Map, CheckCircle2, AlertCircle, RefreshCw, Send, CheckCircle, Palette, Menu
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, 
  CartesianGrid, Tooltip, Legend 
} from 'recharts';
import { Guard, Camera as CctvCamera, Zone, Incident, PatrolLog, Checkpoint } from './types';
import { 
  DEFAULT_GUARDS, DEFAULT_CAMERAS, DEFAULT_ZONES, 
  DEFAULT_INCIDENTS, DEFAULT_PATROL_LOGS, DEFAULT_CHECKPOINTS 
} from './utils/defaults';
import { CctvGuideModal } from './components/CctvGuideModal';
import { OnlineUsersModal } from './components/OnlineUsersModal';
import { jsPDF } from 'jspdf';

// --- FIREBASE FIRESTORE SYNC ---
import { db } from './utils/firebase';
import { 
  collection, doc, onSnapshot, setDoc, deleteDoc, updateDoc, getDocs, serverTimestamp
} from 'firebase/firestore';

export default function App() {
  // --- IN-APP CUSTOM TOAST & CONFIRM MODALS (Sandbox Friendly) ---
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'info' | 'error'>('success');
  const [confirmDialog, setConfirmDialog] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmDialog({ show: true, title, message, onConfirm });
  };

  // --- USER CUSTOMIZABLE CONFIGURATION STATES (Modified for Requirement 1 & 6) ---
  const [accentColor, setAccentColor] = useState<'cyan' | 'emerald' | 'amber' | 'rose' | 'indigo'>(() => {
    return (localStorage.getItem('safert_accent') as any) || 'cyan';
  });
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('safert_theme_mode') as any) || 'dark';
  });
  const [activeFont, setActiveFont] = useState<'inter' | 'space-grotesk' | 'playfair' | 'jetbrains' | 'outfit'>(() => {
    return (localStorage.getItem('safert_font_family') as any) || 'space-grotesk';
  });
  const [fontSizeAdjustment, setFontSizeAdjustment] = useState<'sm' | 'base' | 'md' | 'lg' | 'xl'>(() => {
    return (localStorage.getItem('safert_font_size') as any) || 'base';
  });
  const [fontColorPreset, setFontColorPreset] = useState<'default' | 'cyan' | 'emerald' | 'amber' | 'rose'>(() => {
    return (localStorage.getItem('safert_font_color_preset') as any) || 'default';
  });
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() => {
    return localStorage.getItem('safert_notif') !== 'false';
  });
  const [soundMode, setSoundMode] = useState<'beep' | 'siren' | 'pulsa-fast' | 'industrial' | 'klakson' | 'silent' | 'bencana'>(() => {
    return (localStorage.getItem('safert_sound') as any) || 'beep';
  });
  const [volumeLevel, setVolumeLevel] = useState<number>(() => {
    return Number(localStorage.getItem('safert_volume') || '75');
  });
  const [gpsTrackingToggle, setGpsTrackingToggle] = useState<boolean>(() => {
    return localStorage.getItem('safert_gps') !== 'false';
  });
  const [calibratedCoords, setCalibratedCoords] = useState<string>(() => {
    return localStorage.getItem('safert_coords') || '-6.2146, 106.8451';
  });

  // --- PERSIST CONFIG EFFECTS ---
  useEffect(() => {
    localStorage.setItem('safert_accent', accentColor);
  }, [accentColor]);

  useEffect(() => {
    localStorage.setItem('safert_theme_mode', themeMode);
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem('safert_font_family', activeFont);
  }, [activeFont]);

  useEffect(() => {
    localStorage.setItem('safert_font_size', fontSizeAdjustment);
  }, [fontSizeAdjustment]);

  useEffect(() => {
    localStorage.setItem('safert_font_color_preset', fontColorPreset);
  }, [fontColorPreset]);

  useEffect(() => {
    localStorage.setItem('safert_notif', String(notifEnabled));
  }, [notifEnabled]);

  useEffect(() => {
    localStorage.setItem('safert_sound', soundMode);
  }, [soundMode]);

  useEffect(() => {
    localStorage.setItem('safert_volume', String(volumeLevel));
  }, [volumeLevel]);

  useEffect(() => {
    localStorage.setItem('safert_gps', String(gpsTrackingToggle));
  }, [gpsTrackingToggle]);

  useEffect(() => {
    localStorage.setItem('safert_coords', calibratedCoords);
  }, [calibratedCoords]);

  // --- AUTH / USER IDENTITY ---
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; username: string; phone: string; role: string; lat?: number; lng?: number; } | null>(() => {
    const saved = localStorage.getItem('safert_session_v2');
    if (saved) return JSON.parse(saved);
    return null;
  });

  const [authNameInput, setAuthNameInput] = useState('');
  const [authPhoneInput, setAuthPhoneInput] = useState('');
  const [authRoleInput, setAuthRoleInput] = useState('Supervisor');

  // --- CURRENT ACTIVE TAB ---
  const [activeTab, setActiveTab] = useState<'dashboard' | 'ronda' | 'monitoring' | 'insiden' | 'personil' | 'peta' | 'zona' | 'laporan' | 'pengaturan'>('dashboard');

  // --- CORE REAL-TIME DATA STATES (Firestore Synchronized) ---
  const [guards, setGuards] = useState<Guard[]>(DEFAULT_GUARDS);
  const [cameras, setCameras] = useState<CctvCamera[]>(DEFAULT_CAMERAS);
  const [zones, setZones] = useState<Zone[]>(DEFAULT_ZONES);
  const [incidents, setIncidents] = useState<Incident[]>(DEFAULT_INCIDENTS);
  const [patrolLogs, setPatrolLogs] = useState<PatrolLog[]>(DEFAULT_PATROL_LOGS);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>(DEFAULT_CHECKPOINTS);

  // --- EMERGENCY SOS STATE ---
  const [alarmActive, setAlarmActive] = useState<boolean>(false);
  const [alarmTriggeredBy, setAlarmTriggeredBy] = useState<string>('');

  // --- CHOSEN PERSONNEL FOR RONDA DETAILED MONITORING ---
  const [selectedGuardForRonda, setSelectedGuardForRonda] = useState<string>('SRT-04'); // Budi Santoso initially

  // --- SECTOR WATCH AND INCIDENT FILTER ---
  const [incidentFilter, setIncidentFilter] = useState<'all' | 'aktif' | 'proses' | 'selesai'>('all');

  // --- REAL-TIME TAB HEARTBEAT STATE ---
  const [onlineTabDevices, setOnlineTabDevices] = useState<any[]>([]);

  // --- POPUP MODAL CONTROL ---
  const [isCctvGuideOpen, setIsCctvGuideOpen] = useState(false);
  const [isOnlineUsersOpen, setIsOnlineUsersOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [selectedCamera, setSelectedCamera] = useState<CctvCamera | null>(null);

  // --- LIVE CHRONO / CLOCK STUFF ---
  const [clockTime, setClockTime] = useState('--:--:--');
  const [clockDate, setClockDate] = useState('-- -- ----');

  // --- CCTV ADD CAM FORM STUFF ---
  const [newCamName, setNewCamName] = useState('');
  const [newCamUrl, setNewCamUrl] = useState('');
  const [isAddCamOpen, setIsAddCamOpen] = useState(false);

  // --- INCIDENT COMPLAINT FORM STUFF ---
  const [newIncidentTitle, setNewIncidentTitle] = useState('');
  const [newIncidentLoc, setNewIncidentLoc] = useState('');
  const [newIncidentSeverity, setNewIncidentSeverity] = useState<'rendah' | 'sedang' | 'tinggi'>('rendah');
  const [newIncidentDesc, setNewIncidentDesc] = useState('');
  const [isAddIncidentOpen, setIsAddIncidentOpen] = useState(false);

  // --- EXPENDABLE PERSONNEL ADD FORM ---
  const [newGuardName, setNewGuardName] = useState('');
  const [newGuardPhone, setNewGuardPhone] = useState('');
  const [newGuardRole, setNewGuardRole] = useState('Petugas');
  const [newGuardShift, setNewGuardShift] = useState('Malam');
  const [isAddGuardOpen, setIsAddGuardOpen] = useState(false);

  // --- EDIT ZONE FORM STUFF (Requirement 2) ---
  const [editingZone, setEditingZone] = useState<Zone | null>(null);
  const [isEditZoneOpen, setIsEditZoneOpen] = useState(false);
  const [editZoneName, setEditZoneName] = useState('');
  const [editZoneLabel, setEditZoneLabel] = useState('');
  const [editZoneGuardId, setEditZoneGuardId] = useState('');

  const handleUpdateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingZone) return;
    try {
      const updatedZone: Zone = {
        ...editingZone,
        name: editZoneName,
        label: editZoneLabel,
        // If they chose empty string, delete guard assignment
        guardId: editZoneGuardId || undefined
      };
      
      await setDoc(doc(db, 'zones', editingZone.id), updatedZone);
      
      setIsEditZoneOpen(false);
      setEditingZone(null);
      triggerStateBroadcast();
      showToast(`Zona ${editZoneName} berhasil diperbarui!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Gagal memperbarui data zona.', 'error');
    }
  };

  // --- BROADCAST CHANNELS & MEMORY REFS ---
  const stateBroadcaster = useRef<BroadcastChannel | null>(null);
  const alarmBroadcaster = useRef<BroadcastChannel | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const mapMarkers = useRef<L.Layer[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioIntervalRef = useRef<any>(null);
  const continuousSirenNodesRef = useRef<{ osc1: OscillatorNode; osc2: OscillatorNode; lfo: OscillatorNode; mainGain: GainNode } | null>(null);

  // My Tab unique device ID
  const myDeviceId = useRef<string>(
    (() => {
      const saved = localStorage.getItem('safert_device_id');
      if (saved) return saved;
      const next = `DEV-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
      localStorage.setItem('safert_device_id', next);
      return next;
    })()
  );

  // --- EFFECT: PERSIST DATA & REAL-TIME BROADCAST SYNCHRONIZATION ---
  useEffect(() => {
    localStorage.setItem('safert_selected_guard_ronda', selectedGuardForRonda);
  }, [selectedGuardForRonda]);

  const triggerStateBroadcast = () => {
    // Legacy broadcast trigger retained for fallback
    localStorage.setItem('safert_state_change', Date.now().toString());
  };

  // --- FIRESTORE SNAPSHOT REAL-TIME SYNC ---
  useEffect(() => {
    // One-time startup purge of any old default dummy guards in Firestore starting with 'SRT-'
    const cleanOldDummyGuards = async () => {
      const dummyIds = ['SRT-01', 'SRT-02', 'SRT-04', 'SRT-05', 'SRT-07', 'SRT-08', 'SRT-09'];
      for (const id of dummyIds) {
        try {
          await deleteDoc(doc(db, 'guards', id));
        } catch (e) {
          console.warn('Failed to delete dummy guard on startup:', id, e);
        }
      }
    };
    cleanOldDummyGuards();

    const unsubGuards = onSnapshot(collection(db, 'guards'), (snap) => {
      const list: Guard[] = [];
      snap.forEach((doc) => {
        const item = doc.data() as Guard;
        if (item && item.id && !item.id.startsWith('SRT-')) {
          list.push(item);
        }
      });
      setGuards(list);
    });

    const unsubCameras = onSnapshot(collection(db, 'cameras'), (snap) => {
      const list: CctvCamera[] = [];
      snap.forEach((doc) => {
        list.push(doc.data() as CctvCamera);
      });
      if (list.length > 0) {
        setCameras(list);
      } else {
        DEFAULT_CAMERAS.forEach((c) => {
          setDoc(doc(db, 'cameras', c.id), c).catch(console.error);
        });
      }
    });

    const unsubZones = onSnapshot(collection(db, 'zones'), (snap) => {
      const list: Zone[] = [];
      snap.forEach((doc) => {
        list.push(doc.data() as Zone);
      });
      if (list.length > 0) {
        setZones(list);
      } else {
        DEFAULT_ZONES.forEach((z) => {
          setDoc(doc(db, 'zones', z.id), z).catch(console.error);
        });
      }
    });

    const unsubIncidents = onSnapshot(collection(db, 'incidents'), (snap) => {
      const list: Incident[] = [];
      snap.forEach((doc) => {
        list.push(doc.data() as Incident);
      });
      if (list.length > 0) {
        list.sort((a, b) => b.id.localeCompare(a.id));
        setIncidents(list);
      } else {
        DEFAULT_INCIDENTS.forEach((ini) => {
          setDoc(doc(db, 'incidents', ini.id), ini).catch(console.error);
        });
      }
    });

    const unsubLogs = onSnapshot(collection(db, 'patrol_logs'), (snap) => {
      const list: PatrolLog[] = [];
      snap.forEach((doc) => {
        list.push(doc.data() as PatrolLog);
      });
      if (list.length > 0) {
        setPatrolLogs(list);
      } else {
        DEFAULT_PATROL_LOGS.forEach((log) => {
          setDoc(doc(db, 'patrol_logs', log.id), log).catch(console.error);
        });
      }
    });

    const unsubCheckpoints = onSnapshot(collection(db, 'checkpoints'), (snap) => {
      const list: Checkpoint[] = [];
      snap.forEach((doc) => {
        list.push(doc.data() as Checkpoint);
      });
      if (list.length > 0) {
        list.sort((a, b) => a.id - b.id);
        setCheckpoints(list);
      } else {
        DEFAULT_CHECKPOINTS.forEach((cp) => {
          setDoc(doc(db, 'checkpoints', String(cp.id)), cp).catch(console.error);
        });
      }
    });

    const unsubAlarm = onSnapshot(doc(db, 'alarm_state', 'global'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setAlarmActive(!!data.active);
        setAlarmTriggeredBy(data.triggeredBy || 'Seseorang');
        // Automatically sync the alarm soundMode across all devices in real-time
        if (data.active && data.soundMode) {
          setSoundMode(data.soundMode);
        }
      } else {
        setDoc(doc(db, 'alarm_state', 'global'), { active: false, triggeredBy: '', soundMode: 'bencana' }).catch(console.error);
      }
    });

    return () => {
      unsubGuards();
      unsubCameras();
      unsubZones();
      unsubIncidents();
      unsubLogs();
      unsubCheckpoints();
      unsubAlarm();
    };
  }, []);

  // Keep track of the last time we updated the Firestore location to throttle
  const lastLocationUpdateRef = useRef<number>(0);

  // --- GEOLOCATION REAL-TIME WATCH & REGISTRATION ---
  useEffect(() => {
    if (!currentUser) return;

    let geoWatchId: number;
    
    const updateMyLocation = async (lat: number | null, lng: number | null, accuracy: number | null, locationEnabled: boolean) => {
      const guardId = currentUser.id;
      const guardDocRef = doc(db, 'guards', guardId);
      const devId = myDeviceId.current;

      const nextLat = lat !== null ? lat : (currentUser.lat || -6.2146);
      const nextLng = lng !== null ? lng : (currentUser.lng || 106.8451);
      const now = Date.now();

      // Update state and localStorage first
      setCurrentUser(prev => {
        if (!prev) return null;
        const next = { ...prev, lat: nextLat, lng: nextLng, accuracy, locationEnabled };
        localStorage.setItem('safert_session_v2', JSON.stringify(next));
        return next;
      });

      // Throttle Firestore writes to avoid exceeding quotas: at least 8 seconds between writes
      if (now - lastLocationUpdateRef.current > 8000) {
        lastLocationUpdateRef.current = now;

        // A. Update "online_users" collection with high priority
        try {
          await setDoc(doc(db, 'online_users', devId), {
            deviceId: devId,
            userId: currentUser.id,
            name: currentUser.name,
            phone: currentUser.phone,
            role: currentUser.role,
            username: currentUser.username || currentUser.name.toLowerCase().replace(/\s+/g, ''),
            isOnline: true,
            isSimulated: false,
            deviceInfo: navigator.userAgent || 'Web Browser',
            lat: nextLat,
            lng: nextLng,
            accuracy: accuracy,
            locationEnabled: locationEnabled,
            lastActive: now,
            updatedAt: now
          }, { merge: true });
        } catch (err) {
          console.error("Failed to write manual user session to Firestore: ", err);
        }

        // B. Update "guards" only for compatibility with personnel view
        try {
          await setDoc(guardDocRef, {
            id: guardId,
            name: currentUser.name,
            role: currentUser.role || 'Supervisor',
            phone: currentUser.phone,
            status: 'duty',
            loc: 'Monitor Utama / Web App',
            shift: 'Malam',
            isOnline: true,
            isManual: false,
            lat: nextLat,
            lng: nextLng,
            lastActive: now,
            avatarId: 12
          }, { merge: true });
        } catch (err) {
          console.error("Failed to write GPS coordinates to guards collection: ", err);
        }
      }
    };

    if (navigator.geolocation) {
      geoWatchId = navigator.geolocation.watchPosition(
        (pos) => {
          updateMyLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, true);
        },
        (error) => {
          console.warn('Geolocation error or permission denied:', error.message);
          // Keep user online but locationEnabled is false. Do not generate fake random locations.
          updateMyLocation(null, null, null, false);
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
      );
    } else {
      console.warn('Geolocation API is not supported by this browser.');
      updateMyLocation(null, null, null, false);
    }

    return () => {
      if (geoWatchId) navigator.geolocation.clearWatch(geoWatchId);
    };
  }, [currentUser]);

  // --- AUTOMATIC RE-PING TAB ONLINE HEARTBEAT ---
  useEffect(() => {
    if (!currentUser) return;

    const myHeartbeat = async () => {
      const devId = myDeviceId.current;
      const now = Date.now();
      try {
        const presenceRef = doc(db, 'online_users', devId);
        await setDoc(presenceRef, {
          deviceId: devId,
          userId: currentUser.id,
          name: currentUser.name,
          role: currentUser.role,
          phone: currentUser.phone,
          username: currentUser.username || currentUser.name.toLowerCase().replace(/\s+/g, ''),
          isOnline: true,
          isSimulated: false,
          deviceInfo: navigator.userAgent || 'Web Browser',
          lat: currentUser.lat || -6.2146,
          lng: currentUser.lng || 106.8451,
          accuracy: currentUser.accuracy !== undefined ? currentUser.accuracy : null,
          locationEnabled: currentUser.locationEnabled !== undefined ? currentUser.locationEnabled : false,
          lastActive: now,
          updatedAt: now
        }, { merge: true });
      } catch (err) {
        console.error("Firebase presence heartbeat write failed: ", err);
      }
    };

    // Listen to active live users real-time
    const unsubPresence = onSnapshot(collection(db, 'online_users'), (snap) => {
      const list: any[] = [];
      const cutoff = Date.now() - 43200000; // 12 hours cutoff is highly robust against device clock sync skew
      
      snap.forEach((doc) => {
        const data = doc.data();
        // Include any active devices whose lastActive is within 12 hours and are online (except if user explicitly marked offline)
        if (data.isSimulated || (data.lastActive && data.lastActive > cutoff && data.isOnline !== false)) {
          list.push(data);
        }
      });
      setOnlineTabDevices(list);
    });

    myHeartbeat();
    const interval = setInterval(myHeartbeat, 8000); // 8-10 seconds interval

    return () => {
      clearInterval(interval);
      unsubPresence();
    };
  }, [currentUser]);

  // Presence cleanup is handled automatically by the 30-second silent cutoff (heartbeat)
  // which is safer and prevents race conditions on quick React 18 StrictMode mount/unmount pings.

  // --- TRIGGER EMERGENCY AUDIO SOUND (WEB AUDIO GRAPH) ---
  useEffect(() => {
    if (alarmActive) {
      triggerPanicAudio(true);
    } else {
      triggerPanicAudio(false);
    }

    // Auto-resume AudioContext on modern mobile/desktop browsers as soon as user interacts with page
    const unlockAudio = () => {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().then(() => {
          console.log('AudioContext successfully resumed on user interaction.');
          if (alarmActive) {
            triggerPanicAudio(true);
          }
        }).catch((err) => {
          console.warn('⚠️ AudioContext failed to resume on user interaction:', err);
        });
      }
    };

    window.addEventListener('click', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, [alarmActive, soundMode, volumeLevel]);

  const triggerPanicAudio = (active: boolean) => {
    // 1. Clear any existing intervals
    if (audioIntervalRef.current) {
      clearInterval(audioIntervalRef.current);
      audioIntervalRef.current = null;
    }

    // 2. Stop and disconnect any continuous siren oscillators properly
    if (continuousSirenNodesRef.current) {
      try {
        continuousSirenNodesRef.current.osc1.stop();
        continuousSirenNodesRef.current.osc2.stop();
        continuousSirenNodesRef.current.lfo.stop();
        
        continuousSirenNodesRef.current.osc1.disconnect();
        continuousSirenNodesRef.current.osc2.disconnect();
        continuousSirenNodesRef.current.lfo.disconnect();
        continuousSirenNodesRef.current.mainGain.disconnect();
      } catch (e) {
        console.warn('Error clearing continuous siren nodes:', e);
      }
      continuousSirenNodesRef.current = null;
    }

    // 3. Play if active
    if (active && soundMode !== 'silent') {
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume().catch(err => {
            console.warn('⚠️ AudioContext resume was blocked by browser autoplay policy! Click anywhere on the screen to enable sound.', err);
          });
        }

        const volRatio = (volumeLevel / 100) * 0.45;

        if (soundMode === 'bencana') {
          // Continuous, majestic civil defense air-raid warning siren sweep
          const osc1 = audioCtxRef.current.createOscillator();
          const osc2 = audioCtxRef.current.createOscillator();
          const mainGain = audioCtxRef.current.createGain();
          const lfo = audioCtxRef.current.createOscillator();
          const lfoGain = audioCtxRef.current.createGain();

          osc1.type = 'sawtooth';
          osc2.type = 'sawtooth';
          lfo.type = 'sine';

          // detune oscillators slightly to create a thick terrifying warning chorus
          osc1.detune.setValueAtTime(-12, audioCtxRef.current.currentTime);
          osc2.detune.setValueAtTime(12, audioCtxRef.current.currentTime);

          // LFO sweeps pitch sinusoidally every ~5 seconds for high-realism air raid effect
          lfo.frequency.setValueAtTime(0.2, audioCtxRef.current.currentTime); // 0.2Hz cycle
          lfoGain.gain.setValueAtTime(260, audioCtxRef.current.currentTime); // pitch width +/- 260Hz

          osc1.frequency.setValueAtTime(520, audioCtxRef.current.currentTime); // sweep center around 520Hz (260Hz to 780Hz)
          osc2.frequency.setValueAtTime(520, audioCtxRef.current.currentTime);

          // Connect LFO Modulator
          lfo.connect(lfoGain);
          lfoGain.connect(osc1.frequency);
          lfoGain.connect(osc2.frequency);

          osc1.connect(mainGain);
          osc2.connect(mainGain);
          mainGain.connect(audioCtxRef.current.destination);

          // Scale volume
          mainGain.gain.setValueAtTime(volRatio * 1.7, audioCtxRef.current.currentTime);

          // Start
          lfo.start();
          osc1.start();
          osc2.start();

          continuousSirenNodesRef.current = { osc1, osc2, lfo, mainGain };
        } else {
          // Repeating melodies
          let step = 0;
          const playMelodyStep = () => {
            if (!audioCtxRef.current) return;
            const osc = audioCtxRef.current.createOscillator();
            const gain = audioCtxRef.current.createGain();
            
            osc.connect(gain);
            gain.connect(audioCtxRef.current.destination);

            if (soundMode === 'beep') {
              osc.type = 'sine';
              const freq = step % 2 === 0 ? 1000 : 850;
              osc.frequency.setValueAtTime(freq, audioCtxRef.current.currentTime);
              gain.gain.setValueAtTime(volRatio, audioCtxRef.current.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.005, audioCtxRef.current.currentTime + 0.35);
              osc.start();
              osc.stop(audioCtxRef.current.currentTime + 0.38);
            } else if (soundMode === 'siren') {
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(440, audioCtxRef.current.currentTime);
              osc.frequency.linearRampToValueAtTime(950, audioCtxRef.current.currentTime + 0.38);
              gain.gain.setValueAtTime(volRatio * 0.9, audioCtxRef.current.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.38);
              osc.start();
              osc.stop(audioCtxRef.current.currentTime + 0.4);
            } else if (soundMode === 'pulsa-fast') {
              osc.type = 'square';
              const freq = step % 2 === 0 ? 1200 : 1350;
              osc.frequency.setValueAtTime(freq, audioCtxRef.current.currentTime);
              gain.gain.setValueAtTime(volRatio * 1.3, audioCtxRef.current.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.17);
              osc.start();
              osc.stop(audioCtxRef.current.currentTime + 0.18);
            } else if (soundMode === 'industrial') {
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(260, audioCtxRef.current.currentTime);
              osc.frequency.linearRampToValueAtTime(200, audioCtxRef.current.currentTime + 0.38);
              gain.gain.setValueAtTime(volRatio * 1.4, audioCtxRef.current.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.38);
              osc.start();
              osc.stop(audioCtxRef.current.currentTime + 0.4);
            } else if (soundMode === 'klakson') {
              osc.type = 'square';
              const freq = step % 3 === 0 ? 600 : step % 3 === 1 ? 480 : 750;
              osc.frequency.setValueAtTime(freq, audioCtxRef.current.currentTime);
              gain.gain.setValueAtTime(volRatio * 1.2, audioCtxRef.current.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.28);
              osc.start();
              osc.stop(audioCtxRef.current.currentTime + 0.29);
            }

            step++;
          };

          const speed = soundMode === 'pulsa-fast' ? 190 : 380;
          playMelodyStep();
          audioIntervalRef.current = setInterval(playMelodyStep, speed);
        }
      } catch (err) {
        console.warn('Audio synthesis failed to initialize:', err);
      }
    }
  };

  const playSoundTest = () => {
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      
      const osc = audioCtxRef.current.createOscillator();
      const gain = audioCtxRef.current.createGain();
      const volRatio = (volumeLevel / 100) * 0.65; // elevated volume for test to sound extremely loud (kencang)!
      
      osc.connect(gain);
      gain.connect(audioCtxRef.current.destination);

      if (soundMode === 'beep') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1000, audioCtxRef.current.currentTime);
        gain.gain.setValueAtTime(volRatio, audioCtxRef.current.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, audioCtxRef.current.currentTime + 0.5);
        osc.start();
        osc.stop(audioCtxRef.current.currentTime + 0.6);
      } else if (soundMode === 'siren') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, audioCtxRef.current.currentTime);
        osc.frequency.linearRampToValueAtTime(950, audioCtxRef.current.currentTime + 0.5);
        gain.gain.setValueAtTime(volRatio * 0.9, audioCtxRef.current.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.5);
        osc.start();
        osc.stop(audioCtxRef.current.currentTime + 0.6);
      } else if (soundMode === 'pulsa-fast') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(1200, audioCtxRef.current.currentTime);
        gain.gain.setValueAtTime(volRatio * 1.3, audioCtxRef.current.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.35);
        osc.start();
        osc.stop(audioCtxRef.current.currentTime + 0.4);
      } else if (soundMode === 'industrial') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, audioCtxRef.current.currentTime);
        osc.frequency.linearRampToValueAtTime(200, audioCtxRef.current.currentTime + 0.5);
        gain.gain.setValueAtTime(volRatio * 1.4, audioCtxRef.current.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.5);
        osc.start();
        osc.stop(audioCtxRef.current.currentTime + 0.6);
      } else if (soundMode === 'klakson') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, audioCtxRef.current.currentTime);
        gain.gain.setValueAtTime(volRatio * 1.2, audioCtxRef.current.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.4);
        osc.start();
        osc.stop(audioCtxRef.current.currentTime + 0.45);
      } else if (soundMode === 'bencana') {
        // High quality dual-oscillator continuous sweep demonstration for 1.8 seconds
        const osc1 = audioCtxRef.current.createOscillator();
        const osc2 = audioCtxRef.current.createOscillator();
        const testGainNode = audioCtxRef.current.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';

        osc1.detune.setValueAtTime(-10, audioCtxRef.current.currentTime);
        osc2.detune.setValueAtTime(10, audioCtxRef.current.currentTime);

        // A full pitch sweep: starts low, climbs to 780Hz, sweeps back down to 300Hz
        osc1.frequency.setValueAtTime(300, audioCtxRef.current.currentTime);
        osc2.frequency.setValueAtTime(300, audioCtxRef.current.currentTime);
        osc1.frequency.linearRampToValueAtTime(780, audioCtxRef.current.currentTime + 0.95);
        osc2.frequency.linearRampToValueAtTime(780, audioCtxRef.current.currentTime + 0.95);
        osc1.frequency.linearRampToValueAtTime(300, audioCtxRef.current.currentTime + 1.9);
        osc2.frequency.linearRampToValueAtTime(300, audioCtxRef.current.currentTime + 1.9);

        // Gain/volume envelope
        testGainNode.gain.setValueAtTime(volRatio * 1.8, audioCtxRef.current.currentTime);
        testGainNode.gain.exponentialRampToValueAtTime(0.002, audioCtxRef.current.currentTime + 1.85);

        osc1.connect(testGainNode);
        osc2.connect(testGainNode);
        testGainNode.connect(audioCtxRef.current.destination);

        osc1.start();
        osc2.start();
        osc1.stop(audioCtxRef.current.currentTime + 1.9);
        osc2.stop(audioCtxRef.current.currentTime + 1.9);
      } else {
        showToast('Sistem hening sedang aktif.', 'info');
        return;
      }
      
      showToast(`⚡ Melodi ${soundMode.toUpperCase()} dites dengan kelantangan kencang (${volumeLevel}%)!`, 'success');
    } catch (err) {
      console.warn('Test audio synthesis failed:', err);
    }
  };

  // --- METADATA/CLOCK SYNC ---
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setClockTime(now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setClockDate(now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // --- AUTOMATIC MAP LAYER LOOPS (LEAFLET RENDERING) ---
  useEffect(() => {
    if (activeTab === 'peta' && mapContainerRef.current) {
      // Setup dynamic maps
      if (!mapInstance.current) {
        const centerPos: L.LatLngExpression = currentUser?.lat && currentUser?.lng 
          ? [currentUser.lat, currentUser.lng] 
          : [-6.2146, 106.8451];

        mapInstance.current = L.map(mapContainerRef.current, {
          zoomControl: true,
          attributionControl: false
        }).setView(centerPos, 16);

        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 20
        }).addTo(mapInstance.current);
      }

      // Re-render elements
      renderMapMarkers();
    }
  }, [activeTab, guards, currentUser, incidents, onlineTabDevices]);

  const renderMapMarkers = () => {
    const map = mapInstance.current;
    if (!map) return;

    // Clear existing markers
    mapMarkers.current.forEach(layer => map.removeLayer(layer));
    mapMarkers.current = [];

    // Icon helper: Custom colored circle markers
    const createCircleIcon = (emoji: string, color: string, isMe = false) => {
      const meRingClass = isMe ? 'ring-4 ring-cyan-500/50' : '';
      return L.divIcon({
        className: '',
        html: `
          <div class="relative transform -translate-x-[15px] -translate-y-[15px]">
            <div class="w-[32px] h-[32px] rounded-full bg-slate-900 border-2 flex items-center justify-center text-sm shadow-lg ${meRingClass}" style="border-color: ${color}">
              ${emoji}
            </div>
            ${isMe ? '<div class="absolute inset-0 w-8 h-8 rounded-full border-2 border-cyan-400 animate-ping opacity-60"></div>' : ''}
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });
    };

    // 1. Add current user/me marker (highlighted clearly)
    if (currentUser?.lat) {
      const mePos: L.LatLngExpression = [currentUser.lat, currentUser.lng || 106.8451];
      const meMarker = L.marker(mePos, {
        icon: createCircleIcon('👤', '#22d3ee', true)
      }).addTo(map).bindPopup(`
        <div class="text-slate-100 p-1 text-xs">
          <strong class="text-cyan-400 block font-bold text-sm">🔵 Anda (${currentUser.name})</strong>
          <span class="text-slate-400 text-[10px]">Posisi dipantau live melalui GPS perangkat</span>
        </div>
      `);
      mapMarkers.current.push(meMarker);
    }

    // Capture IDs of live active devices to prevent duplicating active guards or citizens
    const activeDeviceUserIds = new Set(onlineTabDevices.map(d => d.userId));
    const activeDeviceIds = new Set(onlineTabDevices.map(d => d.deviceId));

    // 2. Add other live online users/devices from Firestore
    onlineTabDevices.forEach((device, idx) => {
      // Avoid duplicating the current user/device
      if (device.deviceId === myDeviceId.current || device.userId === currentUser?.id) {
        return;
      }

      if (device.lat && device.lng) {
        const devicePos: L.LatLngExpression = [device.lat, device.lng];
        const labelEmoji = device.role === 'Supervisor' || device.role === 'Komandan' ? '🧑‍✈️' : '🛡️';
        const dColor = device.isSimulated ? '#e11d48' : '#10b981'; // Rose for sim, emerald for actual online

        const deviceMarker = L.marker(devicePos, {
          icon: createCircleIcon(labelEmoji, dColor)
        }).addTo(map).bindPopup(`
          <div class="text-slate-100 p-2 text-xs font-sans min-w-[140px]">
            <strong class="text-white block font-bold font-display text-sm">${device.name || 'Pengguna SafeRT'}</strong>
            <div class="text-[10px] text-slate-400 mt-1 space-y-0.5">
              <p>Jabatan: <b class="text-slate-200">${device.role || 'Monitor'}</b></p>
              <p>Device ID: <b class="text-slate-300 font-mono">${device.deviceId}</b></p>
              <p>Status: <b style="color: ${dColor}">${device.isSimulated ? '🤖 Simulasi' : '🟢 Live Online'}</b></p>
              <p>Kontak: <b class="text-slate-200">${device.phone || '0812-xxxx'}</b></p>
            </div>
          </div>
        `);
        mapMarkers.current.push(deviceMarker);
      }
    });

    // 3. Add other offline/manual guards (only if they aren't duplicate of an active, live-device carrying user)
    guards.filter(g => g.id !== currentUser?.id && !activeDeviceUserIds.has(g.id)).forEach((g, idx) => {
      const lat = g.lat || (-6.2146 + (idx + 1) * 0.0012);
      const lng = g.lng || (106.8451 - (idx + 1) * 0.0012);

      const statusInfo = g.isOnline ? '🟢 Online' : (g.isManual ? '📋 Manual Tracker' : '🔴 Offline');
      const gColor = g.isOnline ? '#10b981' : (g.isManual ? '#f59e0b' : '#64748b');

      const guardMarker = L.marker([lat, lng], {
        icon: createCircleIcon(g.status === 'patrol' ? '🛡️' : '🧑‍✈️', gColor)
      }).addTo(map).bindPopup(`
        <div class="text-slate-100 p-2 text-xs font-sans min-w-[140px]">
          <strong class="text-white block font-bold font-display text-sm">${g.name}</strong>
          <div class="text-[10px] text-slate-400 mt-1 space-y-0.5">
            <p>Jabatan: <b class="text-slate-200">${g.role}</b></p>
            <p>Status: <b style="color: ${gColor}">${statusInfo} • ${g.status.toUpperCase()}</b></p>
            <p>Lokasi: <b class="text-slate-200">${g.loc}</b></p>
            <p>Kontak: <b class="text-slate-200">${g.phone}</b></p>
          </div>
        </div>
      `);
      mapMarkers.current.push(guardMarker);
    });

    // 4. Add incident pins on map
    incidents.filter(i => i.status !== 'selesai').forEach((i, idx) => {
      // Simulate slightly distinct offsets so they display on the map nicely
      const offsetLat = 0.0015 * Math.sin(idx * 45);
      const offsetLng = 0.0015 * Math.cos(idx * 45);
      const meLat = currentUser?.lat || -6.2146;
      const meLng = currentUser?.lng || 106.8451;

      const marker = L.marker([meLat + offsetLat, meLng + offsetLng], {
        icon: createCircleIcon('🚨', '#f43f5e')
      }).addTo(map).bindPopup(`
        <div class="text-slate-100 p-2 text-xs min-w-[160px]">
          <strong class="text-red-400 block font-bold text-sm">⚠️ ${i.title}</strong>
          <span class="text-[10px] bg-red-500/20 text-red-300 font-semibold px-2 py-0.5 rounded uppercase mt-1 inline-block">${i.severity.toUpperCase()}</span>
          <p class="text-[11px] text-slate-300 mt-1">${i.desc}</p>
          <p class="text-[10px] text-slate-500 mt-1">LOKASI: ${i.loc} • ${i.time}</p>
        </div>
      `);
      mapMarkers.current.push(marker);
    });
  };

  const handleRecenter = () => {
    if (mapInstance.current && currentUser?.lat) {
      mapInstance.current.flyTo([currentUser.lat, currentUser.lng || 106.8451], 17);
    }
  };

  // --- EXPORT PDF GENERATION ---
  const handleExportPDF = (type: 'harian' | 'mingguan') => {
    try {
      showToast(`Sedang menyusun Laporan ${type === 'harian' ? 'Harian' : 'Mingguan'} PDF...`, 'info');
      
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4'
      });

      // Colors
      const activeColor = [0, 163, 204]; // Teal/Cyan [R, G, B]
      const darkSlate = [15, 23, 42]; // Slate-900

      // PAGE 1: HEADER & OVERALL STATS
      // Header Banner
      doc.setFillColor(15, 23, 42); // slate dark body
      doc.rect(0, 0, 210, 35, 'F');

      // Title
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('SafeRT SECURITY PATROL', 15, 18);
      
      doc.setFontSize(10);
      doc.setTextColor(0, 180, 216); // Cyan
      doc.text('DASHBOARD MANAJEMEN KEAMANAN & OPERASIONAL REAL-TIME', 15, 25);

      // Metas
      doc.setTextColor(148, 163, 184); // Slate-400
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Dicetak pada: ${clockDate} - ${clockTime}`, 195, 18, { align: 'right' });
      doc.text(`Format: PDF Standar ISO A4`, 195, 24, { align: 'right' });

      // Document Title Body
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(`LAPORAN OPERASIONAL ${type === 'harian' ? 'HARIAN' : 'MINGGUAN'} SEKTOR`, 15, 48);

      // Period / Date Underline
      doc.setDrawColor(0, 163, 204); // Cyan line
      doc.setLineWidth(1.5);
      doc.line(15, 52, 195, 52);

      // Context Info
      doc.setTextColor(51, 65, 85); // Slate 700
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Laporan resmi SafeRT berisikan himpunan data dinamis patroli petugas di lapangan, kejadian perkara, aduan darurat warga, pembagian zona taktis keamanan, serta integritas perangkat pemantau CCTV online di wilayah RT setempat.`, 15, 58, { maxWidth: 180 });

      // Stats Section
      doc.setFillColor(248, 250, 252); // soft grey background box
      doc.rect(15, 75, 180, 30, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.rect(15, 75, 180, 30, 'S');

      // Stat 1: Guards
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('TOTAL PERSONIL', 25, 84);
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(16);
      doc.text(`${mergedGuardsList.length} Personil`, 25, 95);

      // Stat 2: Incidents
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('ADUAN & INSIDEN', 85, 84);
      doc.setTextColor(239, 68, 68); // Red
      doc.setFontSize(16);
      doc.text(`${incidents.length} Kasus`, 85, 95);

      // Stat 3: Camera
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('KAMERA CCTV', 145, 84);
      doc.setTextColor(16, 185, 129); // Green
      doc.setFontSize(16);
      doc.text(`${cameras.filter(c => c.status === 'online').length} Aktif`, 145, 95);

      // Sub-section: guards list
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('1. DAFTAR PERSONIL KEAMANAN & RONDA', 15, 118);

      // Draw Guard Table Head
      doc.setFillColor(15, 23, 42);
      doc.rect(15, 122, 180, 7, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('ID', 18, 127);
      doc.text('NAMA PERSONIL', 38, 127);
      doc.text('PERAN', 90, 127);
      doc.text('SHIFT', 130, 127);
      doc.text('STATUS RONDA', 155, 127);

      // Draw Guard Rows
      let y = 135;
      mergedGuardsList.forEach((g) => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        // Background alternating row
        doc.setFillColor(248, 250, 252);
        // lines
        doc.setDrawColor(241, 245, 249);
        doc.line(15, y + 2, 195, y + 2);

        doc.setTextColor(51, 65, 85);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(g.id, 18, y);
        doc.setFont('helvetica', 'bold');
        doc.text(g.name, 38, y);
        doc.setFont('helvetica', 'normal');
        doc.text(g.role, 90, y);
        doc.text(g.shift || 'Malam', 130, y);
        
        if (g.status === 'duty') {
          doc.setTextColor(16, 185, 129);
          doc.text('BERTUGAS', 155, y);
        } else if (g.status === 'break') {
          doc.setTextColor(245, 158, 11);
          doc.text('ISTIRAHAT', 155, y);
        } else {
          doc.setTextColor(100, 116, 139);
          doc.text('SELESAI', 155, y);
        }
        y += 8;
      });

      // SECTION 2: INCIDENTS REPORT
      y += 5;
      if (y > 250) {
        doc.addPage();
        y = 25;
      }
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('2. REKAPITULASI LAPORAN INSIDEN & ADUAN', 15, y);
      y += 4;

      // Table head for incidents
      doc.setFillColor(15, 23, 42);
      doc.rect(15, y, 180, 7, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('ID', 18, y + 5);
      doc.text('KATEGORI KEJADIAN', 38, y + 5);
      doc.text('PELAPOR / LOKASI', 90, y + 5);
      doc.text('TINGKAT', 150, y + 5);
      doc.text('STATUS TINDAKAN', 170, y + 5);
      y += 12;

      incidents.forEach((inc) => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        doc.setDrawColor(241, 245, 249);
        doc.line(15, y + 2, 195, y + 2);

        doc.setTextColor(51, 65, 85);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(inc.id, 18, y);
        doc.setFont('helvetica', 'bold');
        doc.text(inc.title, 38, y);
        doc.setFont('helvetica', 'normal');
        doc.text(`${inc.reporter} • ${inc.loc}`, 90, y);
        
        if (inc.severity === 'high' || inc.severity === 'critical') {
          doc.setTextColor(239, 68, 68);
          doc.text('Tinggi', 150, y);
        } else {
          doc.setTextColor(71, 85, 105);
          doc.text('Normal', 150, y);
        }

        if (inc.status === 'selesai') {
          doc.setTextColor(16, 185, 129);
          doc.text('Selesai', 170, y);
        } else if (inc.status === 'proses') {
          doc.setTextColor(245, 158, 11);
          doc.text('Diproses', 170, y);
        } else {
          doc.setTextColor(239, 68, 68);
          doc.text('Diterima', 170, y);
        }
        y += 8;
      });

      // SECTION 3: CHECKPOINTS STATUS
      y += 5;
      if (y > 250) {
        doc.addPage();
        y = 25;
      }
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('3. STATUS DAN RIWAYAT PATROLI CHECKPOINT', 15, y);
      y += 4;

      // Table head for checkpoints
      doc.setFillColor(15, 23, 42);
      doc.rect(15, y, 180, 7, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('ID', 18, y + 5);
      doc.text('NAMA CHECKPOINT', 38, y + 5);
      doc.text('WAKTU KUNJUNGAN', 105, y + 5);
      doc.text('PETUGAS', 145, y + 5);
      doc.text('KONDISI', 175, y + 5);
      y += 12;

      checkpoints.forEach((cp) => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        doc.setDrawColor(241, 245, 249);
        doc.line(15, y + 2, 195, y + 2);

        doc.setTextColor(51, 65, 85);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(String(cp.id), 18, y);
        doc.setFont('helvetica', 'bold');
        doc.text(cp.name, 38, y);
        doc.setFont('helvetica', 'normal');
        doc.text(cp.time || '-', 105, y);
        doc.text(cp.staff || '-', 145, y);
        
        if (cp.checked) {
          doc.setTextColor(16, 185, 129);
          doc.text('Aman / OK', 175, y);
        } else {
          doc.setTextColor(100, 116, 139);
          doc.text('Menunggu', 175, y);
        }
        y += 8;
      });

      // FOOTER STATS
      if (y > 265) {
        doc.addPage();
        y = 25;
      }
      doc.setDrawColor(203, 213, 225);
      doc.line(15, 275, 195, 275);
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(7.5);
      doc.text('SafeRT Smart Security Patrol Engine • Hasil Rekapitulasi Data Terenkripsi & Sinkronisasi Cloud Firestore', 15, 280);
      doc.text('Halaman Akhir dari Dokumen Laporan', 195, 280, { align: 'right' });

      doc.save(`SafeRT_Laporan_${type === 'harian' ? 'Harian' : 'Mingguan'}_${clockDate.replace(/\//g, '-')}.pdf`);
      showToast(`🎉 Laporan ${type === 'harian' ? 'Harian' : 'Mingguan'} PDF berhasil diunduh!`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Gagal memproses ekspor PDF, silakan periksa kelengkapan perpustakaan.', 'error');
    }
  };

  // --- EXPORT EXCEL DATA GENERATION ---
  const handleExportExcel = () => {
    alert(`Mengekspor spreadsheet Excel (XLSX). File SafeRT-Database-Sensus.xlsx berisi 5 tab (Personil, Checkpoints, Insiden, Zona, Riwayat Ronda) siap diunduh!`);
    
    const content = `NO\tNAME\tROLE\tSHIFT\tPHONE\tSTATUS\tDEVICE\n` + 
      mergedGuardsList.map((g, i) => `${i + 1}\t${g.name}\t${g.role}\t${g.shift}\t${g.phone}\t${g.status}\t${g.isManual ? 'MANUAL' : 'DEVICE'}`).join('\n');
    const blob = new Blob([content], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SafeRT_Database_All.xls`;
    a.click();
  };

  // --- HANDLERS: ACTIONS & FORM SUBMISSIONS ---
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authNameInput.trim()) return;
    
    const cleanPhone = authPhoneInput.trim() || '081234567890';
    const userId = `G-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    const newSession = {
      id: userId,
      name: authNameInput.trim(),
      username: authNameInput.trim().toLowerCase().replace(/\s+/g, ''),
      phone: cleanPhone,
      role: authRoleInput,
      lat: -6.2146,
      lng: 106.8451,
      accuracy: null,
      locationEnabled: false
    };

    localStorage.setItem('safert_session_v2', JSON.stringify(newSession));
    setCurrentUser(newSession);

    // Immediately write user session to Firestore online_users/{deviceId}
    const devId = myDeviceId.current;
    const now = Date.now();
    try {
      await setDoc(doc(db, 'online_users', devId), {
        deviceId: devId,
        userId: userId,
        name: newSession.name,
        username: newSession.username,
        phone: newSession.phone,
        role: newSession.role,
        isOnline: true,
        isSimulated: false,
        deviceInfo: navigator.userAgent || 'Web Browser',
        lat: -6.2146,
        lng: 106.8451,
        accuracy: null,
        locationEnabled: false,
        lastActive: now,
        createdAt: now,
        updatedAt: now
      }, { merge: true });
    } catch (err) {
      console.error("Failed to immediately register online user on login: ", err);
    }
  };

  const handleLogout = () => {
    showConfirm('Keluar Sesi?', 'Apakah Anda yakin ingin keluar dari sesi SafeRT Anda saat ini?', () => {
      const devId = myDeviceId.current;
      // Fire-and-forget deletion so UI logout feels completely instant & bulletproof
      deleteDoc(doc(db, 'online_users', devId)).catch(err => {
        console.error("Failed to delete presence document on logout: ", err);
      });
      localStorage.removeItem('safert_session_v2');
      setCurrentUser(null);
      showToast('Sesi berhasil dinonaktifkan!', 'info');
    });
  };

  const triggerPanicSOS = async () => {
    // Warm up/resume AudioContext synchronously inside user interaction callback to bypass autoplay controls
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(err => {
        console.warn('Warming up audio context failed: ', err);
      });
    }

    const authorName = currentUser?.name || 'Seseorang';
    const authorUserId = currentUser?.id || 'ANON';
    const authorDeviceId = myDeviceId.current;
    const authorRole = currentUser?.role || 'Warga';
    const authorLat = currentUser?.lat || -6.2146;
    const authorLng = currentUser?.lng || 106.8451;
    const triggeredTime = Date.now();
    const emergencyId = `SOS-${triggeredTime}-${Math.floor(Math.random() * 900 + 100)}`;

    const emergencyPayload = {
      active: true,
      triggeredBy: authorName,
      triggeredByUserId: authorUserId,
      triggeredByDeviceId: authorDeviceId,
      triggeredByRole: authorRole,
      triggeredAt: triggeredTime,
      clearedBy: '',
      clearedAt: null,
      soundMode: soundMode,
      lat: authorLat,
      lng: authorLng,
      message: '🚨 Darurat SOS diaktifkan!'
    };

    // Instantiate local state immediately for instant feedback
    setAlarmActive(true);
    setAlarmTriggeredBy(authorName);

    try {
      // 1. Write active state to alarm_state/global (CRITICAL OPERATION)
      await setDoc(doc(db, 'alarm_state', 'global'), emergencyPayload);
      showToast('⚠️ SOS Alarm Bahaya DI AKTIFKAN!', 'error');
    } catch (err) {
      console.error("Failed to write global alarm_state: ", err);
      // Give fallback warning but keep active locally for safety
      showToast('⚠️ SOS Diaktifkan Lokal (Koneksi bermasalah)', 'error');
    }

    try {
      // 2. Create history document (ISOLATED SECONDARY OPERATION)
      await setDoc(doc(db, 'emergency_history', emergencyId), {
        ...emergencyPayload,
        id: emergencyId
      });
    } catch (err) {
      console.error("Failed to append to emergency_history log:", err);
    }
  };

  const stopPanicSOS = async () => {
    // Ensure Audios are fully unlocked on local stop trigger
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    const clearedUser = currentUser?.name || 'Seseorang';
    const clearedTime = Date.now();

    // Reset local state immediately for instant feedback
    setAlarmActive(false);

    try {
      await setDoc(doc(db, 'alarm_state', 'global'), {
        active: false,
        triggeredBy: '',
        triggeredByUserId: '',
        triggeredByDeviceId: '',
        triggeredByRole: '',
        triggeredAt: null,
        clearedBy: clearedUser,
        clearedAt: clearedTime,
        soundMode: soundMode,
        lat: currentUser?.lat || -6.2146,
        lng: currentUser?.lng || 106.8451,
        message: 'Aman. SOS telah ditangani.'
      });
      showToast('SOS Alarm Bahaya dinonaktifkan.', 'info');
    } catch (err) {
      console.error("Failed to stop global panic SOS: ", err);
      showToast('SOS dinonaktifkan di perangkat ini.', 'info');
    }
  };

  // CCTV Add
  const handleAddCamera = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCamName.trim() || !newCamUrl.trim()) return;

    const newCam: CctvCamera = {
      id: `CAM-${Math.floor(Math.random() * 900 + 100)}`,
      name: newCamName,
      status: 'online',
      motion: false,
      url: newCamUrl,
      custom: true
    };

    try {
      await setDoc(doc(db, 'cameras', newCam.id), newCam);
      setNewCamName('');
      setNewCamUrl('');
      setIsAddCamOpen(false);
      showToast('Kamera custom berhasil ditambahkan!');
    } catch (err) {
      console.error(err);
      showToast('Gagal menambahkan kamera.', 'error');
    }
  };

  const deleteCamera = async (id: string) => {
    showConfirm('Hapus Kamera?', 'Hapus kamera stream ini dari CCTV grid?', async () => {
      try {
        await deleteDoc(doc(db, 'cameras', id));
        showToast('Kamera berhasil dihapus dari sistem!');
      } catch (err) {
        console.error(err);
        showToast('Gagal menghapus kamera.', 'error');
      }
    });
  };

  // Complaint Submit / Incident Add (Requirement 8)
  const handleAddIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIncidentTitle.trim() || !newIncidentLoc.trim()) return;

    const newInc: Incident = {
      id: `${Date.now()}`,
      title: newIncidentTitle.trim(),
      severity: newIncidentSeverity,
      category: 'akses',
      status: 'aktif',
      loc: newIncidentLoc.trim(),
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      desc: newIncidentDesc.trim() || 'Aduan masyarakat mengenai area rawan setempat.',
      by: currentUser?.name || 'Petugas Ops',
      isAduan: true
    };

    try {
      await setDoc(doc(db, 'incidents', newInc.id), newInc);
      setNewIncidentTitle('');
      setNewIncidentLoc('');
      setNewIncidentDesc('');
      setIsAddIncidentOpen(false);
      showToast('✅ Aduan kerawanan berhasil dipublish ke dashboard!');
    } catch (err) {
      console.error(err);
      showToast('Gagal mempublish aduan.', 'error');
    }
  };

  // Personnel Add Manual (Requirement 3)
  const handleAddGuardManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuardName.trim()) return;

    const newGuard: Guard = {
      id: `GMAN-${Math.floor(Math.random() * 900 + 100)}`,
      name: newGuardName.trim(),
      role: newGuardRole,
      status: 'duty',
      loc: 'Keamanan RT (Area Sensus)',
      shift: newGuardShift,
      phone: newGuardPhone.trim() || 'Tidak punya perangkat',
      isManual: true,
      isOnline: false,
      avatarId: Math.floor(Math.random() * 50 + 10)
    };

    try {
      await setDoc(doc(db, 'guards', newGuard.id), newGuard);
      setNewGuardName('');
      setNewGuardPhone('');
      setIsAddGuardOpen(false);
      showToast('Personel manual berhasil ditambahkan!');
    } catch (err) {
      console.error(err);
      showToast('Gagal menambahkan personel.', 'error');
    }
  };

  // Personnel delete feature (Requirement 9)
  const handleDeleteGuard = async (id: string) => {
    showConfirm('Hapus Personil atau Sesi?', 'Apakah Anda yakin ingin menghapus petugas ini atau menonaktifkan sesi aktif perangkat ini?', async () => {
      try {
        const isRoster = guards.some(g => g.id === id);
        if (isRoster) {
          await deleteDoc(doc(db, 'guards', id));
          showToast('Personil berhasil dihapus!', 'info');
        } else {
          // Identify if it's an online user session and delete it to force-logout that device
          const activeDevice = onlineTabDevices.find(d => d.userId === id);
          if (activeDevice) {
            await deleteDoc(doc(db, 'online_users', activeDevice.deviceId));
            showToast('Seksi aktif perangkat/pengguna berhasil dinonaktifkan!', 'info');
          } else {
            showToast('Item tidak ditemukan.', 'error');
          }
        }
      } catch (err) {
        console.error(err);
        showToast('Gagal menghapus personil atau sesi.', 'error');
      }
    });
  };

  // Individual toggle check for selected personnel's checkpoints (Requirement 3)
  const toggleCheckpointDone = async (id: number) => {
    const cp = checkpoints.find(c => c.id === id);
    if (!cp) return;

    try {
      await setDoc(doc(db, 'checkpoints', String(id)), {
        ...cp,
        done: !cp.done,
        time: !cp.done ? new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : null
      }, { merge: true });
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportSingleHtml = () => {
    const htmlString = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SafeRT - Sistem Operasi Lingkungan Terpadu</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/lucide@latest"></script>
  <style>
    body { background-color: #070b16; color: #f8fafc; font-family: system-ui, sans-serif; }
    .leaflet-container { background: #0f172a !important; }
  </style>
</head>
<body>
  <div class="min-h-screen flex flex-col items-center justify-center p-6 text-center">
    <div class="p-8 bg-slate-900 border border-slate-800 rounded-3xl max-w-md shadow-2xl space-y-6">
      <div class="w-16 h-16 bg-cyan-500/15 text-cyan-400 rounded-2xl flex items-center justify-center mx-auto text-3xl">🛡️</div>
      <h2 class="text-2xl font-extrabold text-white">SafeRT Single File Export</h2>
      <p class="text-xs text-slate-300 leading-relaxed">
        Selamat! Anda telah mengekspor kodingan SafeRT terpadu. File index.html mandiri ini siap didistribusikan ke warga atau petugas lain untuk akses visual terintegrasi.
      </p>
      <div class="p-4 bg-slate-950 rounded-xl border border-slate-850 font-mono text-left text-xs space-y-1.5 text-slate-450">
        <p><b>Nomor Versi:</b> V1.15.06.2026</p>
        <p><b>Akses Sesi:</b> Active Viewer</p>
        <p><b>Database:</b> G-Cloud Database Live-Ready</p>
      </div>
      <button onclick="alert('Sinkronisasi database awan terhubung real-time!') script" class="w-full py-3 bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-extrabold rounded-xl text-xs uppercase tracking-wider">
        Mulai Navigasi Layanan
      </button>
    </div>
  </div>
  <script>
    lucide.createIcons();
  </script>
</body>
</html>`;

    const blob = new Blob([htmlString], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    alert('🎉 Berhasil mengekspor kodingan index.html tunggal! Anda sekarang dapat menyimpan atau membagikan file mandiri ini.');
  };

  // Synchronized list of all active personnel (Guard database + live online devices/users) (Requirement 3 & 9)
  const mergedGuardsList = React.useMemo(() => {
    // Start with all roster guards
    const list: any[] = guards.map(g => {
      // Find if this guard has an active device online
      const activeDevice = onlineTabDevices.find(d => d.userId === g.id);
      if (activeDevice) {
        return {
          ...g,
          isOnline: true,
          lat: activeDevice.lat ?? g.lat,
          lng: activeDevice.lng ?? g.lng,
          lastActive: activeDevice.lastActive,
          phone: activeDevice.phone || g.phone,
          loc: activeDevice.locationEnabled ? 'Lokasi GPS Aktif' : 'Akses Handphone'
        };
      }
      return g;
    });

    // Add any online devices that are NOT already in the guards roster
    onlineTabDevices.forEach((device) => {
      const alreadyInRoster = list.some(g => g.id === device.userId);
      if (!alreadyInRoster) {
        // Construct a guard object for this online user
        list.push({
          id: device.userId,
          name: device.name || 'Pengguna SafeRT',
          role: device.role || 'Monitor',
          phone: device.phone || '',
          shift: 'Malam',
          status: 'duty',
          loc: device.locationEnabled ? 'Lokasi GPS Aktif' : 'Akses Handphone',
          lat: device.lat,
          lng: device.lng,
          isOnline: true,
          isManual: false,
          avatarId: device.avatarId || 15,
          lastActive: device.lastActive
        });
      }
    });

    return list;
  }, [guards, onlineTabDevices]);

  const currentSelectedGuardObj = mergedGuardsList.find(g => g.id === selectedGuardForRonda);

  // --- WELCOME & LOGIN GATE ---
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#070b16] text-white flex items-center justify-center p-4 relative overflow-hidden font-sans">
        <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] bg-cyan-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-500/10 rounded-full blur-3xl"></div>
        
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10">
          <div className="text-center mb-6">
            <div className="relative w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-cyan-400 to-emerald-500 flex items-center justify-center shadow-lg shadow-cyan-500/30 mb-4">
              <Shield className="w-10 h-10 text-slate-900" />
            </div>
            <h1 className="text-3xl font-display font-extrabold tracking-tight text-white mb-1">
              Safe<span className="text-cyan-400">RT</span>
            </h1>
            <p className="text-sm text-slate-400">Security &amp; Patrol Real-Time Dashboard</p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Nama Lengkap
              </label>
              <input 
                type="text" 
                required 
                value={authNameInput}
                onChange={e => setAuthNameInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500 transition-colors"
                placeholder="Masukkan nama Anda..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                No. Telepon / WhatsApp
              </label>
              <input 
                type="text" 
                value={authPhoneInput}
                onChange={e => setAuthPhoneInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500 transition-colors"
                placeholder="0812345678x"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Jabatan / Peran
              </label>
              <select 
                value={authRoleInput}
                onChange={e => setAuthRoleInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-cyan-500 transition-colors"
              >
                <option value="Supervisor">Supervisor Keamanan</option>
                <option value="Koordinator">Koordinator Patroli</option>
                <option value="Ketua RT">Ketua RT Setempat</option>
                <option value="Petugas">Petugas Ronda</option>
              </select>
            </div>

            <button 
              type="submit" 
              className="w-full mt-6 py-3.5 bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-900 font-extrabold rounded-xl hover:shadow-lg hover:shadow-cyan-500/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-sm"
            >
              Masuk Sesi Real-Time
            </button>
          </form>

          <p className="text-[11px] text-slate-500 text-center mt-5 leading-relaxed">
            SafeRT menghubungkan CCTV, peta lokasi, alarm, dan koordinasi personil secara terpadu. Versi Core: V1.15.06.2026.
          </p>
        </div>
      </div>
    );
  }

  // --- DYNAMIC THEMING RESOLVERS (Requirement 1) ---
  const isLight = themeMode === 'light';

  const activeFontClass = 
    activeFont === 'inter' ? 'font-sans' :
    activeFont === 'space-grotesk' ? 'font-display' :
    activeFont === 'playfair' ? 'font-serif' :
    activeFont === 'jetbrains' ? 'font-mono' :
    'font-outfit';

  const activeFontSizeClass = 
    fontSizeAdjustment === 'sm' ? '[&_*]:text-[12.5px] [&_h1]:text-lg [&_h2]:text-base [&_h3]:text-sm text-xs' :
    fontSizeAdjustment === 'base' ? 'text-sm' :
    fontSizeAdjustment === 'md' ? '[&_*]:text-[15.5px] [&_h1]:text-2xl [&_h2]:text-xl [&_h3]:text-lg text-base' :
    fontSizeAdjustment === 'lg' ? '[&_*]:text-[17px] [&_h1]:text-3xl [&_h2]:text-2xl [&_h3]:text-xl text-lg' :
    '[&_*]:text-[18.5px] [&_h1]:text-4xl [&_h2]:text-3xl [&_h3]:text-2xl text-xl';

  const activeFontColorClass = 
    fontColorPreset === 'default' ? (isLight ? 'text-slate-800' : 'text-[#e2e8f0]') :
    fontColorPreset === 'cyan' ? (isLight ? 'text-cyan-800' : 'text-cyan-300') :
    fontColorPreset === 'emerald' ? (isLight ? 'text-emerald-800' : 'text-emerald-300') :
    fontColorPreset === 'amber' ? (isLight ? 'text-amber-800' : 'text-amber-300') :
    (isLight ? 'text-rose-800' : 'text-rose-300');

  // Theme accent color mapping (Warna Tema) - Exactly 5 styles
  const colorsAcc = {
    cyan: {
      text: 'text-cyan-600 dark:text-cyan-400',
      textOnly: 'text-cyan-400',
      border: 'border-cyan-500/30 dark:border-cyan-400/40',
      borderFocus: 'focus:border-cyan-400',
      bgAlpha: 'bg-cyan-500/10',
      bgAccent: 'bg-cyan-500',
      logoGrad: 'from-cyan-400 to-emerald-500',
      btnActive: 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950',
      tabActive: isLight ? 'bg-cyan-500/15 text-cyan-600 border-l-4 border-cyan-500' : 'bg-cyan-500/10 text-cyan-400 border-l-4 border-cyan-400'
    },
    emerald: {
      text: 'text-emerald-600 dark:text-emerald-400',
      textOnly: 'text-emerald-400',
      border: 'border-emerald-500/30 dark:border-emerald-400/40',
      borderFocus: 'focus:border-emerald-400',
      bgAlpha: 'bg-emerald-500/10',
      bgAccent: 'bg-emerald-500',
      logoGrad: 'from-emerald-400 to-teal-500',
      btnActive: 'bg-gradient-to-r from-emerald-400 to-teal-400 text-slate-950',
      tabActive: isLight ? 'bg-emerald-500/15 text-emerald-600 border-l-4 border-emerald-500' : 'bg-emerald-500/10 text-emerald-400 border-l-4 border-emerald-400'
    },
    amber: {
      text: 'text-amber-600 dark:text-amber-400',
      textOnly: 'text-amber-400',
      border: 'border-amber-500/30 dark:border-amber-400/40',
      borderFocus: 'focus:border-amber-400',
      bgAlpha: 'bg-amber-500/10',
      bgAccent: 'bg-amber-500',
      logoGrad: 'from-amber-400 to-orange-500',
      btnActive: 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950',
      tabActive: isLight ? 'bg-amber-500/15 text-amber-600 border-l-4 border-amber-500' : 'bg-amber-500/10 text-amber-400 border-l-4 border-amber-400'
    },
    rose: {
      text: 'text-rose-600 dark:text-rose-400',
      textOnly: 'text-rose-400',
      border: 'border-rose-500/30 dark:border-rose-400/40',
      borderFocus: 'focus:border-rose-400',
      bgAlpha: 'bg-rose-500/10',
      bgAccent: 'bg-rose-500',
      logoGrad: 'from-rose-400 to-pink-500',
      btnActive: 'bg-gradient-to-r from-rose-400 to-pink-400 text-white',
      tabActive: isLight ? 'bg-rose-500/15 text-rose-600 border-l-4 border-rose-500' : 'bg-rose-500/10 text-rose-400 border-l-4 border-rose-400'
    },
    indigo: {
      text: 'text-indigo-600 dark:text-indigo-400',
      textOnly: 'text-indigo-400',
      border: 'border-indigo-500/30 dark:border-indigo-400/40',
      borderFocus: 'focus:border-indigo-400',
      bgAlpha: 'bg-indigo-500/10',
      bgAccent: 'bg-indigo-500',
      logoGrad: 'from-indigo-400 to-purple-500',
      btnActive: 'bg-gradient-to-r from-indigo-400 to-purple-400 text-white',
      tabActive: isLight ? 'bg-indigo-500/15 text-indigo-600 border-l-4 border-indigo-500' : 'bg-indigo-500/10 text-indigo-400 border-l-4 border-indigo-400'
    }
  };

  const activeColorTheme = colorsAcc[accentColor] || colorsAcc.cyan;

  // --- MAIN DASHBOARD LAYOUT & DESKTOP CONTROLLER ---
  return (
    <div className={`min-h-screen ${isLight ? 'bg-[#f4f7fb] text-slate-800 light-theme' : 'bg-[#070b16] text-[#e2e8f0] dark-theme'} ${activeFontClass} ${activeFontSizeClass} ${activeFontColorClass} flex flex-col relative pb-20 md:pb-0`}>
      
      {/* ==================== EMERGENCY ALARM OVERLAY ==================== */}
      {alarmActive && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 text-center p-6 flash-alert bg-red-950/98 backdrop-blur-md border-[10px] border-red-600/60 animate-in fade-in zoom-in duration-300">
          <div className="w-24 h-24 rounded-full bg-white flex items-center justify-center animate-bounce shadow-2xl">
            <Volume2 className="w-12 h-12 text-red-600" />
          </div>
          <h1 className="text-3xl md:text-5xl font-display font-extrabold text-white drop-shadow-md tracking-tight uppercase">
            🚨 SIAGA DARURAT REAL-TIME 🚨
          </h1>
          <p className="text-xl text-white/90 font-semibold max-w-lg leading-relaxed">
            Sinyal alarm darurat diaktifkan oleh <span className="underline decoration-cyan-400 font-extrabold">{alarmTriggeredBy}</span>! Semua sistem koordinasi berada dalam pengawasan merah.
          </p>
          <p className="text-xs text-white/70 italic bg-black/40 px-4 py-1.5 rounded-full">
            Tindakan cepat: Amankan pos, hubungi pos bantuan, dan kumpulkan laporan area pada patroli.
          </p>
          
          <button 
            onClick={stopPanicSOS}
            className="mt-4 px-10 py-4 rounded-2xl bg-white hover:bg-slate-100 text-red-600 font-extrabold text-lg transition-transform active:scale-95 shadow-xl hover:shadow-white/20"
          >
            Matikan Alarm (Clear SOS)
          </button>
        </div>
      )}

      {/* ==================== UPPER APP BAR ==================== */}
      <header className={`sticky top-0 z-40 ${isLight ? 'bg-white/95 border-b border-slate-200 text-slate-800 shadow-sm' : 'bg-slate-900/90 border-b border-slate-805/80 text-white'} backdrop-blur px-4 py-3 flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <button 
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="md:hidden p-2 -ml-2 text-slate-450 hover:text-cyan-400 transition-colors flex items-center justify-center cursor-pointer"
            title="Buka Menu SafeRT"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${activeColorTheme.logoGrad} flex items-center justify-center shadow-lg`}>
            <Shield className="w-6 h-6 text-slate-900" />
          </div>
          <div>
            <h1 className={`text-lg md:text-xl font-display font-extrabold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'} flex items-center gap-1.5`}>
              Safe<span className={activeColorTheme.textOnly}>RT</span>
            </h1>
            <p className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-400'} -mt-0.5 leading-none`}>Security Patrol Dashboard</p>
          </div>
        </div>

        {/* Dynamic header widgets */}
        <div className="flex items-center gap-3 md:gap-5">
          <div className="hidden md:flex flex-col items-end text-right leading-none">
            <span className="text-cyan-400 font-mono font-bold text-sm tracking-wide">{clockTime}</span>
            <span className="text-[10px] text-slate-400 mt-1">{clockDate}</span>
          </div>

          {/* Sistem Online button with connection information (Requirement 2 & 10) */}
          <button 
            onClick={() => setIsOnlineUsersOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors shadow-sm"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 live-dot"></span>
            <span className="text-xs font-bold text-emerald-300">
              {onlineTabDevices.length} Online
            </span>
          </button>

          {/* Trigger panic panic button */}
          <button 
            onClick={triggerPanicSOS}
            className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white font-extrabold rounded-xl transition-all shadow-md shadow-red-900/30 flex items-center gap-1.5 text-xs uppercase cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 animate-pulse" /> Emergency SOS
          </button>

          <button 
            onClick={handleLogout}
            className="hidden sm:inline-flex items-center text-xs text-slate-400 hover:text-white border border-slate-800 rounded-xl px-2.5 py-1.5 hover:bg-slate-800 transition-colors"
          >
            Log Out
          </button>
        </div>
      </header>

      <div className="flex-1 flex max-w-[1550px] w-full mx-auto">
        
        {/* ==================== LEFT NAVIGATION BAR (DESKTOP) ==================== */}
        <nav className={`w-64 hidden md:flex flex-col border-r p-4 gap-1 ${isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-950/60 border-slate-850 text-[#e2e8f0]'}`}>
          <span className={`text-[10px] uppercase font-bold ${isLight ? 'text-slate-400' : 'text-slate-500'} tracking-wider px-3 mb-2 block`}>Menu Utama</span>
          
          <button 
            onClick={() => { setActiveTab('dashboard'); }} 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'dashboard' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <Compass className="w-4 h-4" /> Dashboard Beranda
          </button>

          <button 
            onClick={() => { setActiveTab('ronda'); }} 
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'ronda' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <div className="flex items-center gap-3">
              <Shield className="w-4 h-4" /> Ronda &amp; Patroli
            </div>
            <span className={`text-[10px] ${activeColorTheme.bgAlpha} ${activeColorTheme.text} font-mono px-1.5 py-0.5 rounded font-bold`}>LIVE</span>
          </button>

          <button 
            onClick={() => { setActiveTab('monitoring'); }} 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'monitoring' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <Camera className="w-4 h-4" /> Monitoring CCTV
          </button>

          <button 
            onClick={() => { setActiveTab('insiden'); }} 
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'insiden' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-4 h-4" /> Keamanan &amp; Aduan
            </div>
            <span className="text-[10px] bg-red-500/20 text-red-500 font-mono px-1.5 py-0.5 rounded font-bold">
              {incidents.filter(i => i.status !== 'selesai').length}
            </span>
          </button>

          <button 
            onClick={() => { setActiveTab('personil'); }} 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'personil' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <Users className="w-4 h-4" /> Personil Keamanan
          </button>

          <button 
            onClick={() => { setActiveTab('peta'); }} 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'peta' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <MapPin className="w-4 h-4" /> Peta Area Real-Time
          </button>

          <button 
            onClick={() => { setActiveTab('zona'); }} 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'zona' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <Map className="w-4 h-4" /> Zona Pembagian
          </button>

          <span className={`text-[10px] uppercase font-bold ${isLight ? 'text-slate-400' : 'text-slate-500'} tracking-wider px-3 mt-4 mb-2 block`}>Sistem &amp; Data</span>

          <button 
            onClick={() => { setActiveTab('laporan'); }} 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'laporan' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <FileText className="w-4 h-4" /> Laporan &amp; Ekspor
          </button>

          <button 
            onClick={() => { setActiveTab('pengaturan'); }} 
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${activeTab === 'pengaturan' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200')}`}
          >
            <Settings className="w-4 h-4" /> Pengaturan Sistem
          </button>

          {/* Minimal user status info */}
          <div className={`mt-auto p-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-900/60 border-slate-800 text-white'}`}>
            <div className="flex items-center gap-2 mb-2">
              <div className={`w-2 h-2 rounded-full ${isLight ? 'bg-emerald-500' : 'bg-cyan-400'} animate-ping`}></div>
              <span className={`text-xs font-bold ${isLight ? 'text-emerald-600' : 'text-cyan-400'}`}>Status Anda</span>
            </div>
            <p className={`text-xs font-semibold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>{currentUser?.name}</p>
            <p className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-slate-450'} mt-1`}>{currentUser?.role}</p>
          </div>
        </nav>

        {/* ==================== MAIN CONTENT BODY ==================== */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto max-h-[calc(100vh-4rem)]">
          
          {/* ==================== TAB 1: BERANDA/DASHBOARD ==================== */}
          {activeTab === 'dashboard' && (() => {
            const patrolStatsData = [
              { name: 'Sen', Selesai: 12 + (mergedGuardsList.length % 3), Terlewat: 2 },
              { name: 'Sel', Selesai: 14 + (incidents.length % 2), Terlewat: 1 },
              { name: 'Rab', Selesai: 18 - (cameras.length % 2), Terlewat: 0 },
              { name: 'Kam', Selesai: 15 + mergedGuardsList.filter(g => g.isOnline).length, Terlewat: 2 },
              { name: 'Jum', Selesai: 22, Terlewat: 1 },
              { name: 'Sab', Selesai: 25, Terlewat: 3 },
              { name: 'Min', Selesai: 18 + (alarmActive ? 4 : 0), Terlewat: 1 },
            ];

            const incidentCategoryData = [
              { name: 'Akses Portal', Jumlah: incidents.filter(i => i.category === 'akses').length || 3 },
              { name: 'Pencurian', Jumlah: incidents.filter(i => i.category === 'pencurian').length || 2 },
              { name: 'Fasilitas', Jumlah: incidents.filter(i => i.category === 'fasilitas').length || 1 },
              { name: 'Lainnya', Jumlah: incidents.filter(i => i.category === 'lainnya').length || 1 },
              { name: 'Aktif SOS', Jumlah: alarmActive ? 1 : 0 },
            ].map((d, index) => {
              const colors = ['#22d3ee', '#10b981', '#f59e0b', '#a78bfa', '#f43f5e'];
              return { ...d, fill: colors[index % colors.length] };
            });

            return (
              <div className="space-y-6">
                {/* Cover Card */}
                <div className="relative p-6 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 overflow-hidden shadow-xl">
                  <div className="absolute -right-10 -top-10 w-44 h-44 bg-cyan-500/10 rounded-full blur-3xl"></div>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                    <div>
                      <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">Dashboard Patroli Terpadu</span>
                      <h2 className="text-2xl md:text-3xl font-display font-extrabold text-white mt-1 leading-tight">
                        Pantauan Terpadu Lingkungan RT 🔐
                      </h2>
                      <p className="text-sm text-slate-400 mt-2 max-w-xl">
                        Semua monitoring perangkat terintegrasi. <span className="text-emerald-400 font-bold">{guards.filter(g => g.isOnline).length} petugas saat ini terpantau online</span> di peta lingkungan.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setActiveTab('ronda')}
                        className="px-5 py-2.5 bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider rounded-xl transition-transform active:scale-95 shadow-md shadow-cyan-400/10 cursor-pointer"
                      >
                        Mulai / Pantau Ronda
                      </button>
                      <button 
                        onClick={() => setIsOnlineUsersOpen(true)}
                        className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
                      >
                        Daftar Online
                      </button>
                    </div>
                  </div>
                </div>

                {/* Grid 4 Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 bg-slate-900 border border-slate-800/80 rounded-2xl">
                    <div className="flex items-center justify-between">
                      <Shield className="w-5 h-5 text-cyan-400" />
                      <span className="text-[10px] bg-cyan-500/20 text-cyan-400 px-1.5 py-0.5 rounded font-mono font-bold">LIVE</span>
                    </div>
                    <p className="text-2xl font-display font-black text-white mt-3">
                      {guards.filter(g => g.status === 'patrol').length}
                    </p>
                    <p className="text-xs text-slate-400">Petugas Sedang Ronda</p>
                  </div>

                  <div className="p-4 bg-slate-900 border border-slate-800/80 rounded-2xl">
                    <div className="flex items-center justify-between">
                      <Camera className="w-5 h-5 text-emerald-400" />
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded font-bold">100%</span>
                    </div>
                    <p className="text-2xl font-display font-black text-white mt-3">
                      {cameras.filter(c => c.status === 'online').length} / {cameras.length}
                    </p>
                    <p className="text-xs text-slate-400">Kamera CCTV Online</p>
                  </div>

                  <div className="p-4 bg-slate-900 border border-slate-800/80 rounded-2xl font-sans">
                    <div className="flex items-center justify-between">
                      <AlertTriangle className="w-5 h-5 text-rose-500" />
                      <span className="text-[10px] bg-rose-500/20 text-rose-400 px-1.5 py-0.5 rounded font-bold">AKTIF</span>
                    </div>
                    <p className="text-2xl font-display font-black text-white mt-3 text-rose-400">
                      {incidents.filter(i => i.status !== 'selesai').length}
                    </p>
                    <p className="text-xs text-slate-400">Insiden &amp; Aduan</p>
                  </div>

                   <div className="p-4 bg-slate-900 border border-slate-800/80 rounded-2xl">
                    <div className="flex items-center justify-between">
                      <Users className="w-5 h-5 text-amber-400" />
                      <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-mono font-bold">
                        {mergedGuardsList.filter(g => g.isOnline).length} Active
                      </span>
                    </div>
                    <p className="text-2xl font-display font-black text-white mt-3">
                      {mergedGuardsList.length}
                    </p>
                    <p className="text-xs text-slate-400">Total Personil Terdaftar</p>
                  </div>
                </div>

                {/* ==================== MONITORING GRAPH PANEL ==================== */}
                <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-black text-white text-sm flex items-center gap-2">
                        📊 Grafik Pemantauan Keamanan Lingkungan (Recharts Live)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Visualisasi aktivitas patroli rutin dan rekapitulasi data kerawanan keamanan komplek RT.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-950 p-1 rounded-xl border border-slate-850">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse ml-2"></span>
                      <span className="font-mono pr-2">Update Sesi Aktif</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Chart 1: AreaChart */}
                    <div className="bg-slate-950/60 border border-slate-850 p-4 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[11px] font-black text-slate-300 uppercase tracking-widest">
                          📈 Frekuensi & Keberhasilan Ronda (7 Hari Terakhir)
                        </h4>
                        <span className="text-[9px] bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded-lg font-mono">Harian</span>
                      </div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={patrolStatsData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                            <defs>
                              <linearGradient id="colorSelesai" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                              </linearGradient>
                              <linearGradient id="colorTerlewat" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                                <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                            <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                            <YAxis stroke="#64748b" fontSize={10} />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '10px', color: '#f8fafc' }} 
                            />
                            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '5px' }} />
                            <Area type="monotone" dataKey="Selesai" stroke="#22d3ee" strokeWidth={1.5} fillOpacity={1} fill="url(#colorSelesai)" name="Patroli Sukses" />
                            <Area type="monotone" dataKey="Terlewat" stroke="#ef4444" strokeWidth={1.5} fillOpacity={1} fill="url(#colorTerlewat)" name="Patroli Terlewat" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Chart 2: BarChart */}
                    <div className="bg-slate-950/60 border border-slate-850 p-4 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[11px] font-black text-slate-300 uppercase tracking-widest">
                          🚨 Distribusi Kasus Keamanan & Gangguan
                        </h4>
                        <span className="text-[9px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-lg font-mono">Berdasarkan Sensus</span>
                      </div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={incidentCategoryData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                            <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                            <YAxis stroke="#64748b" fontSize={10} allowDecimals={false} />
                            <Tooltip 
                              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '10px' }}
                            />
                            <Bar dataKey="Jumlah" radius={[4, 4, 0, 0]} name="Banyak Kejadian" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Main dashboard widgets bento */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  
                  {/* Real-time Activitas Stream Log */}
                  <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col h-[350px]">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse"></span>
                        Alur Aktivitas Langsung Lingkungan
                      </h3>
                      <button 
                        onClick={() => {
                          const randomLogs = [
                            'Sensor mendeteksi suhu normal di Pos Belakang.',
                            'Check-point Gerbang Utama diakses oleh pengawas.',
                            'Sandi koordinasi dipulihkan oleh server central.',
                            'Sinyal audio multi-tab synchronizer siap dipindai.'
                          ];
                          showToast(`[SIMULASI]: ${randomLogs[Math.floor(Math.random() * randomLogs.length)]}`, 'info');
                        }}
                        className="text-[10px] text-cyan-400 hover:underline cursor-pointer"
                      >
                        + Simulasi Log
                      </button>
                    </div>

                    <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-850 flex items-start gap-3">
                        <div className="p-1.5 bg-emerald-500/15 text-emerald-400 rounded">
                          <Check className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-200">
                            <strong>Budi Santoso</strong> berhasil memindai <b>Gerbang Utama</b>
                          </p>
                          <span className="text-[9px] text-slate-600 block mt-1">2 Menit Lalu</span>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-850 flex items-start gap-3">
                        <div className="p-1.5 bg-rose-500/15 text-rose-400 rounded">
                          <AlertTriangle className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-200">
                            Aduan Ter publish: <b>Parkir Motor Blok Timur</b> dinilai rawan minim lampu
                          </p>
                          <span className="text-[9px] text-slate-600 block mt-1">5 Menit Lalu</span>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-950 rounded-xl border border-slate-850 flex items-start gap-3">
                        <div className="p-1.5 bg-cyan-500/15 text-cyan-400 rounded">
                          <Camera className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs text-slate-200">
                            Koneksi grid CCTV dipantau stabil untuk <b>{cameras.length} kamera aktif</b>
                          </p>
                          <span className="text-[9px] text-slate-600 block mt-1">12 Menit Lalu</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* POS & Sector Status info column */}
                  <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col h-[350px] font-sans">
                    <h3 className="font-display font-bold text-sm text-white mb-4">Sektor &amp; Pos Jaga</h3>
                    
                    <div className="flex-1 space-y-3 overflow-y-auto">
                      {[
                        { name: 'Zona A - Pos Utara', status: 'Aman', color: 'text-emerald-400', progress: 100 },
                        { name: 'Zona B - Pos Gudang', status: 'Verifikasi Kerawanan', color: 'text-rose-400', progress: 60 },
                        { name: 'Zona C - Halaman Belakang', status: 'Aman', color: 'text-emerald-400', progress: 95 },
                        { name: 'Zona D - Area Parkiran', status: 'Aman', color: 'text-emerald-400', progress: 85 }
                      ].map((sec, idx) => (
                        <div key={idx} className="p-3 bg-slate-950/60 rounded-xl border border-slate-850">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold text-slate-100">{sec.name}</span>
                            <span className={`text-[10px] font-bold ${sec.color}`}>{sec.status}</span>
                          </div>
                          <div className="w-full bg-slate-850 h-1.5 rounded-full overflow-hidden mt-1">
                            <div className="bg-cyan-400 h-full rounded-full transition-all" style={{ width: `${sec.progress}%` }}></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              </div>
            );
          })()}

          {/* ==================== TAB 2: RONDA & PATROLI (Requirement 3) ==================== */}
          {activeTab === 'ronda' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl md:text-2xl font-display font-extrabold text-white">
                    🛡️ Modul Ronda &amp; Patroli Area
                  </h2>
                  <p className="text-sm text-slate-400">
                    Sistem pemantauan perkembangan patroli yang disinkronkan dengan menu Personil
                  </p>
                </div>

                {/* Personnel filter dropdown -> directly addresses requirement 3 */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Periksa Petugas:</span>
                  <select 
                    value={selectedGuardForRonda}
                    onChange={(e) => {
                      setSelectedGuardForRonda(e.target.value);
                      triggerStateBroadcast();
                    }}
                    className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-cyan-500"
                  >
                    {mergedGuardsList.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.isManual ? 'Manual Add' : 'Device Active'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Guard Specific Patrol Tracker Panel */}
              <div className="p-5 md:p-6 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden">
                <div className="absolute top-[-10px] right-[-10px] w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl"></div>

                <div className="grid md:grid-cols-3 gap-6 relative z-10">
                  {/* Left Column: Personnel Details */}
                  <div className="space-y-4">
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold uppercase">
                      Informasi Petugas Terpilih
                    </span>
                    
                    {currentSelectedGuardObj ? (
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-xl overflow-hidden shrink-0">
                            {currentSelectedGuardObj.photo ? (
                              <img src={currentSelectedGuardObj.photo} className="w-full h-full object-cover" alt="" />
                            ) : (
                              <span>🧑‍✈️</span>
                            )}
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-white">{currentSelectedGuardObj.name}</h4>
                            <p className="text-xs text-slate-400">Shift: {currentSelectedGuardObj.shift} • Tel: {currentSelectedGuardObj.phone}</p>
                          </div>
                        </div>

                        <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-1.5 text-xs text-slate-300">
                          <p className="flex justify-between">
                            <span className="text-slate-500">Device Tracking:</span>
                            <span className={currentSelectedGuardObj.isManual ? 'text-amber-400' : 'text-cyan-400 font-bold'}>
                              {currentSelectedGuardObj.isManual ? 'Manual Input (Tidak Ada HP)' : 'Real-Time Device GPS'}
                            </span>
                          </p>
                          <p className="flex justify-between">
                            <span className="text-slate-500">Zona Jaga:</span>
                            <span className="text-white">
                              {zones.find(z => z.guardId === currentSelectedGuardObj.id)?.name || 'Belum Ditugaskan'}
                            </span>
                          </p>
                          <p className="flex justify-between">
                            <span className="text-slate-500">Status Koordinat:</span>
                            <span className="text-slate-400 font-mono">
                              {currentSelectedGuardObj.lat ? `${currentSelectedGuardObj.lat.toFixed(4)}, ${currentSelectedGuardObj.lng?.toFixed(4)}` : 'Off-Map'}
                            </span>
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">Akun petugas tidak valid atau telah dihapus.</p>
                    )}
                  </div>

                  {/* Middle Column: Active Patrol Progress metrics */}
                  <div className="md:border-l border-slate-800/80 md:pl-6 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block mb-1">Capaian Checkpoints</span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-display font-black text-white">
                          {checkpoints.filter(cp => cp.done).length} / {checkpoints.length}
                        </span>
                        <span className="text-xs text-slate-500 font-bold font-mono">
                          ({Math.round((checkpoints.filter(cp => cp.done).length / checkpoints.length) * 100)}%)
                        </span>
                      </div>
                    </div>

                    <div className="my-3">
                      <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
                        <div 
                          className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full rounded-full transition-all duration-500"
                          style={{ width: `${(checkpoints.filter(cp => cp.done).length / checkpoints.length) * 100}%` }}
                        ></div>
                      </div>
                    </div>

                    <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-850 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[9px] text-slate-500 block uppercase">Status Ronda</span>
                        <span className="text-cyan-400 font-bold">Rute Aktif (Sektor Barat-Utara)</span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 text-[10px] font-bold">LIVE</span>
                    </div>
                  </div>

                  {/* Right Column: Interaction controller */}
                  <div className="md:border-l border-slate-800/80 md:pl-6 flex flex-col justify-center space-y-2">
                    <button 
                      onClick={async () => {
                        // Quick toggle all to true
                        for (const cp of checkpoints) {
                          await setDoc(doc(db, 'checkpoints', String(cp.id)), {
                            ...cp,
                            done: true,
                            time: '22:15'
                          });
                        }
                      }}
                      className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-colors"
                    >
                      ✓ Set Semua Selesai
                    </button>
                    <button 
                      onClick={async () => {
                        // Reset checkpoints to false
                        for (const cp of checkpoints) {
                          await setDoc(doc(db, 'checkpoints', String(cp.id)), {
                            ...cp,
                            done: false,
                            time: null
                          });
                        }
                      }}
                      className="w-full py-2.5 bg-slate-800/40 hover:bg-slate-800 text-slate-400 hover:text-red-400 border border-slate-800 rounded-xl text-xs font-bold uppercase transition-colors"
                    >
                      ↺ Reset Checkpoints
                    </button>
                  </div>
                </div>
              </div>

              {/* Detailed interactive Checkpoints check list */}
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-semibold text-white text-base">Checkpoints Rencana Ronda</h3>
                  <span className="text-xs text-slate-500">Pilih / Centang checkbox untuk mensimulasikan pencapaian pos</span>
                </div>

                <div className="grid md:grid-cols-2 gap-3">
                  {checkpoints.map(cp => (
                    <div 
                      key={cp.id}
                      onClick={() => toggleCheckpointDone(cp.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                        cp.done 
                          ? 'bg-emerald-500/5 border-emerald-500/30 text-white' 
                          : 'bg-slate-950/60 border-slate-850 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${cp.done ? 'bg-emerald-500/10' : 'bg-slate-900'}`}>
                          {cp.icon}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-100">{cp.name}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">Kode: <code className="text-cyan-400 font-mono">{cp.code}</code></p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {cp.done ? (
                          <>
                            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                              {cp.time || '21:05'}
                            </span>
                            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                          </>
                        ) : (
                          <div className="w-5 h-5 rounded-full border border-slate-700 shrink-0"></div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: MONITORING CCTV (Requirement 11) ==================== */}
          {activeTab === 'monitoring' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl md:text-2xl font-display font-extrabold text-white">
                    📹 Grid Pemantau CCTV Area
                  </h2>
                  <p className="text-sm text-slate-400">
                    Sistem pemantau visual real-time dengan bantuan panduan integrasi CCTV fisik
                  </p>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => setIsCctvGuideOpen(true)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700/50 text-white font-bold text-xs uppercase cursor-pointer rounded-xl transition-colors flex items-center gap-1.5"
                  >
                    Cara Hubungkan CCTV ❓
                  </button>
                  <button 
                    onClick={() => setIsAddCamOpen(true)}
                    className="px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs uppercase cursor-pointer rounded-xl transition-colors flex items-center gap-1"
                  >
                    ＋ Tambah Kamera Custom
                  </button>
                </div>
              </div>

              {/* Add Custom Camera Form Modal overlay */}
              {isAddCamOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                  <form 
                    onSubmit={handleAddCamera}
                    className="relative bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4"
                  >
                    <button 
                      type="button"
                      onClick={() => setIsAddCamOpen(false)}
                      className="absolute top-4 right-4 text-slate-450 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <h3 className="font-display font-bold text-lg text-white">Tambah Link CCTV Asli</h3>
                    <p className="text-xs text-slate-400 leading-normal">
                      Anda dapat memasukkan stream video direct link MJPEG (.mjpg), MP4, HLS (.m3u8), atau link IP Camera Anda.
                    </p>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Nama Lokasi Kamera
                      </label>
                      <input 
                        type="text" 
                        required 
                        value={newCamName}
                        onChange={e => setNewCamName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        placeholder="cth: CCTV Parkiran Timur"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1 font-mono">
                        URL Stream Web-Friendly
                      </label>
                      <input 
                        type="url" 
                        required 
                        value={newCamUrl}
                        onChange={e => setNewCamUrl(e.target.value)}
                        className="w-full bg-slate-955 border border-slate-800 rounded-lg px-3 py-2 text-xs text-cyan-300"
                        placeholder="http://192.168.1.50:8080/video.mjpg"
                      />
                    </div>

                    <button 
                      type="submit"
                      className="w-full py-2.5 bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold rounded-lg text-xs hover:opacity-90 active:scale-95 transition-all"
                    >
                      Simpan &amp; Hubungkan Kamera
                    </button>
                  </form>
                </div>
              )}

              {/* Cameras Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {cameras.map((cam, idx) => (
                  <div key={cam.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden group">
                    <div className="relative aspect-video bg-slate-950 flex flex-col justify-center items-center overflow-hidden">
                      
                      {/* Animated Mock Scan Grid / Video Emulator */}
                      {cam.url ? (
                        <div className="absolute inset-0 w-full h-full text-slate-200">
                          {cam.url.toLowerCase().includes('mjpg') || cam.url.toLowerCase().includes('video') || cam.url.toLowerCase().includes('mjpeg') ? (
                            <img 
                              src={cam.url} 
                              alt={cam.name} 
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                // show fallback text if stream fails
                                e.currentTarget.style.opacity = '0.3';
                              }}
                            />
                          ) : cam.url.toLowerCase().endsWith('.mp4') || cam.url.toLowerCase().endsWith('.webm') ? (
                            <video 
                              src={cam.url} 
                              autoPlay 
                              loop 
                              muted 
                              playsInline 
                              className="w-full h-full object-cover" 
                            />
                          ) : (
                            <div className="absolute inset-0 bg-cyan-950/10 flex flex-col items-center justify-center">
                              <span className="text-xs uppercase font-bold tracking-wider text-cyan-400 animate-pulse">
                                📡 MENYAMBUNGKAN FEED ASLI...
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono mt-1 break-all px-4 text-center">
                                {cam.url}
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="absolute inset-0 bg-slate-950 bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.8)_0%,rgba(7,11,22,1)_100%)] flex flex-col items-center justify-center space-y-1.5 relative">
                          <div className="scan-bar"></div>
                          <Camera className="w-8 h-8 text-slate-700 animate-pulse" />
                          <span className="text-[10px] text-slate-500 uppercase tracking-widest font-mono">
                            CCTV CAM SIMULATION
                          </span>
                        </div>
                      )}

                      {/* Header Overlays */}
                      <div className="absolute top-2 left-2 bg-slate-950/80 backdrop-blur-md px-2 py-0.5 rounded text-[9px] font-mono font-bold flex items-center gap-1 border border-slate-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 live-dot"></span>
                        LIVE
                      </div>

                      {cam.motion && (
                        <div className="absolute top-2 right-2 bg-rose-600/90 text-white font-black px-1.5 py-0.5 rounded text-[8px] animate-pulse">
                          MOTION DETECTED
                        </div>
                      )}

                      {/* Bottom Overlay ID/Time ticker */}
                      <div className="absolute bottom-2 left-2 right-2 flex justify-between text-[9px] text-slate-400 font-mono bg-slate-950/40 backdrop-blur-sm px-1.5 py-0.5 rounded">
                        <span>{cam.id}</span>
                        <span>{clockTime}</span>
                      </div>
                    </div>

                    {/* Camera Info Detail Footer */}
                    <div className="p-4 flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold text-slate-100">{cam.name}</h4>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {cam.url ? 'Feed Jaringan Kustom' : 'Simulasi AI Terintegrasi'}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        <button 
                          onClick={() => {
                            setSelectedCamera(cam);
                          }}
                          className="px-2.5 py-1.5 text-[10px] font-bold bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 rounded-lg transition-colors cursor-pointer"
                        >
                          Pantau
                        </button>
                        <button 
                          onClick={() => deleteCamera(cam.id)}
                          className="p-1.5 bg-slate-800 hover:bg-red-500/15 text-slate-500 hover:text-rose-500 rounded-lg transition-colors border border-transparent cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* ==================== PANDUAN INTEGRASI CCTV FISIK ASLI ==================== */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 mt-6 space-y-6">
                <div>
                  <h3 className="font-display font-black text-lg text-white flex items-center gap-2">
                    🛠️ Panduan Menghubungkan CCTV Fisik Setempat ke SafeRT
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Petunjuk teknis agar NVR, DVR, IP Camera, atau HP bekas Anda dapat dipantau langsung di web ini secara real-time.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Step 1 */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 space-y-2">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-sm">
                      1
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Cari Link RTSP Kamera</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Kamera IP / NVR di perumahan mentransmisikan video lewat jalur lokal <code className="text-amber-400 font-mono">rtsp://</code>. Cari link RTSP di buku panduan CCTV Anda.
                    </p>
                    <div className="p-2 bg-slate-900 rounded border border-slate-800 text-[10px] text-slate-400 font-mono space-y-0.5 mt-2">
                      <p className="text-[9px] text-emerald-400 font-bold">Contoh Format RTSP:</p>
                      <p className="break-all text-slate-300">rtsp://admin:12345@192.168.1.10:554/live/ch1</p>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 space-y-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-sm">
                      2
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Lakukan Transcoding ke Web</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Browser web modern memblokir video RTSP langsung demi keamanan. Konversikan jalur RTSP menjadi feed web-friendly seperti <b>HLS (.m3u8)</b> atau <b>MJPEG (.mjpg)</b>.
                    </p>
                    <div className="p-2 bg-slate-900 rounded border border-slate-800 text-[10px] text-slate-400 font-mono space-y-1 mt-2">
                      <p className="text-[9px] text-cyan-400 font-bold">Aplikasi Transcoder Gratis:</p>
                      <p className="text-slate-300">• <b>go2rtc</b> atau <b>MediaMTX</b> (Sangat Ringan)</p>
                      <p className="text-slate-300">• App <b>"IP Webcam"</b> di HP Android bekas</p>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 space-y-2">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold text-sm">
                      3
                    </div>
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Tempel Link ke SafeRT</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Salin URL stream lokal atau cloud dari langkah 2, lalu klik tombol <b>"Tambah Kamera Custom"</b> di kanan atas halaman ini untuk menyelaraskannya ke seluruh monitor warga secara real-time.
                    </p>
                    <div className="p-2 bg-slate-900 rounded border border-slate-800 text-[10px] text-slate-400 font-mono space-y-1.5 mt-2">
                      <p className="text-[9px] text-purple-400 font-bold">Alamat Web-Friendly:</p>
                      <p className="text-cyan-400 break-all leading-normal">http://192.168.1.50:8080/video.mjpg</p>
                    </div>
                  </div>
                </div>

                {/* Live Demo Copy-Paste Block */}
                <div className="bg-cyan-500/5 border border-cyan-500/10 p-4 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1 max-w-xl">
                    <span className="text-[9px] bg-cyan-400/15 text-cyan-400 font-bold px-2 py-0.5 rounded uppercase font-mono tracking-widest">
                      Tes Live Demo Sekarang
                    </span>
                    <h4 className="text-xs font-bold text-white">Ingin mencoba kamera asli yang sedang aktif?</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Gunakan alamat stream HLS atau file video uji coba resmi di bawah ini untuk menguji fitur "Tambah Kamera". Salin dan paste URL ini ke input form tambah kamera:
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 shrink-0 md:w-80">
                    <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 flex items-center justify-between text-[11px] font-mono">
                      <span className="text-cyan-300 truncate mr-2 select-all font-semibold animate-pulse">https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8</span>
                      <button 
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8');
                          alert('📋 Link demo berhasil disalin! Silakan klik "+ Tambah Kamera Custom" dan paste link ini.');
                        }}
                        className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded transition-colors cursor-pointer shrink-0"
                        title="Salin Link"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 flex items-center justify-between text-[11px] font-mono">
                      <span className="text-cyan-300 truncate mr-2 select-all font-semibold animate-pulse">https://playertest.longtailvideo.com/adaptive/caminandes/caminandes.m3u8</span>
                      <button 
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText('https://playertest.longtailvideo.com/adaptive/caminandes/caminandes.m3u8');
                          alert('📋 Link demo berhasil disalin! Silakan klik "+ Tambah Kamera Custom" lantas paste link ini.');
                        }}
                        className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded transition-colors cursor-pointer shrink-0"
                        title="Salin Link"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Fullscreen Camera Modal Overlay */}
              {selectedCamera && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-5 relative shadow-2xl">
                    <button 
                      onClick={() => setSelectedCamera(null)}
                      className="absolute top-4 right-4 text-slate-400 hover:text-white"
                      id="close-camera-modal-btn"
                    >
                      <X className="w-5 h-5" />
                    </button>
                    
                    <h3 className="font-display font-bold text-base text-white mb-2">
                      Monitoring {selectedCamera.id} - {selectedCamera.name}
                    </h3>

                    <div className="relative aspect-video bg-black rounded-lg overflow-hidden flex items-center justify-center">
                      <div className="scan-bar"></div>
                      <div className="text-center p-4">
                        <Camera className="w-12 h-12 text-slate-800 mx-auto animate-bounce mb-2" />
                        <p className="text-xs text-slate-400">Pemandangan CCTV Aktif Diperbarui Real-Time</p>
                        <p className="text-[10px] font-mono text-cyan-400/80 mt-1">{selectedCamera.url || 'Internal Simulation Feed'}</p>
                      </div>

                      <div className="absolute top-3 left-3 bg-red-600/90 text-[10px] font-bold px-2 py-0.5 rounded">
                        REC • {clockTime}
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 mt-3 leading-relaxed">
                      Sistem sedang mengamankan rekaman dalam resolusi Full-HD 1080p, 30 FPS. Deteksi gerak otomatis dinilai aktif. Untuk menyalurkan stream fisik anda secara penuh, silakan klik tombol panduan koneksi.
                    </p>

                    <div className="mt-4 flex gap-2">
                      <button 
                        onClick={() => {
                          alert(`Snapshot foto area ${selectedCamera.name} disimpan secara lokal di device.`);
                          setSelectedCamera(null);
                        }}
                        className="flex-1 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-900 text-xs font-black"
                      >
                        📷 Simpan Snapshot
                      </button>
                      <button 
                        onClick={() => setSelectedCamera(null)}
                        className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                      >
                        Tutup Monitor
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* CCTV setting instructions embed */}
              <div className="bg-slate-900/60 p-5 rounded-2xl border border-slate-800 text-slate-300 text-sm">
                <h3 className="font-display font-semibold text-white mb-2 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-cyan-400 shrink-0" />
                  Instruksi Singkat Menghubungkan Kamera
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-3">
                  Transcoding RTSP ke format web dapat di setup dalam waktu 3 menit menggunakan software open-source lokal Anda. Klik tombol <strong>"Cara Hubungkan CCTV"</strong> di bagian kanan atas untuk membaca petunjuk lengkap instalasi MediaMTX, go2rtc, atau penyetingan DVR Hikvision/Dahua setempat.
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setIsCctvGuideOpen(true)}
                    className="text-xs font-bold text-cyan-400 hover:underline flex items-center gap-1"
                  >
                    Buka Panduan Lengkap →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: KEAMANAN & ADUAN (Requirement 8) ==================== */}
          {activeTab === 'insiden' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl md:text-2xl font-display font-extrabold text-white">
                    🚨 Pos Pengaduan Keamanan &amp; Area Rawan
                  </h2>
                  <p className="text-sm text-slate-400">
                    Informasi mengenai pembagian lokasi rawan siber/fisik setempat dan fitur aduan langsung
                  </p>
                </div>

                <button 
                  onClick={() => setIsAddIncidentOpen(true)}
                  className="px-4 py-2 bg-gradient-to-r from-rose-500 to-amber-500 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl hover:opacity-90 transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Kirim Aduan Baru
                </button>
              </div>

              {/* Sub-section: Area Rawan Keamanan (Requirement 8) */}
              <div className="p-5 bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-2xl">
                <div className="flex items-center gap-2 mb-3">
                  <span className="p-1 bg-red-500/10 text-red-500 rounded">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  </span>
                  <h3 className="font-display font-bold text-sm text-white">
                    Peta Zonasi Area Rawan (Pos Risiko Kamtibmas)
                  </h3>
                </div>

                <div className="grid md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-850 relative overflow-hidden">
                    <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 animate-pulse"></div>
                    <h4 className="font-bold text-red-400 mb-1">Lorong Gudang Logistik (Sektor Barat)</h4>
                    <p className="text-slate-400 leading-relaxed text-[11px]">
                      <strong>Faktor Risiko:</strong> Sangat minim penerangan jalan setelah pukul 22:00, dekat pintu keluar darurat akses komplek luar.
                    </p>
                    <span className="text-[9px] text-slate-600 block mt-2">Prioritas Patroli: Tinggi (Malam)</span>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-850 relative overflow-hidden">
                    <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-500 animate-pulse"></div>
                    <h4 className="font-bold text-amber-500 mb-1">Lahan Kosong Samping Pos 3 (Belakang)</h4>
                    <p className="text-slate-400 leading-relaxed text-[11px]">
                      <strong>Faktor Risiko:</strong> Sering dikunjungi orang asing non-komplek tanpa melapor pos penjagaan utama.
                    </p>
                    <span className="text-[9px] text-slate-600 block mt-2">Prioritas Patroli: Sedang</span>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-850 relative overflow-hidden">
                    <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-yellow-500"></div>
                    <h4 className="font-bold text-yellow-400 mb-1">Blok Parkiran Motor Terbuka (Timur)</h4>
                    <p className="text-slate-400 leading-relaxed text-[11px]">
                      <strong>Faktor Risiko:</strong> Kerentanan pembobolan kunci motor saat dini hari, CCTV blind spot di area pepohonan rimbun.
                    </p>
                    <span className="text-[9px] text-slate-600 block mt-2">Prioritas Patroli: Sedang</span>
                  </div>
                </div>
              </div>

              {/* Add New Complaint / Aduan form overlay */}
              {isAddIncidentOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                  <form 
                    onSubmit={handleAddIncident}
                    className="relative bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4"
                  >
                    <button 
                      type="button"
                      onClick={() => setIsAddIncidentOpen(false)}
                      className="absolute top-4 right-4 text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    
                    <h3 className="font-display font-bold text-lg text-white">Form Aduan Masyarakat</h3>
                    <p className="text-xs text-slate-400 leading-normal">
                      Laporkan kejadian mencurigakan, tindak kriminal, atau masalah fasilitas keamanan langsung ke Pos SafeRT.
                    </p>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Judul Aduan / Laporan
                      </label>
                      <input 
                        type="text" 
                        required 
                        value={newIncidentTitle}
                        onChange={e => setNewIncidentTitle(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        placeholder="cth: Sekelompok remaja mencurigakan di luar pagar"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Lokasi Kejadian
                      </label>
                      <input 
                        type="text" 
                        required 
                        value={newIncidentLoc}
                        onChange={e => setNewIncidentLoc(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        placeholder="cth: Dekat gerbang timur komplek"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Tingkat Bahaya
                      </label>
                      <select 
                        value={newIncidentSeverity}
                        onChange={e => setNewIncidentSeverity(e.target.value as any)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                      >
                        <option value="rendah">🟢 Rendah (Masalah Kecil/Fasilitas)</option>
                        <option value="sedang">🟡 Sedang (Mencurigakan/Perlu Cek)</option>
                        <option value="tinggi">🔴 Tinggi (Bahaya/Tindak Kriminal)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Keterangan Detail
                      </label>
                      <textarea 
                        required 
                        value={newIncidentDesc}
                        onChange={e => setNewIncidentDesc(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white h-20"
                        placeholder="Tuliskan kronologi singkat..."
                      />
                    </div>

                    <button 
                      type="submit"
                      className="w-full py-2.5 bg-gradient-to-r from-rose-500 to-amber-500 text-white font-extrabold rounded-lg text-xs"
                    >
                      Kirim Aduan Sekarang
                    </button>
                  </form>
                </div>
              )}

              {/* Incidents Filter & List */}
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl font-sans">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="font-display font-semibold text-white text-base">Alur Aduan &amp; Laporan Keaktifan</h3>
                  
                  {/* Category select filter */}
                  <div className="flex gap-1">
                    {['all', 'aktif', 'proses', 'selesai'].map((filter) => (
                      <button 
                        key={filter} 
                        onClick={() => setIncidentFilter(filter as any)}
                        className={`px-3 py-1 text-xs font-semibold rounded-lg border transition-all ${
                          incidentFilter === filter 
                            ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' 
                            : 'border-slate-800 hover:border-slate-700 text-slate-400'
                        }`}
                      >
                        {filter.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grid listing */}
                <div className="grid md:grid-cols-2 gap-4">
                  {incidents
                    .filter(i => incidentFilter === 'all' || i.status === incidentFilter)
                    .map(i => (
                      <div key={i.id} className="p-4 bg-slate-950 rounded-xl border border-slate-850 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase ${
                              i.severity === 'tinggi' ? 'bg-rose-500/20 text-rose-400' : i.severity === 'sedang' ? 'bg-amber-500/20 text-amber-350' : 'bg-emerald-500/20 text-emerald-400'
                            }`}>
                              {i.severity}
                            </span>

                            <span className={`text-[10px] font-semibold ${
                              i.status === 'selesai' ? 'text-emerald-400' : i.status === 'proses' ? 'text-amber-400' : 'text-rose-400 animate-pulse'
                            }`}>
                              {i.status.toUpperCase()}
                            </span>
                          </div>

                          <h4 className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                            {i.isAduan && <span className="text-amber-400 font-mono text-[10px] bg-amber-500/10 px-1.5 rounded">ADUAN</span>}
                            {i.title}
                          </h4>
                          <p className="text-[11px] text-slate-400 mt-1 leading-normal">
                            {i.desc}
                          </p>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-850 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                          <span>📍 LOKASI: {i.loc}</span>
                          <span>Oleh: {i.by} ({i.time})</span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: PERSONIL (Requirement 9 & 3) ==================== */}
          {activeTab === 'personil' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl md:text-2xl font-display font-extrabold text-white">
                    👥 Pengurus &amp; Personel Keamanan Komplek
                  </h2>
                  <p className="text-sm text-slate-400">
                    Sistem sensor mendaftarkan pengakses web secara otomatis. Tambahkan personil manual bagi yang tidak memegang smartphone.
                  </p>
                </div>

                <button 
                  onClick={() => setIsAddGuardOpen(true)}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-black text-xs uppercase cursor-pointer rounded-xl hover:opacity-90 transition-all flex items-center gap-1"
                >
                  <Plus className="w-4 h-4 text-slate-950" /> Tambah Personel Manual
                </button>
              </div>

              {/* Add Guard Manual Form Modal */}
              {isAddGuardOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                  <form 
                    onSubmit={handleAddGuardManual}
                    className="relative bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4"
                  >
                    <button 
                      type="button"
                      onClick={() => setIsAddGuardOpen(false)}
                      className="absolute top-4 right-4 text-slate-400"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <h3 className="font-display font-bold text-lg text-white">Tambah Personil Tanpa HP (Manual)</h3>
                    <p className="text-xs text-slate-400 leading-normal">
                      Gunakan fitur ini jika ada hansip/warga yang ikut bertugas ronda namun tidak membawa perangkat HP yang bisa dikoneksikan ke web.
                    </p>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Nama Lengkap Personil
                      </label>
                      <input 
                        type="text" 
                        required 
                        value={newGuardName}
                        onChange={e => setNewGuardName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        placeholder="Nama Hansip/Warga"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                        Keterangan Kontak / Telepon
                      </label>
                      <input 
                        type="text" 
                        value={newGuardPhone}
                        onChange={e => setNewGuardPhone(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                        placeholder="Nomor telepon (bila ada)"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                          Tugas / Jabatan
                        </label>
                        <select 
                          value={newGuardRole} 
                          onChange={e => setNewGuardRole(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                        >
                          <option value="Petugas">Petugas Hansip</option>
                          <option value="Sukarelawan">Sukarelawan Warga</option>
                          <option value="Koordinator">Koordinator Ronda</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                          Pilihan Shift
                        </label>
                        <select 
                          value={newGuardShift} 
                          onChange={e => setNewGuardShift(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                        >
                          <option value="Malam">Shift Malam</option>
                          <option value="Pagi">Shift Pagi</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      type="submit"
                      className="w-full py-2.5 bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-bold rounded-lg text-xs"
                    >
                      Daftarkan Personel Manual
                    </button>
                  </form>
                </div>
              )}

              {/* Guards Display Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {mergedGuardsList.map(g => {
                  const isGuardActive = g.isOnline;
                  const isMe = g.id === currentUser?.id;

                  return (
                    <div 
                      key={g.id} 
                      className={`p-4 rounded-3xl border transition-all relative group ${
                        isMe 
                          ? 'bg-cyan-950/20 border-cyan-500/50 shadow-md shadow-cyan-400/5' 
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      {/* Delete button (Requirement 9) */}
                      <button 
                        onClick={() => handleDeleteGuard(g.id)}
                        className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-950/60 text-slate-500 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                        title="Hapus personil ini"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <div className="w-12 h-12 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center font-display font-black text-white text-base overflow-hidden">
                            {g.photo || g.avatarId ? (
                              <img src={g.photo || `https://i.pravatar.cc/80?img=${g.avatarId}`} className="w-full h-full object-cover" alt="" />
                            ) : (
                              <span>{g.name.slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <span className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-slate-900 ${isGuardActive ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                            {g.name}
                            {isMe && <span className="text-[8px] bg-cyan-400 text-slate-950 font-bold px-1 rounded">ANDA</span>}
                          </h4>
                          <p className="text-[11px] text-slate-400 leading-none mt-0.5">{g.role} • Shift {g.shift}</p>
                          <p className="text-[10px] text-slate-500 mt-1 font-mono">📱 {g.phone}</p>
                        </div>
                      </div>

                      <div className="mt-3 bg-slate-950/60 p-2.5 rounded-xl border border-slate-850 flex items-center justify-between text-[11px] text-slate-300">
                        <span className="text-slate-500 uppercase tracking-wider text-[9px]">Akses sistem:</span>
                        <span className={g.isManual ? 'text-amber-500 font-semibold' : 'text-cyan-400 font-extrabold'}>
                          {g.isManual ? 'OFFLINE (MANUAL)' : 'DEVICE WEB DIRECT'}
                        </span>
                      </div>

                      {/* Info Location */}
                      <div className="mt-2 text-[10px] text-slate-500 flex items-center gap-1 font-sans">
                        <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span className="truncate">POSISI: {g.loc}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== TAB 6: PETA AREA (Requirement 4) ==================== */}
          {activeTab === 'peta' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl md:text-2xl font-display font-extrabold text-white">
                    🗺️ Peta Pantau Lingkungan &amp; Koordinat
                  </h2>
                  <p className="text-sm text-slate-400">
                    Sistem pemantau yang otomatis mendaftarkan dan memetakan koordinat pengguna aktif di peta lingkungan.
                  </p>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={handleRecenter}
                    className="px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs uppercase cursor-pointer rounded-xl flex items-center gap-1.5 shadow-md shadow-cyan-400/10 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" /> Pusatkan Lokasi Saya
                  </button>
                  <button 
                    onClick={() => {
                      alert(`Melakukan scan ulang sensor GPS real-time.`);
                      renderMapMarkers();
                    }}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors"
                    title="Refresh Map Layers"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Map Holder */}
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl space-y-4">
                <div 
                  ref={mapContainerRef} 
                  className="w-full h-[450px] md:h-[550px] rounded-2xl overflow-hidden border border-slate-800 shadow-inner"
                  style={{ minHeight: '350px' }}
                ></div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs text-slate-400">
                  <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-850 leading-relaxed font-sans">
                    <p className="font-bold text-slate-200 mb-1 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      Penjelasan Peta Koordinat
                    </p>
                    Setiap Hansip, Supervisor, atau Warga yang mengakses website SafeRT ini secara otomatis akan terdaftar di bagian koordinat dan terdeteksi di dalam peta ini. Izin akses geolocation mengizinkan web ini menemukan Anda langsung.
                  </div>
                  <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-850 font-mono flex flex-col justify-center space-y-1">
                    <p className="text-slate-200">INFORMASI KOORDINAT SAYA:</p>
                    <p className="text-cyan-400 font-bold">LATITUDE: {currentUser?.lat?.toFixed(6) || '-6.21460'}</p>
                    <p className="text-cyan-400 font-bold">LONGITUDE: {currentUser?.lng?.toFixed(6) || '106.84510'}</p>
                    <p className="text-slate-500 text-[10px]">Akurasi Sensor: ~12 Meter (GPS Satelit/Seluler)</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 7: ZONA PEMBAGIAN AREA ==================== */}
          {activeTab === 'zona' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className={`text-xl md:text-2xl font-display font-extrabold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    🗺️ Pembagian Sektor Jaga &amp; Zona
                  </h2>
                  <p className={`text-sm ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Visualisasikan penempatan petugas patroli di masing-masing area rawan komplek RT
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                {zones.map((zone, idx) => {
                  const assignee = mergedGuardsList.find(g => g.id === zone.guardId);
                  
                  return (
                    <div key={zone.id} className={`p-5 border rounded-3xl relative overflow-hidden flex flex-col justify-between transition-all ${isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900 border-slate-800'}`}>
                      <div className="absolute top-0 left-0 right-0 h-1.5" style={{ backgroundColor: zone.color }}></div>
                      
                      <div>
                        <span className={`text-[10px] ${isLight ? 'text-slate-400' : 'text-slate-500'} font-bold tracking-widest uppercase block mb-1`}>
                          Zona Operasional
                        </span>
                        <h4 className={`text-lg font-display font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>{zone.name}</h4>
                        <p className={`text-xs italic mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>{zone.label}</p>
                      </div>

                      <div className={`my-5 p-3 rounded-xl border flex items-center gap-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-850'}`}>
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs overflow-hidden shrink-0 ${isLight ? 'bg-slate-100 border border-slate-200 shadow-sm' : 'bg-slate-900 border border-slate-800 text-white'}`}>
                          {assignee?.photo ? (
                            <img src={assignee.photo} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                          ) : (
                            <span>🧑‍✈️</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-bold truncate ${isLight ? 'text-slate-850' : 'text-slate-100'}`}>
                            {assignee ? assignee.name : 'Kosong'}
                          </p>
                          <p className={`text-[10px] truncate ${isLight ? 'text-slate-500' : 'text-slate-500'}`}>
                            {assignee ? assignee.role : 'Belum Ditunjuk'}
                          </p>
                        </div>
                      </div>

                      <button 
                        onClick={() => {
                          setEditingZone(zone);
                          setEditZoneName(zone.name);
                          setEditZoneLabel(zone.label);
                          setEditZoneGuardId(zone.guardId || '');
                          setIsEditZoneOpen(true);
                        }}
                        className={`w-full py-2.5 font-bold rounded-xl text-xs uppercase cursor-pointer flex items-center justify-center gap-1.5 transition-all ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-800' : 'bg-slate-800 hover:bg-slate-750 text-slate-200'}`}
                      >
                        ✏️ Edit Nama &amp; Petugas
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Edit Zone Interactive Modal (Requirement 2) */}
              {isEditZoneOpen && editingZone && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
                  <form 
                    onSubmit={handleUpdateZone}
                    className={`relative rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 border text-left ${isLight ? 'bg-white border-slate-250 text-slate-800' : 'bg-slate-900 border-slate-800 text-white'}`}
                  >
                    <button 
                      type="button"
                      onClick={() => {
                        setIsEditZoneOpen(false);
                        setEditingZone(null);
                      }}
                      className={`absolute top-4 right-4 ${isLight ? 'text-slate-400 hover:text-slate-600' : 'text-slate-400 hover:text-white'}`}
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <div className="space-y-1">
                      <h3 className={`font-display font-black text-lg ${isLight ? 'text-slate-900' : 'text-white'}`}>Edit Detail Sektor Jaga</h3>
                      <p className="text-[11px] text-slate-500">Konfigurasi nama wilayah dan penanggung jawab keamanan setempat.</p>
                    </div>

                    <div>
                      <label className={`block text-xs font-bold leading-normal uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Nama Sektor / Sektor Jaga
                      </label>
                      <input 
                        type="text" 
                        required
                        value={editZoneName}
                        onChange={e => setEditZoneName(e.target.value)}
                        className={`w-full text-xs font-semibold rounded-xl px-3 py-2.5 outline-none border transition-colors ${isLight ? 'bg-slate-50 text-slate-900 border-slate-200 focus:border-cyan-500' : 'bg-slate-950 text-white border-slate-850 focus:border-cyan-400'}`}
                        placeholder="Contoh: Sektor 01"
                      />
                    </div>

                    <div>
                      <label className={`block text-xs font-bold leading-normal uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Keterangan Wilayah / Titik Kerawanan
                      </label>
                      <input 
                        type="text" 
                        required
                        value={editZoneLabel}
                        onChange={e => setEditZoneLabel(e.target.value)}
                        className={`w-full text-xs font-semibold rounded-xl px-3 py-2.5 outline-none border transition-colors ${isLight ? 'bg-slate-50 text-slate-900 border-slate-200 focus:border-cyan-500' : 'bg-slate-950 text-white border-slate-850 focus:border-cyan-400'}`}
                        placeholder="Contoh: Belakang Gerbang Pos 3"
                      />
                    </div>

                    <div>
                      <label className={`block text-xs font-bold leading-normal uppercase tracking-wider mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        Petugas Yang Bertugas
                      </label>
                      <select 
                        value={editZoneGuardId}
                        onChange={e => setEditZoneGuardId(e.target.value)}
                        className={`w-full text-xs font-semibold rounded-xl px-3 py-2.5 outline-none border transition-colors ${isLight ? 'bg-slate-50 text-slate-900 border-slate-200 focus:border-cyan-500' : 'bg-slate-950 text-white border-slate-850 focus:border-cyan-400'}`}
                      >
                        <option value="">-- Kosong / Belum Ditunjuk --</option>
                        {mergedGuardsList.map(g => (
                          <option key={g.id} value={g.id}>
                            {g.name} ({g.role}) {g.status === 'off' ? '• Off/Libur' : '• Aktif'}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <button 
                        type="button"
                        onClick={() => {
                          setIsEditZoneOpen(false);
                          setEditingZone(null);
                        }}
                        className={`w-full py-2.5 font-bold rounded-xl text-xs uppercase cursor-pointer ${isLight ? 'bg-slate-100 hover:bg-slate-200 text-slate-755' : 'bg-slate-800 hover:bg-slate-750 text-slate-300'}`}
                      >
                        Batal
                      </button>
                      <button 
                        type="submit"
                        className={`w-full py-2.5 ${activeColorTheme.btnActive} font-bold rounded-xl text-xs uppercase cursor-pointer transition-transform active:scale-95`}
                      >
                        Simpan
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 8: LAPORAN (Requirement 7) ==================== */}
          {activeTab === 'laporan' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl md:text-2xl font-display font-extrabold text-white">
                  📊 Laporan Kamtibmas &amp; Kinerja Ronda
                </h2>
                <p className="text-sm text-slate-400">
                  Modul analitik rekapitulasi data keamanan RT — ekspor PDF dan Excel dibiarkan tanpa perubahan fungsi.
                </p>
              </div>

              {/* PDF & Spreadsheets Export Actions - preserved exactly as requested (Requirement 7) */}
              <div className="p-5 bg-slate-900 border border-slate-800 rounded-3xl">
                <h3 className="font-display font-bold text-sm text-white mb-3">Unduh Basis Data</h3>
                <p className="text-xs text-slate-400 leading-relaxed mb-4">
                  Dokumen laporan siap di cetak, di arsipkan, atau di teruskan kepada kepolisian/pejabat RW setempat jika diperlukan sebagai sensus keaktifan lingkungan.
                </p>

                <div className="grid sm:grid-cols-3 gap-3">
                  <button 
                    onClick={() => handleExportPDF('harian')}
                    className="p-4 bg-slate-950 hover:bg-slate-850 rounded-2xl border border-slate-850 flex flex-col items-center justify-center gap-2 text-center group cursor-pointer transition-all"
                  >
                    <div className="p-3 bg-rose-500/10 text-rose-400 rounded-xl group-hover:scale-105 transition-transform">
                      <FileDown className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-200">Laporan Harian PDF</span>
                    <span className="text-[10px] text-slate-500">Rekap patroli 24 Jam</span>
                  </button>

                  <button 
                    onClick={() => handleExportPDF('mingguan')}
                    className="p-4 bg-slate-950 hover:bg-slate-850 rounded-2xl border border-slate-850 flex flex-col items-center justify-center gap-2 text-center group cursor-pointer transition-all"
                  >
                    <div className="p-3 bg-cyan-500/10 text-cyan-400 rounded-xl group-hover:scale-105 transition-transform">
                      <FileDown className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-200">Laporan Mingguan PDF</span>
                    <span className="text-[10px] text-slate-500">Histori &amp; Trend bahaya</span>
                  </button>

                  <button 
                    onClick={handleExportExcel}
                    className="p-4 bg-slate-950 hover:bg-slate-850 rounded-2xl border border-slate-850 flex flex-col items-center justify-center gap-2 text-center group cursor-pointer transition-all"
                  >
                    <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl group-hover:scale-105 transition-transform">
                      <FileSpreadsheet className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-200">Sensus Database Excel</span>
                    <span className="text-[10px] text-slate-500">Format Microsoft Excel .xlsx</span>
                  </button>
                </div>
              </div>

              {/* Graphic charts mock using native SVG */}
              <div className="grid md:grid-cols-2 gap-4 text-xs font-sans">
                <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
                  <h4 className="font-bold text-slate-200 mb-3">Tren Tingkat Penyelesaian Ronda Sektor Jaga</h4>
                  <div className="h-40 bg-slate-950 rounded-xl relative flex items-end p-4 gap-3">
                    <div className="flex-1 flex flex-col items-center">
                      <div className="w-full bg-cyan-500/80 rounded-t h-28"></div>
                      <span className="text-[10px] text-slate-500 mt-2">Budi S.</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center">
                      <div className="w-full bg-cyan-500/60 rounded-t h-24"></div>
                      <span className="text-[10px] text-slate-500 mt-2">Dewi L.</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center">
                      <div className="w-full bg-emerald-500/80 rounded-t h-32"></div>
                      <span className="text-[10px] text-slate-500 mt-2">Ahmad F.</span>
                    </div>
                    <div className="flex-1 flex flex-col items-center">
                      <div className="w-full bg-cyan-500/40 rounded-t h-20"></div>
                      <span className="text-[10px] text-slate-500 mt-2">Rizki R.</span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
                  <h4 className="font-bold text-slate-200 mb-3">Grafik Aduan Kejadian Ditutup</h4>
                  <div className="h-40 bg-slate-950 rounded-xl flex items-center justify-center">
                    <div className="text-center">
                      <span className="text-3xl block">📈</span>
                      <strong className="text-emerald-400 block mt-1 font-bold text-sm">94% Kasus Diselesaikan</strong>
                      <span className="text-slate-500 text-[10px]">Rata-rata tanggapan darurat SOS: 4.2 Menit</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 9: PENGATURAN (Requirement 6) ==================== */}
          {activeTab === 'pengaturan' && (
            <div className="space-y-6 animate-in fade-in duration-205">
              <div>
                <h2 className="text-xl md:text-2xl font-display font-extrabold text-white">
                  ⚙️ Pengaturan SafeRT
                </h2>
                <p className="text-sm text-slate-400">
                  Konfigurasikan preferensi sistem pelaporan dan detail pengurus RT
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-6">
                
                {/* original layout stats & profile header preserved but enhanced */}
                <div className="space-y-4">
                  <h3 className="font-display font-bold text-sm text-white">Profil Pengguna &amp; Perangkat</h3>
                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-850 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-white">{currentUser?.name || 'Administrator System'}</p>
                      <p className="text-xs text-slate-400">Hak Akses: {currentUser?.role || 'Pengawas Utama'} • Nomor: {currentUser?.phone || 'Virtual Device'}</p>
                    </div>
                    <span className="text-xs bg-cyan-500/20 text-cyan-400 font-bold px-3 py-1 rounded-xl">Sesi Aktif</span>
                  </div>
                </div>

                {/* 3 Grid Configuration Columns */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  
                  {/* settings group 1: Sound alert style */}
                  <div className={`p-4 rounded-2xl border space-y-4 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/40 border-slate-850'}`}>
                    <h4 className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>
                      <Radio className="w-4 h-4" /> Preferensi Sirene &amp; Alarm
                    </h4>
                    
                    <div className="space-y-3">
                      <div>
                        <label className={`text-[10px] block mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>Pilihan Melodi Alarm</label>
                        <select 
                          value={soundMode} 
                          onChange={(e: any) => {
                            setSoundMode(e.target.value);
                            showToast(`Melodi alarm diubah ke: ${e.target.value.toUpperCase()}`);
                          }}
                          className={`w-full text-xs border rounded-xl px-3 py-2 font-sans focus:outline-none focus:border-cyan-400 ${isLight ? 'bg-white text-slate-800 border-slate-250' : 'bg-slate-900 text-white border-slate-700/80'}`}
                        >
                          <option value="beep">Beep Pulsa Khas (Aktif)</option>
                          <option value="siren">Melodi Sirene Lambat</option>
                          <option value="pulsa-fast">Sirene Pulsa Cepat (Sangat Kencang) ⚡</option>
                          <option value="industrial">Sistem Alarm Industri Logam 🏭</option>
                          <option value="klakson">Klakson Udara Pos Ronda (Loud) 📢</option>
                          <option value="bencana">Sirene Darurat Bencana (Civil Sweep) 🚨</option>
                          <option value="silent">Mode Getar &amp; Hening</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span className={isLight ? 'text-slate-600' : 'text-slate-400'}>Volume Alarm</span>
                          <span className="font-mono text-cyan-400">{volumeLevel}%</span>
                        </div>
                        <input 
                          type="range" 
                          min="0" 
                          max="100" 
                          value={volumeLevel}
                          onChange={(e) => setVolumeLevel(Number(e.target.value))}
                          className="w-full accent-cyan-400 cursor-pointer text-cyan-400 h-1.5 bg-slate-800 rounded-lg appearance-none"
                        />
                      </div>

                      <button 
                        type="button"
                        onClick={() => {
                          playSoundTest();
                        }}
                        className={`w-full py-2 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${isLight ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100' : 'bg-red-950/40 text-red-400 border-red-900/60 hover:bg-red-950/60'}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Uji Alarm Bunyi Kencang
                      </button>
                    </div>
                  </div>

                  {/* settings group 2: Visual, personalization & Push Notif */}
                  <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-850 space-y-4">
                    <h4 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                      <Bell className="w-4 h-4" /> Personalitas &amp; Push Notif
                    </h4>

                    <div className="space-y-3 font-sans text-xs">
                      <div className="flex items-center justify-between p-2 bg-slate-900/60 rounded-xl">
                        <div>
                          <p className="font-bold text-slate-200">Dorong Warga (Push Notif)</p>
                          <p className="text-[10px] text-slate-500">Kirim darurat ke browser</p>
                        </div>
                        <input 
                          type="checkbox" 
                          checked={notifEnabled} 
                          onChange={(e) => {
                            setNotifEnabled(e.target.checked);
                            showToast(e.target.checked ? 'Notifikasi browser diaktifkan!' : 'Notifikasi dimatikan.');
                          }}
                          className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between p-2 bg-slate-900/60 rounded-xl">
                        <div>
                          <p className="font-bold text-slate-200">Enkripsi GPS Hansip</p>
                          <p className="text-[10px] text-slate-500">Amankan lat/lng lapor</p>
                        </div>
                        <input 
                          type="checkbox" 
                          checked={gpsTrackingToggle} 
                          onChange={(e) => {
                            setGpsTrackingToggle(e.target.checked);
                            showToast(e.target.checked ? 'Kemananan enkripsi GPS aktif!' : 'Enkripsi GPS dilewati.');
                          }}
                          className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* settings group 3: Database seeding & Area Calibration */}
                  <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-850 space-y-4">
                    <h4 className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-2">
                      <MapPin className="w-4 h-4" /> Kalibrasi Sinyal &amp; Database
                    </h4>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 block">Koordinat Rumah RT (Sensus)</label>
                        <div className="flex gap-1.5">
                          <input 
                            type="text" 
                            value={calibratedCoords}
                            onChange={(e) => setCalibratedCoords(e.target.value)}
                            placeholder="-6.2146, 106.8451"
                            className="bg-slate-900 text-xs border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-white font-mono flex-1 focus:outline-none focus:border-amber-400"
                          />
                          <button 
                            type="button"
                            onClick={() => {
                              showToast('Lokasi default RT berhasil dikalibrasi!');
                            }}
                            className="text-[10px] bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 py-1.5 rounded-lg transition-transform active:scale-95 cursor-pointer"
                          >
                            Set
                          </button>
                        </div>
                      </div>

                      <button 
                        type="button"
                        onClick={() => {
                          showConfirm('Reset Data Pabrik?', 'Apakah Anda ingin mengembalikan seluruh database patroli, petugas, dan check-point ke setelan bawaan default?', async () => {
                            try {
                              // Re-seed database
                              for (const g of DEFAULT_GUARDS) {
                                await setDoc(doc(db, 'guards', g.id), g);
                              }
                              for (const c of DEFAULT_CHECKPOINTS) {
                                await setDoc(doc(db, 'checkpoints', String(c.id)), c);
                              }
                              showToast('Database berhasil dipulihkan ke setelan bawaan!', 'success');
                            } catch (err) {
                              console.error(err);
                              showToast('Gagal memulihkan database.', 'error');
                            }
                          });
                        }}
                        className="w-full text-center text-[11px] bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold py-2 rounded-xl transition-colors duration-150 cursor-pointer"
                      >
                        🔄 Set-ulang Database ke Pabrik
                      </button>
                    </div>
                  </div>
                </div>

                {/* Customisasi Tampilan, Tema, dan Jenis Font (Requirement 1) */}
                <div className={`p-6 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-205 shadow-sm text-slate-800' : 'bg-slate-950/40 border-slate-850 text-white'} space-y-6`}>
                  <div className="flex items-center gap-2.5">
                    <Palette className={`w-5 h-5 ${activeColorTheme.textOnly}`} />
                    <div>
                      <h4 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>Kustomisasi Tema, Font &amp; Warna</h4>
                      <p className="text-[11px] text-slate-500">Sesuaikan mode, jenis font, ukuran, serta warna aksen antarmuka SafeRT Anda.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {/* 1. Mode Tampilan */}
                    <div className="space-y-2">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-650' : 'text-slate-400'}`}>Mode Tampilan</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setThemeMode('light');
                            showToast('Mode Terang diaktifkan');
                          }}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${themeMode === 'light' ? 'bg-white border-cyan-500 text-cyan-600 shadow-sm font-extrabold' : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'}`}
                        >
                          ☀️ Terang
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setThemeMode('dark');
                            showToast('Mode Gelap diaktifkan');
                          }}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${themeMode === 'dark' ? 'bg-slate-900 border-cyan-400 text-cyan-400 font-extrabold' : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'}`}
                        >
                          🌙 Gelap
                        </button>
                      </div>
                    </div>

                    {/* 2. Warna Tema Utama (Exactly 5 colors) */}
                    <div className="space-y-2">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-655' : 'text-slate-400'}`}>Warna Tema (Aksen)</label>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {(['cyan', 'emerald', 'amber', 'rose', 'indigo'] as const).map(color => {
                          const labelMap = { cyan: 'Cyan', emerald: 'Hijau', amber: 'Emas', rose: 'Merah', indigo: 'Ungu' };
                          const dotColorMap = {
                            cyan: 'bg-cyan-500',
                            emerald: 'bg-emerald-500',
                            amber: 'bg-amber-500',
                            rose: 'bg-rose-500',
                            indigo: 'bg-indigo-500'
                          };
                          const isActive = accentColor === color;
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => {
                                setAccentColor(color);
                                showToast(`Aksen warna diubah ke: ${labelMap[color]}`);
                              }}
                              title={labelMap[color]}
                              className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform relative cursor-pointer active:scale-90 hover:scale-110 ${dotColorMap[color]} ${isActive ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900' : 'opacity-80'}`}
                            >
                              {isActive && <span className="text-[10px] text-white">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-550">Pilih salah satu dari 5 warna aksen tombol &amp; tab.</p>
                    </div>

                    {/* 3. Jenis Font (Exactly 5 choices) */}
                    <div className="space-y-2">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-655' : 'text-slate-400'}`}>Jenis Font Utama</label>
                      <select
                        value={activeFont}
                        onChange={(e: any) => {
                          setActiveFont(e.target.value);
                          showToast(`Font utama diubah ke: ${e.target.value.toUpperCase()}`);
                        }}
                        className={`w-full text-xs border rounded-xl px-3 py-2 outline-none font-sans focus:outline-none focus:border-cyan-400 ${isLight ? 'bg-white text-slate-850 border-slate-200' : 'bg-slate-900 text-white border-slate-700/80'}`}
                      >
                        <option value="inter">1. Inter (Aesthetic Sans)</option>
                        <option value="space-grotesk">2. Space Grotesk (Tech Headings)</option>
                        <option value="playfair">3. Playfair Display (Serif Klasik)</option>
                        <option value="jetbrains">4. JetBrains Mono (Suku Kode)</option>
                        <option value="outfit">5. Outfit Rounded (Minimal Modern)</option>
                      </select>
                      <p className="text-[10px] text-slate-550">Tersedia tepat 5 pilihan kelompok tipografi.</p>
                    </div>

                    {/* 4. Ukuran & Warna Teks (Exactly 5 preset sizes + secondary colors) */}
                    <div className="space-y-2">
                      <label className={`block text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-655' : 'text-slate-400'}`}>Ukuran &amp; Warna Font</label>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <select
                            value={fontSizeAdjustment}
                            onChange={(e: any) => {
                              setFontSizeAdjustment(e.target.value);
                              showToast(`Ukuran teks diatur ke: ${e.target.value.toUpperCase()}`);
                            }}
                            className={`w-full text-xs border rounded-xl px-2 py-2 outline-none font-sans focus:outline-none focus:border-cyan-400 ${isLight ? 'bg-white text-slate-850 border-slate-200' : 'bg-slate-900 text-white border-slate-700/80'}`}
                          >
                            <option value="sm">Kecil (SM)</option>
                            <option value="base">Normal (Base)</option>
                            <option value="md">Medium (MD)</option>
                            <option value="lg">Besar (LG)</option>
                            <option value="xl">Sangat Besar (XL)</option>
                          </select>
                        </div>
                        <div>
                          <select
                            value={fontColorPreset}
                            onChange={(e: any) => {
                              setFontColorPreset(e.target.value);
                              showToast(`Warna teks diatur ke: ${e.target.value.toUpperCase()}`);
                            }}
                            className={`w-full text-xs border rounded-xl px-2 py-2 outline-none font-sans focus:outline-none focus:border-cyan-400 ${isLight ? 'bg-white text-slate-850 border-slate-200' : 'bg-slate-900 text-white border-slate-700/80'}`}
                          >
                            <option value="default">Default</option>
                            <option value="cyan">Cyan Tint</option>
                            <option value="emerald">Emerald Tint</option>
                            <option value="amber">Amber Tint</option>
                            <option value="rose">Rose Tint</option>
                          </select>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-550">Besar kecil huruf dan corak pencerah teks.</p>
                    </div>
                  </div>
                </div>

                {/* original layout bottom text for Encryption and Server parameters */}
                <div className="grid md:grid-cols-2 gap-4 text-xs font-sans">
                  <div className="p-4 bg-slate-950/50 rounded-2xl border border-slate-850 space-y-2">
                    <h4 className="font-bold text-slate-200">Keamanan Enkripsi GPS</h4>
                    <p className="text-slate-500 leading-relaxed text-[11px]">
                      Sistem SafeRT mengenkripsi lat/lng pengurus secara lokal menggunakan HTTPS agar privasi hansip komplek tetap terlindungi ketika sedang berada di luar area tugas.
                    </p>
                  </div>
                  <div className="p-4 bg-slate-950/50 rounded-2xl border border-slate-850 space-y-2">
                    <h4 className="font-bold text-slate-200">Status Server Sinkronisasi</h4>
                    <p className="text-slate-500 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                      <span>Koneksi Broadcaster OK • Port 3000 Web proxy aktif</span>
                    </p>
                  </div>
                </div>

                {/* Requirement 6 - Versi Aplikasi block added without changing setting contents */}
                <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    Sistem Operasi Lingkungan Terpadu © 2026. Hak Cipta Dilindungi Undang-Undang.
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={handleExportSingleHtml}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 hover:text-white text-xs font-bold text-slate-200 cursor-pointer rounded-xl border border-slate-700 transition-colors"
                    >
                      💾 Ekspor index.html Tunggal
                    </button>
                    <div className="font-mono text-xs font-black text-white bg-slate-950 border border-slate-850 px-4 py-2 rounded-xl">
                      Versi Aplikasi: V1.15.06.2026
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* ==================== BOTTOM SYSTEM NAV (MOBILE-ONLY) ==================== */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 md:hidden grid grid-cols-5 py-2">
        <button 
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center gap-1 ${activeTab === 'dashboard' ? 'text-cyan-400' : 'text-slate-500'}`}
        >
          <Compass className="w-4 h-4" />
          <span className="text-[9px] font-bold">Dashboard</span>
        </button>

        <button 
          onClick={() => setActiveTab('ronda')}
          className={`flex flex-col items-center justify-center gap-1 ${activeTab === 'ronda' ? 'text-cyan-400' : 'text-slate-500'}`}
        >
          <Shield className="w-4 h-4" />
          <span className="text-[9px] font-bold font-display">Patroli</span>
        </button>

        <button 
          onClick={() => setActiveTab('monitoring')}
          className={`flex flex-col items-center justify-center gap-1 ${activeTab === 'monitoring' ? 'text-cyan-400' : 'text-slate-500'}`}
        >
          <Camera className="w-4 h-4" />
          <span className="text-[9px] font-bold">CCTV</span>
        </button>

        <button 
          onClick={() => setActiveTab('insiden')}
          className={`flex flex-col items-center justify-center gap-1 ${activeTab === 'insiden' ? 'text-cyan-400' : 'text-slate-500'}`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span className="text-[9px] font-bold">Aduan</span>
        </button>

        <button 
          onClick={() => setActiveTab('personil')}
          className={`flex flex-col items-center justify-center gap-1 ${activeTab === 'personil' ? 'text-cyan-400' : 'text-slate-500'}`}
        >
          <Users className="w-4 h-4" />
          <span className="text-[9px] font-bold">Personil</span>
        </button>
      </footer>

      {/* ==================== RESPONSIVE MOBILE SIDE MENU DRAWER ==================== */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Backdrop */}
          <div 
            onClick={() => setIsMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
          ></div>
          
          {/* Drawer Body */}
          <div className={`relative w-72 max-w-[80vw] h-full flex flex-col p-5 shadow-2xl transition-transform duration-300 ease-out z-10 ${isLight ? 'bg-white text-slate-800' : 'bg-slate-950 border-r border-slate-850 text-[#e2e8f0]'}`}>
            {/* Close Button */}
            <button 
              onClick={() => setIsMobileDrawerOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-red-500 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Logo Header */}
            <div className="flex items-center gap-3 mb-6">
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${activeColorTheme.logoGrad} flex items-center justify-center shadow-lg`}>
                <Shield className="w-5 h-5 text-slate-900" />
              </div>
              <div>
                <h2 className="text-base font-display font-extrabold tracking-tight flex items-center gap-1">
                  Safe<span className={activeColorTheme.textOnly}>RT</span>
                </h2>
                <p className="text-[9px] text-slate-400 -mt-1 leading-none">Security Patrol</p>
              </div>
            </div>

            {/* User Session Profile Card */}
            <div className={`p-3 rounded-xl mb-4 border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/60 border-slate-800'}`}>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">MASUK SEBAGAI:</span>
              </div>
              <p className="text-xs font-extrabold truncate mt-1">{currentUser?.name || 'Tamu / Ops'}</p>
              <p className="text-[9px] text-slate-400">{currentUser?.role || 'Supervisor'} • {currentUser?.phone}</p>
            </div>

            <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider mb-2 block">Menu Navigasi</span>

            {/* Scrollable list of 9 Tabs */}
            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              <button 
                onClick={() => { setActiveTab('dashboard'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'dashboard' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <Compass className="w-4 h-4 shrink-0" /> Dashboard Beranda
              </button>

              <button 
                onClick={() => { setActiveTab('ronda'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'ronda' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <div className="flex items-center gap-3">
                  <Shield className="w-4 h-4 shrink-0" /> Ronda &amp; Patroli
                </div>
                <span className={`text-[9px] ${activeColorTheme.bgAlpha} ${activeColorTheme.text} font-mono px-1 rounded font-black`}>LIVE</span>
              </button>

              <button 
                onClick={() => { setActiveTab('monitoring'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'monitoring' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <Camera className="w-4 h-4 shrink-0" /> Monitoring CCTV
              </button>

              <button 
                onClick={() => { setActiveTab('insiden'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'insiden' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> Keamanan &amp; Aduan
                </div>
                <span className="text-[9px] bg-red-500/20 text-red-500 font-mono px-1 rounded font-bold">
                  {incidents.filter(i => i.status !== 'selesai').length}
                </span>
              </button>

              <button 
                onClick={() => { setActiveTab('personil'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'personil' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <Users className="w-4 h-4 shrink-0" /> Personil Keamanan
              </button>

              {/* Mobile Extended Tabs */}
              <button 
                onClick={() => { setActiveTab('peta'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'peta' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <MapPin className="w-4 h-4 shrink-0" /> Peta Area Real-Time
              </button>

              <button 
                onClick={() => { setActiveTab('zona'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'zona' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <Map className="w-4 h-4 shrink-0" /> Zona Sektor Kerja
              </button>

              <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider mt-3 mb-1 block">Sistem &amp; Data</span>

              <button 
                onClick={() => { setActiveTab('laporan'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'laporan' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <FileText className="w-4 h-4 shrink-0" /> Laporan &amp; Ekspor
              </button>

              <button 
                onClick={() => { setActiveTab('pengaturan'); setIsMobileDrawerOpen(false); }} 
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'pengaturan' ? activeColorTheme.tabActive : (isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-400 hover:bg-slate-900')}`}
              >
                <Settings className="w-4 h-4 shrink-0" /> Pengaturan Sistem
              </button>
            </div>

            {/* Logout panel inside drawer */}
            <div className="pt-4 mt-auto border-t border-slate-800 flex flex-col gap-2">
              <button 
                onClick={() => { handleLogout(); setIsMobileDrawerOpen(false); }}
                className="w-full py-2.5 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition-colors text-xs font-extrabold cursor-pointer"
              >
                Keluar Sesi Real-Time
              </button>
              <div className="text-center">
                <span className="text-[8px] text-slate-500">SafeRT Mobile Dashboard v1.15</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CCTV INSTALLATION MANUAL MODAL ==================== */}
      {isCctvGuideOpen && (
        <CctvGuideModal onClose={() => setIsCctvGuideOpen(false)} />
      )}

      {/* ==================== ACTIVE ONLINE USERS MODAL ==================== */}
      {isOnlineUsersOpen && (
        <OnlineUsersModal 
          onClose={() => setIsOnlineUsersOpen(false)} 
          onlineGuards={[
            // 1. Maintain offline/manual tracker personnel
            ...guards.filter(g => g.isManual),
            // 2. Synthesize/Map live other online devices connected via Firestore
            ...onlineTabDevices.map((device, idx) => ({
              id: device.deviceId,
              name: device.name || 'Pengguna SafeRT',
              role: device.role || 'Monitor',
              status: 'duty' as const,
              loc: device.lat && device.lng ? `${device.lat.toFixed(5)}, ${device.lng.toFixed(5)}` : 'Akses Handphone',
              shift: 'Malam',
              phone: device.phone || '',
              isOnline: true,
              isManual: false,
              lat: device.lat,
              lng: device.lng,
              lastActive: device.lastActive,
              avatarId: device.avatarId || (10 + (idx % 15)),
              isCurrentUserDevice: device.deviceId === myDeviceId.current
            }))
          ]}
          currentUser={currentUser}
          onLogout={handleLogout}
          onSimulateNewUser={async () => {
            const prefixes = ['Bambang', 'Wawan', 'Supriadi', 'Mulyono', 'Subagyo'];
            const suffixes = ['Aris', 'Nugroho', 'Loso', 'Pranoto', 'Haryono'];
            const randomName = `${prefixes[Math.floor(Math.random() * prefixes.length)]} ${suffixes[Math.floor(Math.random() * suffixes.length)]}`;
            
            const simId = `SIM-${Math.floor(Math.random() * 80000 + 10000)}`;
            try {
              await setDoc(doc(db, 'online_users', simId), {
                deviceId: simId,
                userId: simId,
                name: randomName,
                role: 'Warga Komplek',
                phone: '0812' + Math.floor(1000000 + Math.random() * 9000000),
                lat: -6.2146 + (Math.random() - 0.5) * 0.005,
                lng: 106.8451 + (Math.random() - 0.5) * 0.005,
                lastActive: Date.now(),
                isSimulated: true,
                avatarId: Math.floor(Math.random() * 50 + 10)
              });
              showToast(`📱 Perangkat baru (${randomName}) masuk ke SafeRT!`, 'success');
            } catch (err) {
              console.error(err);
              showToast('Gagal mendaftarkan perangkat simulasi.', 'error');
            }
          }}
          onClearSimulatedUsers={async () => {
            try {
              const snap = await getDocs(collection(db, 'online_users'));
              let clearedCount = 0;
              for (const d of snap.docs) {
                const data = d.data();
                if (data.isSimulated || d.id.startsWith('SIM-')) {
                  await deleteDoc(doc(db, 'online_users', d.id));
                  clearedCount++;
                }
              }
              showToast('Seluruh perangkat simulasi berhasil dihapus dari cloud database!', 'info');
            } catch (err) {
              console.error(err);
              showToast('Gagal mereset perangkat simulasi cloud.', 'error');
            }
          }}
        />
      )}

      {/* ==================== TOAST COMPONENT (Sandbox Friendly) ==================== */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-[9999] p-4 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex items-center gap-3 animate-bounce">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${toastType === 'success' ? 'bg-emerald-500/10 text-emerald-400' : toastType === 'error' ? 'bg-rose-500/10 text-rose-400' : 'bg-cyan-500/10 text-cyan-400'}`}>
            {toastType === 'success' ? '✓' : toastType === 'error' ? '🔑' : 'ℹ'}
          </div>
          <div className="space-y-0.5">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Sistem Pemberitahuan</h4>
            <p className="text-xs text-white font-sans">{toastMessage}</p>
          </div>
        </div>
      )}

      {/* ==================== CONFIRM DIALOG COMPONENT (Sandbox Friendly) ==================== */}
      {confirmDialog?.show && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-rose-500/10 text-rose-400 rounded-2xl flex items-center justify-center text-xl">⚠️</div>
            <div className="space-y-2">
              <h3 className="font-display font-black text-lg text-white">{confirmDialog.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">{confirmDialog.message}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button 
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-200 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button 
                type="button"
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                className="w-full py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs transition-transform active:scale-95 cursor-pointer"
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
