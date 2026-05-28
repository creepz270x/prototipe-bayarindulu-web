import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  avatar: string;
  paymentMethod?: string;
  role?: 'admin' | 'user';
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (email: string, pass: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY_USER = 'bayarindulu_user';
const STORAGE_KEY_PROFILE = 'bayarindulu_profile';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load from localStorage on mount
    const storedUser = localStorage.getItem(STORAGE_KEY_USER);
    const storedProfile = localStorage.getItem(STORAGE_KEY_PROFILE);

    if (storedUser && storedProfile) {
      setUser(JSON.parse(storedUser));
      setUserProfile(JSON.parse(storedProfile));
    }
    setLoading(false);
  }, []);

  const saveUserAndProfile = (u: User, p: UserProfile) => {
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(u));
    localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(p));
    setUser(u);
    setUserProfile(p);
  };

  const loginWithGoogle = async () => {
    // Mock login
    const mockUid = 'user_' + Math.random().toString(36).substring(2, 9);
    const mockUser: User = {
      uid: mockUid,
      email: 'guest@example.com',
      displayName: 'Guest User',
      photoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${mockUid}`
    };
    const mockProfile: UserProfile = {
      id: mockUid,
      name: 'Guest User',
      email: 'guest@example.com',
      avatar: mockUser.photoURL!,
      createdAt: new Date().toISOString()
    };
    saveUserAndProfile(mockUser, mockProfile);
  };

  const loginWithEmail = async (email: string, pass: string) => {
    // Mock login
    const mockUid = 'user_' + Math.random().toString(36).substring(2, 9);
    const mockUser: User = {
      uid: mockUid,
      email: email,
      displayName: email.split('@')[0],
      photoURL: `https://api.dicebear.com/7.x/avataaars/svg?seed=${mockUid}`
    };
    const mockProfile: UserProfile = {
      id: mockUid,
      name: email.split('@')[0],
      email: email,
      avatar: mockUser.photoURL!,
      createdAt: new Date().toISOString()
    };
    saveUserAndProfile(mockUser, mockProfile);
  };

  const registerWithEmail = async (email: string, pass: string) => {
    await loginWithEmail(email, pass);
  };

  const resetPassword = async (email: string) => {
    console.log('Mock reset password for', email);
  };

  const logout = async () => {
    localStorage.removeItem(STORAGE_KEY_USER);
    localStorage.removeItem(STORAGE_KEY_PROFILE);
    setUser(null);
    setUserProfile(null);
  };

  const updateProfile = async (data: Partial<UserProfile>) => {
    if (!userProfile) return;
    const updated = { ...userProfile, ...data };
    localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(updated));
    setUserProfile(updated);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      userProfile, 
      loading, 
      loginWithGoogle, 
      loginWithEmail,
      registerWithEmail,
      resetPassword,
      logout, 
      updateProfile 
    }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
