import { useState, useEffect, useMemo } from 'react';
import { Project, Activity, Participant } from '../types';
import { useAuth } from '../lib/AuthContext';

const STORAGE_KEY_PROJECTS = 'bayarindulu_projects';

export function useAppData() {
  const { user, userProfile } = useAuth();
  const [projectsMetadata, setProjectsMetadata] = useState<Project[]>([]);
  const [activitiesMap, setActivitiesMap] = useState<Record<string, Activity[]>>({});
  const [loading, setLoading] = useState(true);

  // Grouped projects with activities
  const projects = useMemo(() => {
    return projectsMetadata.map(p => ({
      ...p,
      activities: activitiesMap[p.id] || []
    })) as Project[];
  }, [projectsMetadata, activitiesMap]);

  const currentUser = user ? {
    id: user.uid,
    name: userProfile?.name || user.displayName || 'Anonymous',
    avatar: userProfile?.avatar || user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
    paymentMethod: userProfile?.paymentMethod || null
  } as Participant : {
    id: 'guest',
    name: 'Guest',
    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=Guest`
  } as Participant;

  useEffect(() => {
    const loadFromStorage = () => {
      if (!user) {
        setProjectsMetadata([]);
        setActivitiesMap({});
        setLoading(false);
        return;
      }

      try {
        const stored = localStorage.getItem(STORAGE_KEY_PROJECTS);
        if (stored) {
          const allProjects: Project[] = JSON.parse(stored);
          
          // Filter projects where user is participant or creator
          const userProjects = allProjects.filter(p => 
            p.creatorId === user.uid || 
            (p.participantIds && p.participantIds.includes(user.uid)) ||
            p.participants.some(part => part.userId === user.uid)
          );

          // Update current user's profile in projects if needed
          let projectsChanged = false;
          const updatedProjects = userProjects.map(p => {
            let needsSync = false;
            const updatedParticipants = p.participants.map(part => {
              if (part.userId === user.uid && userProfile) {
                if (
                  part.name !== userProfile.name ||
                  part.avatar !== userProfile.avatar ||
                  part.paymentMethod !== userProfile.paymentMethod
                ) {
                  needsSync = true;
                  return {
                    ...part,
                    name: userProfile.name,
                    userName: userProfile.name,
                    avatar: userProfile.avatar,
                    paymentMethod: userProfile.paymentMethod || null
                  };
                }
              }
              return part;
            });
            
            if (needsSync) {
              projectsChanged = true;
              return { ...p, participants: updatedParticipants };
            }
            return p;
          });

          if (projectsChanged) {
            // Save back to local storage (update allProjects)
            const newAllProjects = allProjects.map(ap => {
              const up = updatedProjects.find(u => u.id === ap.id);
              return up ? up : ap;
            });
            localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(newAllProjects));
          }

          setProjectsMetadata(updatedProjects.map(({ activities, ...rest }) => rest as Project));
          
          const actsMap: Record<string, Activity[]> = {};
          updatedProjects.forEach(p => {
            actsMap[p.id] = p.activities || [];
          });
          setActivitiesMap(actsMap);
        }
      } catch (e) {
        console.error('Failed to load projects from storage', e);
      }
      
      setLoading(false);
    };

    loadFromStorage();
    
    // Simulate real-time updates by listening to storage event (cross-tab)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_PROJECTS) {
        loadFromStorage();
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [user, userProfile?.name, userProfile?.avatar, userProfile?.paymentMethod]);

  const _saveAllProjects = (projectsToSave: Project[]) => {
    localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projectsToSave));
    // Trigger local update manually since storage event only fires on OTHER tabs
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY_PROJECTS }));
  };

  const _getAllProjects = (): Project[] => {
    const stored = localStorage.getItem(STORAGE_KEY_PROJECTS);
    return stored ? JSON.parse(stored) : [];
  };

  const addProject = async (project: Project): Promise<void> => {
    if (!user) return;
    const participantIds = Array.from(new Set([
      ...project.participants.map(p => p.id),
      ...(project.participants.map(p => p.userId).filter(Boolean) as string[]),
      user.uid
    ]));

    const projectData = {
      ...project,
      creatorId: user.uid,
      participantIds,
      activities: []
    };
    
    projectData.participants = (projectData.participants || []).map(p => {
      if (p.id === user.uid) {
        return { 
          ...p, 
          paymentMethod: p.paymentMethod ?? userProfile?.paymentMethod ?? null,
          userId: user.uid 
        };
      }
      return p;
    });

    const allProjects = _getAllProjects();
    allProjects.push(projectData as unknown as Project);
    _saveAllProjects(allProjects);
  };

  const updateProject = async (updated: Project): Promise<void> => {
    if (!user) return;
    const allProjects = _getAllProjects();
    const index = allProjects.findIndex(p => p.id === updated.id);
    
    if (index >= 0) {
      const participantIds = Array.from(new Set([
        ...(updated.participants || []).map(p => p.id),
        ...((updated.participants || []).map(p => p.userId).filter(Boolean) as string[]),
        user.uid
      ]));

      const projectData = {
        ...updated,
        participantIds
      };
      
      projectData.participants = (projectData.participants || []).map(p => {
        if (p.id === user.uid && !p.userId) {
          return { ...p, userId: user.uid };
        }
        return p;
      });

      // Preserve activities if not provided in updated object
      if (!projectData.activities && allProjects[index].activities) {
        projectData.activities = allProjects[index].activities;
      }

      allProjects[index] = projectData;
      _saveAllProjects(allProjects);
    }
  };

  const deleteProject = async (id: string) => {
    if (!user) return;
    const allProjects = _getAllProjects().filter(p => p.id !== id);
    _saveAllProjects(allProjects);
  };

  const updateActivity = async (projectId: string, activity: Activity): Promise<void> => {
    if (!user) return;
    const allProjects = _getAllProjects();
    const pIndex = allProjects.findIndex(p => p.id === projectId);
    if (pIndex >= 0) {
      const p = allProjects[pIndex];
      const activities = p.activities || [];
      const aIndex = activities.findIndex(a => a.id === activity.id);
      
      const updatedActivity = {
        ...activity,
        settledParticipantIds: activity.settledParticipantIds || [],
        participantIds: p.participantIds || [user.uid]
      };

      if (aIndex >= 0) {
        activities[aIndex] = updatedActivity;
      } else {
        activities.push(updatedActivity);
      }
      
      p.activities = activities;
      allProjects[pIndex] = p;
      _saveAllProjects(allProjects);
    }
  };

  const addActivity = async (projectId: string, activity: Activity): Promise<void> => {
    if (!user) return;
    const allProjects = _getAllProjects();
    const pIndex = allProjects.findIndex(p => p.id === projectId);
    
    if (pIndex >= 0) {
      const p = allProjects[pIndex];
      const activities = p.activities || [];
      
      activities.push({
        ...activity,
        creatorId: user.uid,
        settledParticipantIds: activity.settledParticipantIds || [],
        participantIds: p.participantIds || [user.uid]
      });
      
      p.activities = activities;
      allProjects[pIndex] = p;
      _saveAllProjects(allProjects);
    }
  };

  const deleteActivity = async (projectId: string, activityId: string) => {
    if (!user) return;
    const allProjects = _getAllProjects();
    const pIndex = allProjects.findIndex(p => p.id === projectId);
    
    if (pIndex >= 0) {
      const p = allProjects[pIndex];
      if (p.activities) {
        p.activities = p.activities.filter(a => a.id !== activityId);
        allProjects[pIndex] = p;
        _saveAllProjects(allProjects);
      }
    }
  };

  const joinProject = async (projectId: string, participantToClaim?: Participant, newName?: string) => {
    if (!user) throw new Error('Silakan login terlebih dahulu');
    const allProjects = _getAllProjects();
    const pIndex = allProjects.findIndex(p => p.id === projectId);
    
    if (pIndex < 0) {
      throw new Error('Project tidak ditemukan. Cek kembali kode project Anda.');
    }

    const projectData = allProjects[pIndex];
    const participantIds = projectData.participantIds || [];
    const participants = projectData.participants || [];
    
    if (participants.some(p => p.userId === user.uid)) {
      throw new Error('Anda sudah bergabung dalam project ini.');
    }

    let updatedParticipants = [...participants];
    let updatedParticipantIds = [...participantIds];

    if (participantToClaim) {
      updatedParticipants = participants.map(p => {
        if (p.id === participantToClaim.id) {
          return {
            ...p,
            userId: user.uid,
            userName: userProfile?.name || user.displayName || 'Anggota',
            userEmail: user.email || null,
            avatar: userProfile?.avatar || user.photoURL || p.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
            paymentMethod: p.paymentMethod ?? userProfile?.paymentMethod ?? null
          };
        }
        return p;
      });
      if (!updatedParticipantIds.includes(user.uid)) {
        updatedParticipantIds.push(user.uid);
      }
    } else {
      const newParticipant: Participant = {
        id: user.uid,
        userId: user.uid,
        name: newName || userProfile?.name || user.displayName || 'Anonymous',
        avatar: userProfile?.avatar || user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
        paymentMethod: userProfile?.paymentMethod || null
      };
      updatedParticipants.push(newParticipant);
      updatedParticipantIds.push(newParticipant.id);
    }

    projectData.participants = updatedParticipants;
    projectData.participantIds = updatedParticipantIds;
    allProjects[pIndex] = projectData;
    _saveAllProjects(allProjects);
  };

  const leaveProject = async (projectId: string) => {
    if (!user) return;
    const allProjects = _getAllProjects();
    const pIndex = allProjects.findIndex(p => p.id === projectId);
    
    if (pIndex >= 0) {
      const p = allProjects[pIndex];
      // Mark user as inactive in participants list
      p.participants = p.participants.map(part => {
        if (part.userId === user.uid || part.id === user.uid) {
          return { ...part, isActive: false, kickedAt: new Date().toISOString() };
        }
        return part;
      });
      // Remove from participantIds so they don't show up in normal lists
      p.participantIds = (p.participantIds || []).filter(id => id !== user.uid);
      allProjects[pIndex] = p;
      _saveAllProjects(allProjects);
    }
  };

  const getTotalBalances = () => {
    let piutang = 0;
    let hutang = 0;

    projects.forEach(project => {
      const userParticipant = project.participants.find(p => p.userId === currentUser.id || p.id === currentUser.id);
      if (!userParticipant) return;

      project.activities.forEach(act => {
        if (act.status === 'completed') return;

        const shares: Record<string, number> = {};
        const paid: Record<string, number> = {};
        const participants = project.participants || [];
        
        participants.forEach(p => {
          shares[p.id] = 0;
          paid[p.id] = 0;
        });

        const items = act.items || [];
        items.forEach(item => {
          paid[item.paidBy] = (paid[item.paidBy] || 0) + item.price;
          const splitAmount = item.price / (item.participants.length || 1);
          item.participants.forEach(pId => {
            shares[pId] = (shares[pId] || 0) + splitAmount;
          });
        });

        const settled = act.settledParticipantIds || [];
        const balances: Record<string, number> = {};
        
        participants.forEach(p => {
          balances[p.id] = (paid[p.id] || 0) - (shares[p.id] || 0);
        });

        let totalSettledDebt = 0;
        settled.forEach(pId => {
          if (balances[pId] < 0) {
            totalSettledDebt += Math.abs(balances[pId]);
            balances[pId] = 0;
          }
        });

        let totalPositiveBalance = 0;
        participants.forEach(p => {
          if (balances[p.id] > 0) totalPositiveBalance += balances[p.id];
        });

        if (totalPositiveBalance > 0) {
          participants.forEach(p => {
            if (balances[p.id] > 0) {
              const ratio = balances[p.id] / totalPositiveBalance;
              balances[p.id] = Math.max(0, balances[p.id] - totalSettledDebt * ratio);
            }
          });
        }

        const userBal = balances[userParticipant.id] || 0;
        if (userBal > 0) {
          piutang += userBal;
        } else if (userBal < 0) {
          if (!settled.includes(userParticipant.id)) {
            hutang += Math.abs(userBal);
          }
        }
      });
    });

    return { piutang, hutang };
  };

  const getUnsettledDebts = () => {
    const unsettled: { projectTitle: string; activityTitle: string; amount: number; projectId: string; activityId: string; otherParticipant?: { id: string; name: string; avatar?: string } }[] = [];

    projects.forEach(project => {
      const userParticipant = project.participants.find(p => p.userId === currentUser.id || p.id === currentUser.id);
      if (!userParticipant) return;

      project.activities.forEach(act => {
        if (act.status === 'completed') return;

        const shares: Record<string, number> = {};
        const paid: Record<string, number> = {};
        const participants = project.participants || [];
        
        participants.forEach(p => {
          shares[p.id] = 0;
          paid[p.id] = 0;
        });

        const items = act.items || [];
        items.forEach(item => {
          paid[item.paidBy] = (paid[item.paidBy] || 0) + item.price;
          const splitAmount = item.price / (item.participants.length || 1);
          item.participants.forEach(pId => {
            shares[pId] = (shares[pId] || 0) + splitAmount;
          });
        });

        const settled = act.settledParticipantIds || [];
        const balances: Record<string, number> = {};
        
        participants.forEach(p => {
          balances[p.id] = (paid[p.id] || 0) - (shares[p.id] || 0);
        });

        let totalSettledDebt = 0;
        settled.forEach(pId => {
          if (balances[pId] < 0) {
            totalSettledDebt += Math.abs(balances[pId]);
            balances[pId] = 0;
          }
        });

        let totalPositiveBalance = 0;
        participants.forEach(p => {
          if (balances[p.id] > 0) totalPositiveBalance += balances[p.id];
        });

        if (totalPositiveBalance > 0) {
          participants.forEach(p => {
            if (balances[p.id] > 0) {
              const ratio = balances[p.id] / totalPositiveBalance;
              balances[p.id] = Math.max(0, balances[p.id] - totalSettledDebt * ratio);
            }
          });
        }

        const userBal = balances[userParticipant.id] || 0;
        if (userBal < 0 && !settled.includes(userParticipant.id)) {
          // Find the creditor(s) to whom this user owes money
          for (const [pId, bal] of Object.entries(balances)) {
            if (pId !== userParticipant.id && bal > 0) {
              const creditor = project.participants.find(p => p.id === pId);
              if (creditor) {
                unsettled.push({
                  projectTitle: project.title,
                  activityTitle: act.title,
                  amount: Math.abs(userBal), // The amount the user owes in this specific relationship (simplified for now, using user's total debt in activity)
                  projectId: project.id,
                  activityId: act.id,
                  otherParticipant: {
                    id: creditor.id,
                    name: creditor.name,
                    avatar: creditor.avatar
                  }
                });
                break; // Just map to the first creditor to avoid duplicating the exact same debt amount. In a fully perfect system this would be proportioned.
              }
            }
          }
        }
      });
    });

    return unsettled;
  };

  const getUnsettledReceivables = () => {
    const unsettled: { projectTitle: string; activityTitle: string; amount: number; projectId: string; activityId: string; otherParticipant?: { id: string; name: string; avatar?: string } }[] = [];

    projects.forEach(project => {
      const userParticipant = project.participants.find(p => p.userId === currentUser.id || p.id === currentUser.id);
      if (!userParticipant) return;

      project.activities.forEach(act => {
        if (act.status === 'completed') return;

        const shares: Record<string, number> = {};
        const paid: Record<string, number> = {};
        const participants = project.participants || [];
        
        participants.forEach(p => {
          shares[p.id] = 0;
          paid[p.id] = 0;
        });

        const items = act.items || [];
        items.forEach(item => {
          paid[item.paidBy] = (paid[item.paidBy] || 0) + item.price;
          const splitAmount = item.price / (item.participants.length || 1);
          item.participants.forEach(pId => {
            shares[pId] = (shares[pId] || 0) + splitAmount;
          });
        });

        const settled = act.settledParticipantIds || [];
        const balances: Record<string, number> = {};
        
        participants.forEach(p => {
          balances[p.id] = (paid[p.id] || 0) - (shares[p.id] || 0);
        });

        let totalSettledDebt = 0;
        settled.forEach(pId => {
          if (balances[pId] < 0) {
            totalSettledDebt += Math.abs(balances[pId]);
            balances[pId] = 0;
          }
        });

        let totalPositiveBalance = 0;
        participants.forEach(p => {
          if (balances[p.id] > 0) totalPositiveBalance += balances[p.id];
        });

        if (totalPositiveBalance > 0) {
          participants.forEach(p => {
            if (balances[p.id] > 0) {
              const ratio = balances[p.id] / totalPositiveBalance;
              balances[p.id] = Math.max(0, balances[p.id] - totalSettledDebt * ratio);
            }
          });
        }

        const userBal = balances[userParticipant.id] || 0;
        if (userBal > 0) {
          // Find the debtor(s) who owe this user money
          for (const [pId, bal] of Object.entries(balances)) {
            if (pId !== userParticipant.id && bal < 0 && !settled.includes(pId)) {
              const debtor = project.participants.find(p => p.id === pId);
              if (debtor) {
                unsettled.push({
                  projectTitle: project.title,
                  activityTitle: act.title,
                  amount: Math.abs(bal), // the amount the debtor owes to this user (simplified)
                  projectId: project.id,
                  activityId: act.id,
                  otherParticipant: {
                    id: debtor.id,
                    name: debtor.name,
                    avatar: debtor.avatar
                  }
                });
              }
            }
          }
        }
      });
    });

    return unsettled;
  };

  return {
    projects,
    currentUser,
    loading,
    addProject,
    updateProject,
    updateActivity,
    addActivity,
    deleteActivity,
    joinProject,
    leaveProject,
    deleteProject,
    getTotalPiutang: () => getTotalBalances().piutang,
    getTotalHutang: () => getTotalBalances().hutang,
    getUnsettledDebts,
    getUnsettledReceivables
  };
}
