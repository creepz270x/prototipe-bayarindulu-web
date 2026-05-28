import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../lib/AuthContext';
import { Mail, Lock, User, Eye, EyeOff } from 'lucide-react';
import { toast } from 'react-hot-toast';
import logo from '../assets/logo.jpg';
import googleLogo from '../assets/google_logo.png';

type AuthMode = 'login' | 'register' | 'forgot-password';

export default function LoginPage() {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, resetPassword } = useAuth();
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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
        if (!password) return toast.error('Masukkan kata sandi');
        await loginWithEmail(email, password);
      } else if (mode === 'register') {
        if (!name) return toast.error('Masukkan nama');
        if (!password) return toast.error('Masukkan kata sandi');
        if (password.length < 6) return toast.error('Minimal 6 karakter');
        await registerWithEmail(email, password);
      } else {
        await resetPassword(email);
        toast.success('Email reset kata sandi telah dikirim.');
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
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6 py-12">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-[400px]"
      >
        <div className="flex flex-col items-center mb-10">
          <img 
            src={logo} 
            alt="BayarinDulu Logo" 
            className="w-[140px] h-[140px] rounded-3xl object-contain mb-4"
          />
          <p className="text-[16px] text-slate-400 font-medium leading-relaxed text-center px-4">
            Pencatat tagihan grup paling simpel. Split bill tanpa drama, nagih tanpa canggung.
          </p>
        </div>

        <div className="bg-white p-6 rounded-[28px] border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
          <form onSubmit={handleEmailAuth} className="flex flex-col">
            <h2 className="text-[11px] font-black tracking-[3px] text-slate-400 text-center mb-6 uppercase">
              {mode === 'forgot-password' ? 'RESET KATA SANDI' : mode === 'login' ? 'MASUK' : 'DAFTAR'}
            </h2>

            {mode === 'forgot-password' ? (
              <div className="space-y-4">
                <p className="text-[13px] text-slate-400 text-center px-2">
                  Masukkan email Anda untuk menerima link reset kata sandi.
                </p>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-[20px] py-4 pl-12 pr-4 text-[14px] focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors placeholder:text-slate-300 font-medium"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-emerald-600 text-white rounded-[20px] py-[16px] text-[13px] font-black tracking-[1.5px] uppercase mt-2 shadow-sm disabled:opacity-70 flex justify-center items-center h-[52px]"
                >
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'KIRIM LINK RESET'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-emerald-600 text-[13px] font-bold py-2"
                >
                  Kembali ke login
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {mode === 'register' && (
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-slate-400" />
                    </div>
                    <input
                      type="text"
                      placeholder="Nama lengkap"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-100 rounded-[20px] py-[16px] pl-[48px] pr-4 text-[14px] focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors placeholder:text-slate-300 font-medium"
                      required
                    />
                  </div>
                )}

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-[20px] py-[16px] pl-[48px] pr-4 text-[14px] focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors placeholder:text-slate-300 font-medium"
                    required
                  />
                </div>

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-[20px] py-[16px] pl-[48px] pr-12 text-[14px] focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors placeholder:text-slate-300 font-medium"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5 text-slate-400" />
                    ) : (
                      <Eye className="h-5 w-5 text-slate-400" />
                    )}
                  </button>
                </div>

                {mode === 'login' && (
                  <div className="flex justify-end pt-1 pb-2">
                    <button
                      type="button"
                      onClick={() => setMode('forgot-password')}
                      className="text-[12px] text-emerald-600 font-bold"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full bg-emerald-600 text-white rounded-[20px] text-[13px] font-black tracking-[1.5px] uppercase shadow-sm disabled:opacity-70 flex justify-center items-center h-[52px] ${mode === 'register' ? 'mt-2' : ''}`}
                >
                  {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : (mode === 'login' ? 'MASUK' : 'DAFTAR')}
                </button>

                <div className="flex items-center justify-center gap-4 py-4">
                  <div className="h-px bg-slate-100 flex-1"></div>
                  <span className="text-[10px] font-black tracking-[2px] text-slate-300 uppercase">ATAU</span>
                  <div className="h-px bg-slate-100 flex-1"></div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full bg-white text-slate-900 border border-slate-100 rounded-[16px] text-[13px] font-bold tracking-[0.5px] flex items-center justify-center gap-3 h-[52px] active:bg-slate-50 transition-colors"
                >
                  MASUK DENGAN
                  <img src={googleLogo} alt="Google" className="w-6 h-6" />
                </button>

                <div className="flex items-center justify-center gap-1 pt-5">
                  <span className="text-[13px] text-slate-400">
                    {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === 'login' ? 'register' : 'login');
                      setPassword('');
                    }}
                    className="text-[13px] font-bold text-emerald-600"
                  >
                    {mode === 'login' ? 'Daftar' : 'Masuk'}
                  </button>
                </div>

                <div className="text-center pt-6 px-2">
                  <p className="text-[11px] text-slate-400 leading-[1.5]">
                    Silakan baca <span className="text-emerald-600 font-semibold cursor-pointer">Kebijakan Privasi</span> Aplikasi BayarinDulu kami. Dengan melanjutkan, Anda menyetujui <span className="text-emerald-600 font-semibold cursor-pointer">Ketentuan Layanan</span> BayarinDulu.
                  </p>
                </div>
              </div>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
}
