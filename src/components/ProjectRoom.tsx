/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Plus, ChevronRight, Edit2, Trash2, MoreVertical } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Project, Activity } from '../types';
import { useAuth } from '../lib/AuthContext';

interface ProjectRoomProps {
  project: Project;
  onBack: () => void;
  onSelectActivity: (id: string) => void;
  onUpdateProject: (project: Project) => void;
  onAddActivity: (activity: Activity) => void;
  onUpdateActivity: (activity: Activity) => void;
  onDeleteActivity: (id: string) => void;
}

export default function ProjectRoom({ 
  project, 
  onBack, 
  onSelectActivity, 
  onUpdateProject,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity
}: ProjectRoomProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [newActivityTitle, setNewActivityTitle] = useState('');
  const [isCodeCopied, setIsCodeCopied] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState<string | null>(null);
  const { user } = useAuth();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState(project.title);
  const [openActivityMenuId, setOpenActivityMenuId] = useState<string | null>(null);

  // Close menu on click outside
  React.useEffect(() => {
    const handleClickOutside = () => setOpenActivityMenuId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const handleTitleSave = () => {
    if (!isProjectAdmin) return;
    if (!editedTitle.trim() || editedTitle === project.title) {
      setIsEditingTitle(false);
      setEditedTitle(project.title);
      return;
    }
    onUpdateProject({
      ...project,
      title: editedTitle.trim()
    });
    setIsEditingTitle(false);
    toast.success('Nama project diperbarui');
  };

  const isProjectAdmin = user?.uid === project.creatorId;
  const isParticipant = project.participantIds.includes(user?.uid || '');

  const handleCopyCode = () => {
    navigator.clipboard.writeText(project.id);
    setIsCodeCopied(true);
    setTimeout(() => setIsCodeCopied(false), 2000);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const handleAddClick = () => {
    if (!isProjectAdmin && !isParticipant) {
      toast.error('Gabung ke project ini dulu untuk menambah kegiatan');
      return;
    }
    setIsAdding(true);
  };

  const handleAddActivity = () => {
    if (!newActivityTitle.trim()) return;
    if (!isProjectAdmin && !isParticipant) {
      toast.error('Hanya anggota project yang bisa menambah kegiatan');
      return;
    }
    
    if (editingActivityId) {
      const activity = project.activities.find(a => a.id === editingActivityId);
      if (activity) {
        // Permission check for editing: Project Admin OR Activity Creator
        const canEditActivity = isProjectAdmin || activity.creatorId === user?.uid;
        if (!canEditActivity) {
          toast.error('Hanya pembuat kegiatan atau admin project yang bisa mengedit');
          return;
        }
        onUpdateActivity({ ...activity, title: newActivityTitle.trim() });
        toast.success('Kegiatan berhasil diubah');
      }
      setEditingActivityId(null);
    } else {
      const newActivity: Activity = {
        id: Math.random().toString(36).substr(2, 9).toUpperCase(),
        projectId: project.id,
        title: newActivityTitle.trim(),
        date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        status: 'running',
        items: [],
        totalAmount: 0,
        participantIds: project.participantIds
      };

      onAddActivity(newActivity);
      toast.success('Kegiatan baru ditambahkan');
    }

    setNewActivityTitle('');
    setIsAdding(false);
  };

  const handleEditActivity = (activity: Activity, e: React.MouseEvent) => {
    e.stopPropagation();
    const canEditActivity = isProjectAdmin || activity.creatorId === user?.uid;
    if (!canEditActivity) {
      toast.error('Hanya pembuat kegiatan atau admin project yang bisa mengedit');
      return;
    }
    setEditingActivityId(activity.id);
    setNewActivityTitle(activity.title);
    setIsAdding(true);
  };

  const handleRemoveActivity = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const activity = project.activities.find(a => a.id === id);
    const canRemoveActivity = isProjectAdmin || activity?.creatorId === user?.uid;
    if (!canRemoveActivity) {
      toast.error('Hanya pembuat kegiatan atau admin project yang bisa menghapus');
      return;
    }
    setActivityToDelete(id);
  };

  const confirmRemoveActivity = () => {
    if (activityToDelete) {
      onDeleteActivity(activityToDelete);
      toast.success('Kegiatan berhasil dihapus');
      setActivityToDelete(null);
    }
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingActivityId(null);
    setNewActivityTitle('');
  };

  const totalProjectAmount = project.activities.reduce((acc, a) => acc + a.totalAmount, 0);

  return (
    <div className="max-w-2xl mx-auto min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 bg-white z-20 px-5 py-4 flex items-center gap-3 border-b border-slate-100">
        <button 
          onClick={onBack}
          className="text-slate-400 text-xl font-bold flex items-center justify-center"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="flex-1">
          {isEditingTitle ? (
            <input
              type="text"
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={(e) => e.key === 'Enter' && handleTitleSave()}
              autoFocus
              className="w-full bg-slate-50 px-2 py-1 rounded-lg border border-emerald-500 text-sm font-bold text-slate-900 outline-hidden"
            />
          ) : (
            <div className="flex items-center gap-1.5 focus-visible:outline-hidden">
              <h1 
                onClick={() => isProjectAdmin && setIsEditingTitle(true)}
                className={`font-bold text-sm text-slate-900 leading-tight ${isProjectAdmin ? 'cursor-text hover:text-emerald-700' : ''}`}
              >
                {project.title}
              </h1>
              {isProjectAdmin && <Edit2 size={12} className="text-emerald-500/50 group-hover:text-emerald-600 transition-colors" />}
            </div>
          )}
          <div className="flex items-center gap-2">
            <p className="text-[10px] text-slate-400 font-medium">{project.date} • {project.participants.length} Orang</p>
            <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
            <button 
              onClick={handleCopyCode}
              className={`text-[10px] font-black uppercase tracking-widest transition-colors ${isCodeCopied ? 'text-emerald-500' : 'text-emerald-600 hover:text-emerald-700'}`}
            >
              {isCodeCopied ? 'Tersalin!' : `Kode: ${project.id}`}
            </button>
          </div>
        </div>
      </header>

      <div className="px-6 py-10 flex-1 space-y-10">
        {/* Project Summary */}
        <div className="bg-emerald-600 p-10 rounded-[36px] text-white shadow-xl shadow-emerald-100/50 relative overflow-hidden mb-4">
          <div className="relative z-10">
            <p 
              onClick={() => isProjectAdmin && setIsEditingTitle(true)}
              className={`text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-100 mb-3 opacity-90 ${isProjectAdmin ? 'cursor-pointer hover:text-white' : ''}`}
            >
              Pengeluaran {project.title}
            </p>
            <h2 className="text-4xl font-black tabular-nums tracking-tight">{formatCurrency(totalProjectAmount)}</h2>
          </div>
          <div className="absolute -right-6 -bottom-6 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
          <div className="absolute top-0 left-0 w-full h-full bg-linear-to-br from-white/5 to-transparent"></div>
        </div>

        {/* Sub-Activities List */}
        <section className="space-y-8 pt-4">
          <div className="flex justify-between items-end px-2 mb-2">
            <div>
              <h3 className="text-[11px] font-black text-slate-900 uppercase tracking-[0.15em] mb-1">Daftar Kegiatan</h3>
              <p className="text-[9px] text-slate-400 font-medium uppercase tracking-wider">{project.activities.length} Aktivitas Tercatat</p>
            </div>
            <button 
              onClick={handleAddClick}
              className={`px-4 py-2 rounded-full font-bold text-[10px] uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 ${
                isProjectAdmin || isParticipant 
                  ? 'bg-emerald-50 hover:bg-emerald-600 text-emerald-600 hover:text-white shadow-sm' 
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              <Plus size={14} strokeWidth={3} /> Tambah
            </button>
          </div>

          {isAdding && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`p-6 rounded-[24px] border-2 shadow-sm space-y-5 ${editingActivityId ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-100'}`}
            >
              <h4 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">
                {editingActivityId ? 'Ubah Rincian' : 'Buat Kegiatan Baru'}
              </h4>
              <input 
                type="text"
                placeholder="Nama Kegiatan (misal: Makan Siang, Parkir)"
                value={newActivityTitle}
                onChange={(e) => setNewActivityTitle(e.target.value)}
                autoFocus
                className="w-full bg-slate-50 px-5 py-4 rounded-2xl border border-slate-200 text-sm font-bold focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden transition-all"
              />
              <div className="flex gap-3">
                <button 
                  onClick={handleAddActivity}
                  className="flex-1 bg-emerald-600 text-white py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest shadow-lg shadow-emerald-200 active:scale-[0.98] transition-transform"
                >
                  {editingActivityId ? 'Simpan Perubahan' : 'Mulai Catat'}
                </button>
                <button 
                  onClick={handleCancel}
                  className="px-6 bg-slate-100 text-slate-500 py-3.5 rounded-2xl text-xs font-bold uppercase tracking-widest active:scale-[0.98] transition-transform"
                >
                  Batal
                </button>
              </div>
            </motion.div>
          )}

          <div className="space-y-4">
            {project.activities.length === 0 ? (
              <div className="py-20 text-center bg-white rounded-[32px] border-2 border-dashed border-slate-100">
                <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Plus className="text-slate-300" size={24} />
                </div>
                <p className="text-slate-400 font-bold text-[11px] uppercase tracking-[0.2em]">Belum ada catatan aktivitas</p>
              </div>
            ) : (
              project.activities.map((activity) => (
                <div 
                  key={activity.id}
                  onClick={() => onSelectActivity(activity.id)}
                  className="flex items-center justify-between p-6 bg-white rounded-[24px] border border-slate-100 shadow-xs group cursor-pointer hover:border-emerald-200 hover:shadow-md transition-all active:scale-[0.99] relative overflow-visible"
                >
                    <div className="flex-1 pr-4">
                      <div className="text-[13px] font-black text-slate-900 mb-1 leading-tight group-hover:text-emerald-700 transition-colors">{activity.title}</div>
                      <div className="flex items-center gap-3">
                        <div className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.1em]">
                          {activity.date} • {activity.items.length} Item
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-[15px] font-black text-emerald-600 tabular-nums">{formatCurrency(activity.totalAmount)}</div>
                      
                      <div className="flex items-center gap-1">
                        {(isProjectAdmin || activity.creatorId === user?.uid) && (
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenActivityMenuId(openActivityMenuId === activity.id ? null : activity.id);
                              }}
                              className={`p-2 rounded-xl transition-all ${openActivityMenuId === activity.id ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-50 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'}`}
                            >
                              <MoreVertical size={14} strokeWidth={3} />
                            </button>

                            <AnimatePresence>
                              {openActivityMenuId === activity.id && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                  className="absolute right-0 top-full mt-2 w-32 bg-white rounded-xl shadow-xl border border-slate-100 py-1 z-30"
                                >
                                  <button 
                                    onClick={(e) => {
                                      handleEditActivity(activity, e);
                                      setOpenActivityMenuId(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-[10px] font-black text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 transition-colors"
                                  >
                                    <Edit2 size={12} strokeWidth={3} /> EDIT
                                  </button>
                                  <button 
                                    onClick={(e) => {
                                      handleRemoveActivity(activity.id, e);
                                      setOpenActivityMenuId(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-[10px] font-black text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                                  >
                                    <Trash2 size={12} strokeWidth={3} /> HAPUS
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
            )}
          </div>
        </section>
      </div>

      {/* Delete Confirmation Modal */}
      {activityToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 sm:p-0">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setActivityToDelete(null)}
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
            
            <h3 className="text-xl font-black text-slate-900 mb-2 leading-tight">Hapus Kegiatan?</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              Seluruh rincian item dalam kegiatan <span className="font-bold text-slate-900">"{project.activities.find(a => a.id === activityToDelete)?.title}"</span> akan hilang permanen.
            </p>
            
            <div className="flex flex-col gap-3">
              <button 
                onClick={confirmRemoveActivity}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-red-200 transition-all active:scale-95"
              >
                Ya, Hapus
              </button>
              <button 
                onClick={() => setActivityToDelete(null)}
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
