/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, ChevronLeft, Wallet, Users, Clock, CheckCircle2, MoreVertical, CreditCard } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import { useAppData } from './hooks/useAppData';
import { Project, Activity, Participant, BillItem } from './types';
import { useAuth } from './lib/AuthContext';

// Components
import Dashboard from './components/Dashboard';
import ActivityRoom from './components/ActivityRoom';
import ProjectRoom from './components/ProjectRoom';
import CreateProjectModal from './components/CreateProjectModal';
import JoinProjectModal from './components/JoinProjectModal';
import LoginPage from './components/LoginPage';
import ProfilePage from './components/ProfilePage';
import NotificationsPage from './components/NotificationsPage';

export default function App() {
  const [view, setView] = useState<'dashboard' | 'project-details' | 'activity-room' | 'profile' | 'notifications'>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [pendingJoinId, setPendingJoinId] = useState<string | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  
  const { 
    user, 
    userProfile,
    loading: authLoading 
  } = useAuth();
  
  const { 
    projects, 
    loading: dataLoading,
    addProject, 
    updateProject, 
    updateActivity,
    addActivity,
    deleteActivity,
    joinProject,
    leaveProject,
    deleteProject, 
    getTotalPiutang,
    getTotalHutang,
    getUnsettledDebts,
    getUnsettledReceivables
  } = useAppData();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinId = params.get('join');
    
    if (joinId && user && !dataLoading) {
      const isAlreadyIn = projects.some(p => p.id === joinId);
      
      if (!isAlreadyIn) {
        setPendingJoinId(joinId);
        setIsJoinModalOpen(true);
      } else {
        // Already in, just navigate
        setSelectedProjectId(joinId);
        setView('project-details');
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [user, projects, dataLoading]);

  const handleJoinProject = async (participant?: Participant, newName?: string) => {
    if (!pendingJoinId) return;
    await joinProject(pendingJoinId, participant, newName);
    setSelectedProjectId(pendingJoinId);
    setView('project-details');
    setPendingJoinId(null);
    window.history.replaceState({}, '', window.location.pathname);
  };

  const currentUser = useMemo(() => {
    if (userProfile) {
      return {
        id: userProfile.id,
        userId: userProfile.id,
        name: userProfile.name,
        avatar: userProfile.avatar,
        paymentMethod: userProfile.paymentMethod
      } as Participant;
    }
    if (user) {
      return {
        id: user.uid,
        userId: user.uid,
        name: user.displayName || 'Anonymous',
        avatar: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`
      } as Participant;
    }
    return {
      id: 'guest',
      name: 'Guest',
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=Guest`
    } as Participant;
  }, [user, userProfile]);

  if (authLoading || (user && dataLoading)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Toaster position="top-center" />
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin" />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Memuat Aplikasi...</p>
        </div>
      </div>
    );
  }
  
  if (!user) {
    return (
      <>
        <Toaster position="top-center" />
        <LoginPage />
      </>
    );
  }

  const handleSelectProject = (id: string) => {
    setSelectedProjectId(id);
    setSelectedActivityId(null);
    setView('project-details');
  };

  const handleNavigateToActivity = (projectId: string, activityId: string) => {
    setSelectedProjectId(projectId);
    setSelectedActivityId(activityId);
    setView('activity-room');
  };

  const handleEditProject = (project: Project) => {
    setEditingProject(project);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingProject(null);
  };

  const handleAddOrUpdateProject = (project: Project) => {
    if (editingProject) {
      updateProject(project);
    } else {
      addProject(project);
    }
  };

  const handleSelectActivity = (id: string) => {
    setSelectedActivityId(id);
    setView('activity-room');
  };

  const handleBackToDashboard = () => {
    setView('dashboard');
    setSelectedProjectId(null);
  };

  const handleBackToProject = () => {
    setView('project-details');
    setSelectedActivityId(null);
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const selectedActivity = selectedProject?.activities.find(a => a.id === selectedActivityId);

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900 selection:bg-emerald-100 pb-20">
      <Toaster position="top-center" />
      <AnimatePresence mode="wait">
        {view === 'dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <Dashboard 
              projects={projects} 
              onSelectProject={handleSelectProject} 
              onSelectProjectAndActivity={handleNavigateToActivity}
              onDeleteProject={deleteProject}
              onEditProject={handleEditProject}
              onJoinProject={async (id) => {
                setPendingJoinId(id);
                setIsJoinModalOpen(true);
              }}
              onNavigateProfile={() => setView('profile')}
              onNavigateNotifications={() => setView('notifications')}
              totalPiutang={getTotalPiutang()}
              totalHutang={getTotalHutang()}
              unsettledDebts={getUnsettledDebts()}
              unsettledReceivables={getUnsettledReceivables()}
            />
            
            <motion.button
              id="fab-add-project"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsModalOpen(true)}
              className="fixed bottom-8 right-8 w-14 h-14 bg-emerald-600 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-200 z-50 text-2xl font-light"
            >
              <Plus size={28} />
            </motion.button>
          </motion.div>
        )}

        {view === 'profile' && (
          <motion.div
            key="profile"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
          >
            <ProfilePage onBack={handleBackToDashboard} />
          </motion.div>
        )}

        {view === 'notifications' && (
          <motion.div
            key="notifications"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
          >
            <NotificationsPage onBack={handleBackToDashboard} />
          </motion.div>
        )}

        {view === 'project-details' && selectedProject && (
          <motion.div
            key="project-details"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
          >
            <ProjectRoom 
              project={selectedProject} 
              onBack={handleBackToDashboard}
              onSelectActivity={handleSelectActivity}
              onUpdateProject={updateProject}
              onAddActivity={(activity) => addActivity(selectedProject.id, activity)}
              onUpdateActivity={(activity) => updateActivity(selectedProject.id, activity)}
              onDeleteActivity={(activityId) => deleteActivity(selectedProject.id, activityId)}
              onLeaveProject={() => {
                leaveProject(selectedProject.id);
                handleBackToDashboard();
              }}
            />
          </motion.div>
        )}

        {view === 'activity-room' && selectedActivity && selectedProject && (
          <motion.div
            key="activity-room"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
          >
            <ActivityRoom 
              activity={selectedActivity} 
              project={selectedProject}
              onBack={handleBackToProject}
              onUpdateActivity={(updatedActivity) => updateActivity(selectedProject.id, updatedActivity)}
              onUpdateProject={updateProject}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <CreateProjectModal 
        isOpen={isModalOpen} 
        onClose={handleModalClose} 
        onAdd={handleAddOrUpdateProject}
        currentUser={currentUser}
        editingProject={editingProject}
      />

      <JoinProjectModal
        isOpen={isJoinModalOpen}
        onClose={() => {
          setIsJoinModalOpen(false);
          setPendingJoinId(null);
          window.history.replaceState({}, '', window.location.pathname);
        }}
        projectId={pendingJoinId || ''}
        onJoin={handleJoinProject}
        currentUser={currentUser}
      />
    </div>
  );
}


