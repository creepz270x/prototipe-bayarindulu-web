/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, Clock, CheckCircle2, ChevronRight, Trash2, Edit2, UserPlus, Link2, Copy, MoreVertical, Bell } from 'lucide-react';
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
  onNavigateNotifications: () => void;
  onSelectProjectAndActivity: (projectId: string, activityId: string) => void;
  totalPiutang: number;
  totalHutang: number;
  unsettledDebts?: { projectTitle: string; activityTitle: string; amount: number; projectId: string; activityId: string; otherParticipant?: { id: string; name: string; avatar?: string } }[];
  unsettledReceivables?: { projectTitle: string; activityTitle: string; amount: number; projectId: string; activityId: string; otherParticipant?: { id: string; name: string; avatar?: string } }[];
}

export default function Dashboard({ 
  projects, 
  onSelectProject, 
  onDeleteProject, 
  onEditProject, 
  onJoinProject, 
  onNavigateProfile,
  onNavigateNotifications,
  onSelectProjectAndActivity,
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
  const { unreadCount } = useNotifications();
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
    <div className="max-w-lg mx-auto bg-slate-50 min-h-screen">
      <header className="pt-8 px-5 pb-2 flex justify-between items-center">
        <div>
          <div className="flex items-center">
            <h1 className="font-black text-[24px] text-slate-900 leading-none tracking-[-0.5px]">
              Bayarin<span className="text-emerald-600">Dulu</span>
            </h1>
          </div>
          <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-[0.5px] mt-[2px]">Pengelola Piutang dan Hutang</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={onNavigateNotifications}
            className="relative w-[42px] h-[42px] rounded-full border-[1.5px] border-slate-100 bg-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <Bell size={22} className="text-slate-900" />
            {unreadCount > 0 && (
              <span className="absolute top-[8px] right-[10px] w-2.5 h-2.5 bg-red-500 border-2 border-white rounded-full"></span>
            )}
          </button>
          <button 
            onClick={onNavigateProfile}
            className="w-[42px] h-[42px] rounded-full border-2 border-slate-100 overflow-hidden bg-emerald-50 active:scale-90 transition-transform"
          >
            <img 
              src={user?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.uid}`} 
              alt="Profile" 
              className="w-full h-full object-cover"
            />
          </button>
        </div>
      </header>

      {/* Main Header Card */}
      <motion.div
        id="balance-card"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-emerald-600 p-6 rounded-[28px] text-white shadow-[0_8px_20px_rgba(5,150,105,0.3)] mx-4 mb-4 relative"
      >
        <div className="relative z-10 flex">
          <div 
            onClick={() => totalPiutang > 0 && setShowReceivableDetail(true)}
            className={`flex-1 ${totalPiutang > 0 ? 'cursor-pointer active:opacity-70' : ''}`}
          >
            <p className="text-[9px] uppercase tracking-[1px] text-white/70 font-black mb-1">Total Piutang Saya</p>
            <h2 className="text-[20px] font-black tabular-nums tracking-tight flex items-center">
              {formatCurrency(totalPiutang)}
              {totalPiutang > 0 && <ChevronRight size={16} strokeWidth={3} className="text-white/70 ml-1" />}
            </h2>
          </div>

          <div className="w-[1px] h-10 bg-white/20 mt-1 mx-2"></div>

          <div 
            onClick={() => totalHutang > 0 && setShowDebtDetail(true)}
            className={`flex-1 pl-4 ${totalHutang > 0 ? 'cursor-pointer active:opacity-70' : ''}`}
          >
            <p className="text-[9px] uppercase tracking-[1px] text-white/70 font-black mb-1">Total Hutang Saya</p>
            <h2 className="text-[20px] font-black tabular-nums tracking-tight flex items-center">
              {formatCurrency(totalHutang)}
              {totalHutang > 0 && <ChevronRight size={16} strokeWidth={3} className="text-white/70 ml-1" />}
            </h2>
          </div>
        </div>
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
                        onSelectProjectAndActivity(rec.projectId, rec.activityId);
                      }}
                      className="bg-slate-50 rounded-2xl p-4 border border-slate-100 hover:border-emerald-100 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full border-2 border-slate-100 overflow-hidden bg-slate-200 shrink-0">
                          <img 
                            src={rec.otherParticipant?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${rec.otherParticipant?.id || rec.projectId}`} 
                            alt={rec.otherParticipant?.name || 'User'} 
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 pr-2">
                          <p className="text-sm font-black text-slate-900 leading-tight mb-0.5">{rec.otherParticipant?.name || 'Anonim'}</p>
                          <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-0.5 line-clamp-1">{rec.projectTitle}</p>
                          <p className="text-xs font-bold text-slate-400 line-clamp-1">{rec.activityTitle}</p>
                        </div>
                        <p className="text-xs font-black text-slate-900 tabular-nums shrink-0">{formatCurrency(rec.amount)}</p>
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
                        onSelectProjectAndActivity(debt.projectId, debt.activityId);
                      }}
                      className="bg-slate-50 rounded-2xl p-4 border border-slate-100 hover:border-red-100 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full border-2 border-slate-100 overflow-hidden bg-slate-200 shrink-0">
                          <img 
                            src={debt.otherParticipant?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${debt.otherParticipant?.id || debt.projectId}`} 
                            alt={debt.otherParticipant?.name || 'User'} 
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 pr-2">
                          <p className="text-sm font-black text-slate-900 leading-tight mb-0.5">{debt.otherParticipant?.name || 'Anonim'}</p>
                          <p className="text-[10px] font-bold text-red-600 uppercase tracking-widest mb-0.5 line-clamp-1">{debt.projectTitle}</p>
                          <p className="text-xs font-bold text-slate-400 line-clamp-1">{debt.activityTitle}</p>
                        </div>
                        <p className="text-xs font-black text-slate-900 tabular-nums shrink-0">{formatCurrency(debt.amount)}</p>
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

      <section className="px-4 py-2">
        <div className="flex justify-between items-center mb-2 px-1">
          <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[1.5px]">Daftar Project</h3>
          <button 
            onClick={() => setIsJoining(!isJoining)}
            className="text-[11px] text-emerald-600 font-extrabold uppercase tracking-[0.5px] flex items-center gap-1.5 bg-emerald-50 px-3 py-1 rounded-[12px] hover:bg-emerald-100 transition-colors"
          >
            <UserPlus size={16} /> GABUNG
          </button>
        </div>

        {isJoining && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-4 bg-white p-4 rounded-[20px] border-[1.5px] border-emerald-600/20 shadow-sm overflow-hidden"
          >
            <form onSubmit={handleJoinSubmit} className="space-y-2">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-[1px] mb-1">Punya Kode Project?</div>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="KODE (MISAL: ABC-123)"
                  className="flex-1 bg-white border border-slate-100 rounded-[16px] px-4 py-3 text-[13px] font-bold uppercase tracking-[1px] outline-none focus:border-emerald-500 transition-colors"
                />
                <button 
                  type="submit"
                  className="bg-emerald-600 text-white px-5 rounded-[16px] text-[12px] font-black uppercase tracking-wider active:scale-95 transition-transform"
                >
                  JOIN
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
                  className="bg-white rounded-[24px] p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)] mb-3 hover:border-emerald-200 transition-all cursor-pointer group relative overflow-visible"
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

