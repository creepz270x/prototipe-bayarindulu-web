import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Users, Check, AlertCircle, Plus, Search } from 'lucide-react';
import { Participant, Project } from '../types';
// Firebase removed

interface JoinProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  onJoin: (participant?: Participant, newName?: string) => Promise<void>;
  currentUser: Participant;
}

export default function JoinProjectModal({ isOpen, onClose, projectId, onJoin, currentUser }: JoinProjectModalProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'pick' | 'new-name'>('pick');
  const [newName, setNewName] = useState(currentUser.name);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (isOpen && projectId) {
      const fetchProject = async () => {
        setLoading(true);
        try {
          const stored = localStorage.getItem('bayarindulu_projects');
          if (stored) {
            const allProjects: Project[] = JSON.parse(stored);
            const found = allProjects.find(p => p.id === projectId);
            if (found) {
              setProject(found);
            } else {
              setError('Project tidak ditemukan');
            }
          } else {
             setError('Project tidak ditemukan');
          }
        } catch (err) {
          console.error(err);
          setError('Gagal memuat data project');
        } finally {
          setLoading(false);
        }
      };
      fetchProject();
    }
  }, [isOpen, projectId]);

  const unclaimedParticipants = project?.participants.filter(p => !p.userId) || [];

  const handleClaim = async (p: Participant) => {
    setJoining(true);
    try {
      await onJoin(p);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Gagal bergabung');
    } finally {
      setJoining(false);
    }
  };

  const handleAddNew = async () => {
    if (!newName.trim()) return;
    setJoining(true);
    try {
      await onJoin(undefined, newName.trim());
      onClose();
    } catch (err: any) {
      setError(err.message || 'Gagal bergabung');
    } finally {
      setJoining(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="p-6 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Gabung Project</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">{project?.title || 'Memuat...'}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white rounded-xl transition-colors text-slate-400">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="py-12 flex flex-col items-center gap-4">
              <div className="w-10 h-10 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin" />
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Memuat...</p>
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <AlertCircle className="mx-auto text-red-500 mb-4" size={32} />
              <p className="text-sm font-bold text-slate-900 mb-2">{error}</p>
              <button onClick={onClose} className="text-xs font-black text-emerald-600 uppercase tracking-widest">Tutup</button>
            </div>
          ) : step === 'pick' ? (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-[11px] font-bold text-slate-500 leading-relaxed">
                  Apakah namamu sudah ada di project ini? Pilih untuk sinkronisasi, atau buat baru.
                </p>
              </div>

              <div className="space-y-2">
                {unclaimedParticipants.length > 0 ? (
                  <>
                    <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Pilih Identitas</h3>
                    {unclaimedParticipants.map(p => (
                      <button
                        key={p.id}
                        disabled={joining}
                        onClick={() => handleClaim(p)}
                        className="w-full flex items-center gap-3 p-4 bg-slate-50 hover:bg-emerald-50 rounded-2xl border border-slate-100 hover:border-emerald-200 transition-all group"
                      >
                        <div className="w-10 h-10 rounded-full bg-white border border-slate-200 overflow-hidden">
                          <img src={p.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.id}`} alt={p.name} className="w-full h-full" />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-[11px] font-black text-slate-900 group-hover:text-emerald-900">{p.name}</p>
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Ketuk untuk pilih</p>
                        </div>
                        <Check className="text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" size={16} />
                      </button>
                    ))}
                  </>
                ) : (
                  <div className="text-center py-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tidak ada nama tersedia</p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 text-center">
                <button
                  disabled={joining}
                  onClick={() => setStep('new-name')}
                  className="flex items-center justify-center gap-2 w-full py-4 text-[10px] font-black text-emerald-600 uppercase tracking-widest hover:text-emerald-700 transition-colors"
                >
                  <Plus size={16} />
                  Gunakan Nama Baru
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-[11px] font-bold text-slate-500 leading-relaxed">
                  Masukkan namamu untuk bergabung ke project ini sebagai partisipan baru.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Nama Panggilan</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full h-12 px-4 bg-slate-50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 border border-slate-100 text-sm font-bold"
                />
              </div>

              <div className="flex gap-2">
                <button
                  disabled={joining}
                  onClick={() => setStep('pick')}
                  className="flex-1 h-12 text-[10px] font-black text-slate-400 uppercase tracking-widest hover:bg-slate-50 rounded-2xl transition-colors"
                >
                  Kembali
                </button>
                <button
                  disabled={joining || !newName.trim()}
                  onClick={handleAddNew}
                  className="flex-[2] h-12 bg-emerald-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-emerald-200 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {joining ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Memproses...
                    </>
                  ) : 'Bergabung'}
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
