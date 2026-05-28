/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, UserPlus, Trash2 } from 'lucide-react';
import { Project, Participant } from '../types';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (project: Project) => void;
  currentUser: Participant;
  editingProject?: Project | null;
}

export default function CreateProjectModal({ isOpen, onClose, onAdd, currentUser, editingProject }: CreateProjectModalProps) {
  const [title, setTitle] = useState(editingProject?.title || '');
  const [participants, setParticipants] = useState<Participant[]>(editingProject?.participants || [currentUser]);
  const [newName, setNewName] = useState('');

  // Reset state when editingProject changes
  useEffect(() => {
    if (editingProject) {
      setTitle(editingProject.title);
      setParticipants(editingProject.participants);
    } else {
      setTitle('');
      setParticipants([currentUser]);
    }
  }, [editingProject]);

  const handleAddParticipant = () => {
    if (!newName.trim()) return;
    const newP: Participant = {
      id: Math.random().toString(36).substr(2, 9),
      name: newName.trim(),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${newName}`
    };
    setParticipants([...participants, newP]);
    setNewName('');
  };

  const handleRemoveParticipant = (id: string) => {
    if (id === currentUser.id) return;
    setParticipants(participants.filter(p => p.id !== id));
  };

  const handleSubmit = () => {
    if (!title.trim() || participants.length < 2) return;
    
    if (editingProject) {
      const updatedProject: Project = {
        ...editingProject,
        title: title.trim(),
        participants,
        participantIds: participants.map(p => p.id)
      };
      onAdd(updatedProject); // This will call updateProject if reused correctly
    } else {
      const newProject: Project = {
        id: Math.random().toString(36).substr(2, 9).toUpperCase(),
        title: title.trim(),
        date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        status: 'running',
        creatorId: currentUser.id,
        participants,
        participantIds: participants.map(p => p.id),
        activities: []
      };
      onAdd(newProject);
    }
    
    setTitle('');
    setParticipants([currentUser]);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100]"
          />
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.98 }}
            className="fixed inset-x-4 bottom-8 top-20 bg-white rounded-[2.5rem] p-6 z-[101] shadow-2xl flex flex-col max-w-lg mx-auto border-[6px] border-slate-800"
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-xl font-black tracking-tight text-slate-900 mb-0.5">
                  {editingProject ? 'Edit Project' : 'Project Baru'}
                </h2>
                <p className="text-slate-400 text-[10px] uppercase font-bold tracking-widest">Grup & Anggota</p>
              </div>
              <button 
                onClick={onClose}
                className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-slate-400"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-6 pr-2">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">Nama Project</label>
                <input 
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Misal: Liburan Balikpapan"
                  className="w-full bg-slate-50 px-4 py-3 rounded-xl border border-slate-100 focus:ring-1 focus:ring-emerald-500 transition-all font-bold text-sm placeholder:text-slate-300"
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">Anggota Grup</label>
                
                <div className="flex gap-2">
                  <input 
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddParticipant()}
                    placeholder="Nama teman..."
                    className="flex-1 bg-slate-50 px-4 py-3 rounded-xl border border-slate-100 focus:ring-1 focus:ring-emerald-500 transition-all font-bold text-sm placeholder:text-slate-300"
                  />
                  <button 
                    onClick={handleAddParticipant}
                    className="w-12 h-12 bg-emerald-600 text-white rounded-xl flex items-center justify-center hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-50"
                  >
                    <UserPlus size={18} />
                  </button>
                </div>

                <div className="space-y-1.5 mt-2">
                  {participants.map((p) => (
                    <motion.div 
                      key={p.id}
                      layout
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-3 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100"
                    >
                      <div className="w-6 h-6 rounded-full overflow-hidden bg-slate-200">
                        <img src={p.avatar} alt={p.name} className="w-full h-full" />
                      </div>
                      <span className="flex-1 font-bold text-[11px]">
                        {p.name} {p.id === currentUser.id && '(Saya)'}
                      </span>
                      {p.id !== currentUser.id && (
                        <button 
                          onClick={() => handleRemoveParticipant(p.id)}
                          className="text-slate-300 hover:text-red-500 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>

            <button 
              onClick={handleSubmit}
              disabled={!title.trim() || participants.length < 2}
              className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest mt-6 disabled:opacity-30 transition-all shadow-xl shadow-emerald-100"
            >
              Buat Project
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
