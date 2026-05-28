/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Clock, CheckCircle2, ChevronRight, Trash2, Edit2, UserPlus, Link2, Copy, MoreVertical } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../lib/AuthContext';
import { Project } from '../types';

interface DashboardProps {
  projects: Project[];
  onSelectProject: (id: string) => void;
  onDeleteProject: (id: string) => Promise<void>;
  onEditProject: (project: Project) => void;
  onJoinProject: (id: string) => Promise<void>;
  onNavigateProfile: () => void;
  totalPiutang: number;
  totalHutang: number;
  unsettledDebts?: { projectTitle: string; activityTitle: string; amount: number; projectId: string; activityId: string }[];
  unsettledReceivables?: { projectTitle: string; activityTitle: string; amount: number; projectId: string; activityId: string }[];
}

export default function Dashboard({ 
  projects, 
  onSelectProject, 
  onDeleteProject, 
  onEditProject, 
  onJoinProject, 
  onNavigateProfile, 
  totalPiutang, 
  totalHutang, 
  unsettledDebts = [],
  unsettledReceivables = []
}: DashboardProps) {
  const [isJoining, setIsJoining] = React.useState(false);
  const [joinCode, setJoinCode] = React.useState('');
  const [error, setError] = React.useState('');
  const [projectToDelete, setProjectToDelete] = React.useState<Project | null>(null);
  const [showDebtDetail, setShowDebtDetail] = React.useState(false);
  const [showReceivableDetail, setShowReceivableDetail] = React.useState(false);
  const { user } = useAuth();
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);

  // Close menu on click outside
  React.useEffect(() => {
    const handleClickOutside = () => setOpenMenuId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError('');
    try {
      await onJoinProject(joinCode.trim());
      setJoinCode('');
      setIsJoining(false);
      toast.success('Berhasil bergabung!');
    } catch (err: any) {
      setError(err.message || 'Gagal bergabung ke project');
      toast.error(err.message || 'Gagal bergabung');
    }
  };

  const handleEdit = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    
    const isCreator = project.creatorId === user.uid;
    const isFirstInIds = project.participantIds?.[0] === user.uid;
    const isFirstParticipant = project.participants?.[0]?.userId === user.uid || project.participants?.[0]?.id === user.uid;
    
    // Legacy Admin fallback
    const isLegacyOwner = !project.creatorId && (isFirstInIds || isFirstParticipant);

    if (!isCreator && !isLegacyOwner) {
      toast.error('Hanya admin yang bisa mengedit project ini');
      return;
    }
    onEditProject(project);
  };

  const handleDeleteRequest = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;

    const isCreator = project.creatorId === user.uid;
    const isFirstInIds = project.participantIds?.[0] === user.uid;
    const isFirstParticipant = project.participants?.[0]?.userId === user.uid || project.participants?.[0]?.id === user.uid;
    const isAnyParticipant = project.participantIds?.includes(user.uid);
    
    const isLegacyOwner = !project.creatorId && (isFirstInIds || isFirstParticipant || isAnyParticipant);

    if (!isCreator && !isLegacyOwner) {
      toast.error('Hanya admin yang bisa menghapus project ini');
      return;
    }

    setProjectToDelete(project);
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;

    const loadingToast = toast.loading('Menghapus project...');
    try {
      await onDeleteProject(projectToDelete.id);
      toast.dismiss(loadingToast);
      toast.success('Project berhasil dihapus');
      setProjectToDelete(null);
    } catch (error: any) {
      toast.dismiss(loadingToast);
      console.error('DEBUG [Delete Failed]:', error);
      const errorMsg = error.message?.includes('permission') 
        ? 'Izin ditolak (Firebase rules). Akun admin tidak sinkron.' 
        : `Gagal menghapus: ${error.message || 'Error tidak diketahui'}`;
      toast.error(errorMsg);
      setProjectToDelete(null);
    }
  };

  return (
    <div className="px-5 pt-8 max-w-lg mx-auto">
      <header className="mb-6 flex justify-between items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-black text-2xl text-slate-900 leading-none">Bayarin<span className="text-emerald-600">Dulu</span></h1>
          </div>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">Pengelola Piutang dan Hutang</p>
        </div>
        <button 
          onClick={onNavigateProfile}
          className="w-10 h-10 rounded-2xl border-2 border-white shadow-sm overflow-hidden bg-emerald-50 active:scale-90 transition-transform"
        >
          <img 
            src={user?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.uid}`} 
            alt="Profile" 
            className="w-full h-full object-cover"
          />
        </button>
      </header>

      {/* Main Header Card */}
      <motion.div
        id="balance-card"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-emerald-600 p-6 rounded-3xl text-white shadow-xl mb-8 relative overflow-hidden"
      >
        <div className="relative z-10">
          <div className="grid grid-cols-2 divide-x divide-emerald-500/30">
            <div 
              onClick={() => totalPiutang > 0 && setShowReceivableDetail(true)}
              className={`space-y-1 pr-4 ${totalPiutang > 0 ? 'cursor-pointer active:opacity-70' : ''}`}
            >
              <p className="text-[9px] uppercase tracking-widest opacity-80 font-bold leading-tight">Total Piutang Saya</p>
              <h2 className="text-xl font-black tabular-nums tracking-tighter flex items-center gap-1">
                {formatCurrency(totalPiutang)}
                {totalPiutang > 0 && <ChevronRight size={14} strokeWidth={3} className="opacity-50" />}
              </h2>
            </div>
            <div 
              onClick={() => totalHutang > 0 && setShowDebtDetail(true)}
              className={`space-y-1 pl-4 ${totalHutang > 0 ? 'cursor-pointer active:opacity-70' : ''}`}
            >
              <p className="text-[9px] uppercase tracking-widest opacity-80 font-bold leading-tight">Total Hutang Saya</p>
              <h2 className="text-xl font-black tabular-nums tracking-tighter text-emerald-100 flex items-center gap-1">
                {formatCurrency(totalHutang)}
                {totalHutang > 0 && <ChevronRight size={14} strokeWidth={3} className="opacity-50" />}
              </h2>
            </div>
          </div>
          <div className="mt-6 text-[10px]">
            <div className="bg-emerald-700/50 rounded-lg p-2 backdrop-blur-sm inline-block">
              <div className="opacity-70">Project Aktif</div>
              <div className="font-bold text-sm">
                {projects.filter(p => p.status === 'running').length} Aktif
              </div>
            </div>
          </div>
        </div>
        <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-400/20 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl"></div>
      </motion.div>

      {/* Receivables Detail Modal */}
      <AnimatePresence>
        {showReceivableDetail && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowReceivableDetail(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="bg-white rounded-t-[32px] sm:rounded-[32px] p-6 w-full max-w-sm relative z-10 shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-6 sm:hidden" />
              
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-black text-slate-900 leading-tight">Detail Piutang</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Uang yang ditalangi</p>
                </div>
                <div className="bg-emerald-50 text-emerald-600 px-3 py-1 rounded-xl text-xs font-black tabular-nums">
                  {formatCurrency(totalPiutang)}
                </div>
              </div>

              <div className="overflow-y-auto pr-1 flex-1 space-y-3 custom-scrollbar">
                {unsettledReceivables.length === 0 ? (
                  <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <p className="text-slate-400 font-bold text-[10px] uppercase tracking-wider">Tidak ada data detail</p>
                  </div>
                ) : (
                  unsettledReceivables.map((rec, idx) => (
                    <motion.div 
                      key={`${rec.projectId}-${rec.activityId}-${idx}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      onClick={() => {
                        setShowReceivableDetail(false);
                        onSelectProject(rec.projectId);
                      }}
                      className="bg-slate-50 rounded-2xl p-4 border border-slate-100 hover:border-emerald-100 transition-all cursor-pointer group"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex-1 pr-2">
                          <p className="text-[8px] font-black text-emerald-600 uppercase tracking-widest mb-0.5 line-clamp-1">{rec.projectTitle}</p>
                          <p className="text-xs font-bold text-slate-700 line-clamp-1 group-hover:text-emerald-900 transition-colors">{rec.activityTitle}</p>
                        </div>
                        <p className="text-xs font-black text-slate-900 tabular-nums">{formatCurrency(rec.amount)}</p>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>

              <button 
                onClick={() => setShowReceivableDetail(false)}
                className="mt-6 w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg active:scale-95 transition-all"
              >
                Tutup
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Debt Detail Modal */}
      <AnimatePresence>
        {showDebtDetail && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDebtDetail(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="bg-white rounded-t-[32px] sm:rounded-[32px] p-6 w-full max-w-sm relative z-10 shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-6 sm:hidden" />
              
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-black text-slate-900 leading-tight">Detail Hutang</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Kegiatan Belum Lunas</p>
                </div>
                <div className="bg-red-50 text-red-600 px-3 py-1 rounded-xl text-xs font-black tabular-nums">
                  {formatCurrency(totalHutang)}
                </div>
              </div>

              <div className="overflow-y-auto pr-1 flex-1 space-y-3 custom-scrollbar">
                {unsettledDebts.length === 0 ? (
                  <div className="py-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    <p className="text-slate-400 font-bold text-[10px] uppercase tracking-wider">Tidak ada data detail</p>
                  </div>
                ) : (
                  unsettledDebts.map((debt, idx) => (
                    <motion.div 
                      key={`${debt.projectId}-${debt.activityId}-${idx}`}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      onClick={() => {
                        setShowDebtDetail(false);
                        onSelectProject(debt.projectId);
                        // We would need to pass activity selection too, but let's just go to project for now
                      }}
                      className="bg-slate-50 rounded-2xl p-4 border border-slate-100 hover:border-emerald-100 transition-all cursor-pointer group"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex-1 pr-2">
                          <p className="text-[8px] font-black text-emerald-600 uppercase tracking-widest mb-0.5 line-clamp-1">{debt.projectTitle}</p>
                          <p className="text-xs font-bold text-slate-700 line-clamp-1 group-hover:text-emerald-900 transition-colors">{debt.activityTitle}</p>
                        </div>
                        <p className="text-xs font-black text-slate-900 tabular-nums">{formatCurrency(debt.amount)}</p>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>

              <button 
                onClick={() => setShowDebtDetail(false)}
                className="mt-6 w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg active:scale-95 transition-all"
              >
                Tutup
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <section className="bg-slate-50/50 -mx-5 px-5 py-6 rounded-t-[2.5rem]">
        <div className="flex justify-between items-center px-1 mb-4">
          <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest leading-none">Daftar Project</h3>
          <button 
            onClick={() => setIsJoining(!isJoining)}
            className="text-[10px] text-emerald-600 font-black uppercase tracking-widest flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-xl hover:bg-emerald-100 transition-colors"
          >
            <UserPlus size={12} strokeWidth={3} /> Gabung
          </button>
        </div>

        {isJoining && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-6 bg-white p-5 rounded-[24px] border-2 border-emerald-100 shadow-sm overflow-hidden"
          >
            <form onSubmit={handleJoinSubmit} className="space-y-3">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] mb-1">Punya Kode Project?</div>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Kode (misal: ABC-123)"
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold uppercase tracking-widest outline-hidden focus:border-emerald-500 transition-colors"
                />
                <button 
                  type="submit"
                  className="bg-emerald-600 text-white px-6 rounded-2xl text-[10px] font-black uppercase tracking-widest active:scale-95 transition-transform"
                >
                  Join
                </button>
              </div>
              {error && <p className="text-[9px] text-red-500 font-bold uppercase tracking-wider">{error}</p>}
            </form>
          </motion.div>
        )}

        <div className="space-y-3">
          {projects.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-2xl border border-slate-200">
              <Users size={32} className="mx-auto text-slate-300 mb-3" />
              <p className="text-slate-400 font-bold text-[11px] uppercase tracking-wider">Belum ada project</p>
            </div>
          ) : (
            projects.map((project, index) => {
              const isOwner = project.creatorId === user?.uid;
              return (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => onSelectProject(project.id)}
                  className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm hover:border-emerald-200 transition-all cursor-pointer group relative overflow-visible"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1 pr-8">
                      <span className="text-xs font-bold text-slate-900 line-clamp-1 leading-tight">{project.title}</span>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[8px] px-1.5 py-0.5 rounded-md font-black uppercase tracking-wider ${
                          project.status === 'running' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {project.status === 'running' ? 'Berjalan' : 'Selesai'}
                        </span>
                      </div>
                    </div>
                    
                    {isOwner && (
                      <div className="absolute top-2 right-2">
                        <div className="relative">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId(openMenuId === project.id ? null : project.id);
                            }}
                            className={`p-1.5 rounded-lg transition-all ${openMenuId === project.id ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-50 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'}`}
                          >
                            <MoreVertical size={14} strokeWidth={3} />
                          </button>

                          <AnimatePresence>
                            {openMenuId === project.id && (
                              <motion.div 
                                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                className="absolute right-0 top-full mt-1 w-32 bg-white rounded-xl shadow-xl border border-slate-100 py-1 z-30"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button 
                                  onClick={(e) => {
                                    handleEdit(project, e);
                                    setOpenMenuId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left text-[10px] font-black text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 transition-colors"
                                >
                                  <Edit2 size={12} strokeWidth={3} /> EDIT
                                </button>
                                <button 
                                  onClick={(e) => {
                                    handleDeleteRequest(project, e);
                                    setOpenMenuId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left text-[10px] font-black text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                                >
                                  <Trash2 size={12} strokeWidth={3} /> HAPUS
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    )}
                  </div>
                
                <div className="flex justify-between items-end">
                  <div className="flex -space-x-1.5 grayscale group-hover:grayscale-0 transition-all">
                    {project.participants.slice(0, 3).map((p) => (
                      <div key={p.id} className="w-6 h-6 rounded-full border-2 border-white overflow-hidden bg-slate-100">
                        <img src={p.avatar} alt={p.name} className="w-full h-full" />
                      </div>
                    ))}
                    {project.participants.length > 3 && (
                      <div className="w-6 h-6 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center text-[8px] text-slate-500 font-bold">
                        +{project.participants.length - 3}
                      </div>
                    )}
                  </div>
                  
                  <div className="text-right">
                    <div className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">{project.activities.length} Kegiatan</div>
                    <div className="text-sm font-black text-emerald-600 tabular-nums">
                      {formatCurrency(project.activities.reduce((acc, a) => acc + a.totalAmount, 0))}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
        </div>
      </section>

      {/* Delete Confirmation Modal */}
      {projectToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 sm:p-0">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setProjectToDelete(null)}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-[32px] p-8 w-full max-w-sm relative z-10 shadow-2xl overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-full -translate-y-12 translate-x-12 -z-10" />
            
            <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center text-red-600 mb-6">
              <Trash2 size={32} />
            </div>
            
            <h3 className="text-xl font-black text-slate-900 mb-2 leading-tight">Hapus Project?</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              Seluruh data dalam <span className="font-bold text-slate-900">"{projectToDelete.title}"</span> akan terhapus permanen. Tindakan ini tidak dapat dibatalkan.
            </p>
            
            <div className="flex flex-col gap-3">
              <button 
                onClick={confirmDelete}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-red-200 transition-all active:scale-95"
              >
                Ya, Hapus Permanen
              </button>
              <button 
                onClick={() => setProjectToDelete(null)}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] transition-all active:scale-95"
              >
                Batalkan
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

