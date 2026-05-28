import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../lib/AuthContext';
import { Mail, ArrowRight, Users, Layout, Lock, UserPlus, LogIn, KeyRound } from 'lucide-react';
import { toast } from 'react-hot-toast';

type AuthMode = 'login' | 'register' | 'forgot-password';

export default function LoginPage() {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, resetPassword } = useAuth();
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      await loginWithGoogle();
    } catch (error: any) {
      const errorCode = error.code || '';
      const errorMessage = error.message || '';
      
      if (
        errorCode === 'auth/popup-closed-by-user' || 
        errorCode === 'auth/cancelled-popup-request'
      ) {
        console.warn('Google login was cancelled by the user.');
        return;
      }

      console.error('Google Auth Error Details:', error);
      if (errorCode === 'auth/invalid-credential' || errorMessage.toLowerCase().includes('invalid-credential')) {
        toast.error('Kredensial tidak valid atau kadaluarsa. Silakan coba lagi.');
      } else {
        toast.error('Gagal masuk dengan Google. Silakan coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return toast.error('Email wajib diisi');
    
    setLoading(true);
    try {
      if (mode === 'login') {
        if (!password) return toast.error('Password wajib diisi');
        await loginWithEmail(email, password);
        toast.success('Berhasil masuk!');
      } else if (mode === 'register') {
        if (!password) return toast.error('Password wajib diisi');
        if (password.length < 6) return toast.error('Password minimal 6 karakter');
        if (password !== confirmPassword) return toast.error('Kata sandi tidak cocok');
        await registerWithEmail(email, password);
        toast.success('Akun berhasil dibuat!');
      } else {
        await resetPassword(email);
        toast.success('Email reset password telah dikirim!');
        setMode('login');
      }
    } catch (error: any) {
      const errorCode = error.code || '';
      const errorMessage = error.message || '';
      
      if (errorCode === 'auth/wrong-password') {
        toast.error('Kata sandi salah. Silakan periksa kembali.');
      } else if (errorCode === 'auth/user-not-found') {
        toast.error('Email tidak terdaftar.');
      } else if (errorCode === 'auth/invalid-credential' || errorMessage.toLowerCase().includes('invalid-credential')) {
        toast.error('Email atau kata sandi salah. Silakan periksa kembali.');
      } else if (errorCode === 'auth/email-already-in-use') {
        toast.error('Email sudah terdaftar. Silakan gunakan email lain atau masuk.');
      } else if (errorCode === 'auth/weak-password') {
        toast.error('Kata sandi terlalu lemah. Minimal 6 karakter.');
      } else if (errorCode === 'auth/invalid-email') {
        toast.error('Format email tidak valid.');
      } else {
        console.error('Auth Error Details:', error);
        toast.error('Terjadi gangguan saat masuk. Silakan coba lagi nanti.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-emerald-50 via-slate-50 to-emerald-50/30">
      <div className="max-w-md w-full space-y-8 text-center pt-8">
        <div className="space-y-4">
          <motion.h1 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-5xl font-black text-slate-900 tracking-tighter"
          >
            Bayarin<span className="text-emerald-600">Dulu</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-slate-500 font-medium text-base px-8 leading-relaxed"
          >
            Pencatat tagihan grup paling simpel. Split bill tanpa drama, nagih tanpa canggung.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-xl shadow-slate-200/50 space-y-6"
        >
          <div className="flex bg-slate-100 p-1 rounded-2xl">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-3 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${mode === m ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                {m === 'login' ? 'Masuk' : 'Daftar'}
              </button>
            ))}
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div className="relative group">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors" size={18} />
              <input
                type="email"
                placeholder="Email Kamu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-12 pr-4 text-sm font-medium focus:ring-2 focus:ring-emerald-500/20 transition-all placeholder:text-slate-400"
                required
              />
            </div>
            
            {mode !== 'forgot-password' && (
              <div className="space-y-4">
                <div className="relative group">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors" size={18} />
                  <input
                    type="password"
                    placeholder="Kata Sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-12 pr-4 text-sm font-medium focus:ring-2 focus:ring-emerald-500/20 transition-all placeholder:text-slate-400"
                    required
                  />
                </div>
                
                {mode === 'register' && (
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors" size={18} />
                    <input
                      type="password"
                      placeholder="Ulangi Kata Sandi"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-12 pr-4 text-sm font-medium focus:ring-2 focus:ring-emerald-500/20 transition-all placeholder:text-slate-400"
                      required
                    />
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full bg-emerald-600 text-white flex items-center justify-center gap-2 py-4 rounded-2xl text-[12px] font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-200 ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-emerald-700 active:scale-[0.98]'}`}
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  {mode === 'login' && <LogIn size={16} />}
                  {mode === 'register' && <UserPlus size={16} />}
                  {mode === 'forgot-password' && <KeyRound size={16} />}
                  {mode === 'login' ? 'Masuk' : mode === 'register' ? 'Daftar Sekarang' : 'Reset Sandi'}
                </>
              )}
            </button>
          </form>

          {mode === 'login' && (
            <button
              onClick={() => setMode('forgot-password')}
              className="text-[10px] text-slate-400 font-bold uppercase tracking-widest hover:text-emerald-600 transition-colors"
            >
              Lupa kata sandi?
            </button>
          )}

          {mode === 'forgot-password' && (
            <button
              onClick={() => setMode('login')}
              className="text-[10px] text-slate-400 font-bold uppercase tracking-widest hover:text-emerald-600 transition-colors"
            >
              Kembali ke Masuk
            </button>
          )}

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>
            <div className="relative flex justify-center"><span className="bg-white px-4 text-[9px] text-slate-300 font-black uppercase tracking-widest leading-loose">Atau</span></div>
          </div>

          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className={`w-full bg-white text-slate-700 border border-slate-200 flex items-center justify-center gap-3 py-4 rounded-2xl text-[12px] font-black uppercase tracking-widest transition-all shadow-md shadow-slate-200/50 ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-slate-50 active:scale-[0.98]'}`}
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-slate-300 border-t-emerald-600 rounded-full animate-spin" />
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Google
              </>
            )}
          </button>
        </motion.div>
        
        <p className="mt-8 text-[9px] text-slate-400 font-bold uppercase tracking-widest leading-loose">
          Dengan masuk, kamu menyetujui semua aturan split bill <br/>
          yang adil dan transparan.
        </p>
      </div>
    </div>
  );
}
