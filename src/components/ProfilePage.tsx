import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useAuth } from '../lib/AuthContext';
import { ChevronLeft, LogOut, ShieldCheck, Mail, MapPin, Calendar, Wallet } from 'lucide-react';

interface ProfilePageProps {
  onBack: () => void;
}

export default function ProfilePage({ onBack }: ProfilePageProps) {
  const { user, userProfile, updateProfile, logout } = useAuth();
  const [isEditingPayment, setIsEditingPayment] = useState(false);
  const [paymentInput, setPaymentInput] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');

  // Sync inputs when userProfile is loaded
  useEffect(() => {
    if (userProfile?.paymentMethod) {
      setPaymentInput(userProfile.paymentMethod);
    }
    if (userProfile?.name) {
      setNameInput(userProfile.name);
    }
  }, [userProfile?.paymentMethod, userProfile?.name]);

  if (!user || !userProfile) return null;

  const handleSavePayment = async () => {
    try {
      await updateProfile({ paymentMethod: paymentInput });
      setIsEditingPayment(false);
    } catch (error) {
      console.error('Failed to update payment method', error);
    }
  };

  const handleSaveName = async () => {
    if (!nameInput.trim()) {
      setNameInput(userProfile.name);
      setIsEditingName(false);
      return;
    }
    try {
      await updateProfile({ name: nameInput.trim() });
      setIsEditingName(false);
    } catch (error) {
      console.error('Failed to update name', error);
    }
  };

  return (
    <div className="max-w-2xl mx-auto min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 bg-white z-20 px-5 py-4 flex items-center gap-3 border-b border-slate-100">
        <button 
          onClick={onBack}
          className="text-slate-400 text-xl font-bold flex items-center justify-center p-1"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="font-bold text-sm text-slate-900 tracking-tight flex-1 text-center pr-8">Akun Saya</h1>
      </header>

      <div className="flex-1 px-5 py-8 space-y-8">
        {/* Profile Card */}
        <div className="bg-white rounded-[32px] border border-slate-100 p-8 shadow-sm text-center space-y-4">
          <div className="relative inline-block">
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-24 h-24 rounded-[32px] border-4 border-emerald-50 overflow-hidden mx-auto shadow-lg"
            >
              <img 
                src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} 
                alt={user.displayName || 'User'} 
                className="w-full h-full object-cover"
              />
            </motion.div>
          </div>

          <div className="space-y-1">
            {isEditingName ? (
              <div className="flex flex-col items-center gap-3">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  autoFocus
                  className="text-center text-xl font-black text-slate-900 bg-slate-50 border-2 border-emerald-500 rounded-xl px-4 py-1 outline-hidden w-full max-w-xs"
                />
                <div className="flex gap-2 w-full max-w-xs">
                  <button 
                    onClick={() => {
                      setIsEditingName(false);
                      setNameInput(userProfile.name);
                    }}
                    className="flex-1 px-4 py-2 bg-slate-100 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200"
                  >
                    Batal
                  </button>
                  <button 
                    onClick={handleSaveName}
                    className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 shadow-sm"
                  >
                    Simpan
                  </button>
                </div>
              </div>
            ) : (
              <h2 
                onClick={() => setIsEditingName(true)}
                className="text-xl font-black text-slate-900 cursor-pointer hover:text-emerald-600 transition-colors"
              >
                {userProfile.name}
              </h2>
            )}
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center justify-center gap-1">
              <Mail size={10} /> {user.email}
            </p>
          </div>

          <div className="pt-4">
             <div className="bg-slate-50 rounded-2xl p-4 text-center">
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-1">MEMBER SEJAK</div>
                <div className="text-[10px] font-black text-slate-600 uppercase tracking-widest">
                  {new Date(userProfile.createdAt).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }).toUpperCase()}
                </div>
             </div>
          </div>
        </div>

        {/* Menu Section */}
        <section className="space-y-3">
           <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] px-2 mb-4">Pengaturan Global</h3>
           
           <div className="bg-white rounded-[28px] border border-slate-100 overflow-hidden shadow-sm">
             <div className="border-b border-slate-50 last:border-0">
               <button 
                 onClick={() => {
                   setIsEditingPayment(!isEditingPayment);
                   setPaymentInput(userProfile.paymentMethod || '');
                 }}
                 className="w-full px-6 py-5 flex items-center justify-between hover:bg-slate-50 transition-colors"
               >
                 <div className="flex items-center gap-4">
                   <div className="w-10 h-10 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400">
                     <Wallet size={20} />
                   </div>
                   <div className="text-left">
                     <div className="text-[11px] font-black text-slate-900">Metode Pembayaran</div>
                     <div className="text-[9px] font-medium text-slate-400">
                       {userProfile.paymentMethod || 'Belum diatur (OVO, Dana, Bank, dll)'}
                     </div>
                   </div>
                 </div>
               </button>
               
               {isEditingPayment && (
                 <motion.div 
                   initial={{ height: 0, opacity: 0 }}
                   animate={{ height: 'auto', opacity: 1 }}
                   className="px-6 pb-6 space-y-3"
                 >
                   <textarea 
                     value={paymentInput}
                     onChange={(e) => setPaymentInput(e.target.value)}
                     placeholder="Tulis info pembayaran Anda (misal: BCA 1234567 a/n Nama)"
                     className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-medium focus:ring-2 focus:ring-emerald-500/20 outline-hidden transition-all h-24"
                   />
                   <button 
                     onClick={handleSavePayment}
                     className="w-full bg-emerald-600 text-white py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-200 active:scale-95 transition-transform"
                   >
                     Simpan Metode
                   </button>
                 </motion.div>
               )}
             </div>
           </div>
        </section>

        {/* Logout */}
        <button 
          onClick={logout}
          className="w-full bg-red-50 text-red-600 py-5 rounded-[24px] text-[11px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 hover:bg-red-100 active:scale-[0.98]"
        >
          <LogOut size={16} /> Keluar Akun
        </button>
      </div>

      <div className="mt-auto py-10 text-center">
        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-1">Bayarin<span className="text-emerald-600">Dulu</span> App v1.0</p>
        <p className="text-[8px] text-slate-300 font-medium">Made with precision in Indonesia</p>
      </div>
    </div>
  );
}
