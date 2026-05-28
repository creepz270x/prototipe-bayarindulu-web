/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useRef, ChangeEvent, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, Plus, Trash2, Users, Check, AlertCircle, Share2, MoreVertical, Edit2, Camera, Scan, Loader2, Sparkles, X, MessageCircle, ChevronUp, ChevronDown, Upload, Image as ImageIcon, Eye, ZoomIn, ZoomOut, RotateCw, Copy } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Activity, BillItem, Participant, Project, PaymentProof } from '../types';
import { scanBillFromImage, ExtractedBillItem } from '../services/geminiService';
import { useAuth } from '../lib/AuthContext';
// Firebase removed
import Cropper from 'react-easy-crop';
import getCroppedImg, { resizeImage } from '../lib/imageUtils';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

interface ActivityRoomProps {
  activity: Activity;
  project: Project;
  onBack: () => void;
  onUpdateActivity: (activity: Activity) => void;
  onUpdateProject: (project: Project) => void;
}

export default function ActivityRoom({ activity, project, onBack, onUpdateActivity, onUpdateProject }: ActivityRoomProps) {
  const [itemToDelete, setItemToDelete] = useState<{id: string, name: string, price: number} | null>(null);
  const { userProfile, user } = useAuth();
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState('1');
  const [includeTax, setIncludeTax] = useState(false);
  const [isEachMode, setIsEachMode] = useState(false);
  const [taxPercent, setTaxPercent] = useState('10');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedResults, setScannedResults] = useState<ExtractedBillItem[]>([]);
  const [usedScannedIndices, setUsedScannedIndices] = useState<number[]>([]);
  const [actingAsId, setActingAsId] = useState<string | null>(() => {
    // Check if current user is linked to any participant in this project
    if (user) {
      const myParticipant = project.participants.find(p => p.userId === user.uid);
      if (myParticipant) return myParticipant.id;
    }
    return localStorage.getItem(`acting_as_${activity.id}`);
  });
  const isAdmin = user?.uid === project.creatorId || user?.uid === activity.creatorId || userProfile?.role === 'admin';
  const [openItemMenuId, setOpenItemMenuId] = useState<string | null>(null);

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = () => setOpenItemMenuId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);
  const [showIdentityPicker, setShowIdentityPicker] = useState(false);
  const [selectedParticipantDetail, setSelectedParticipantDetail] = useState<string | null>(null);
  const [selectedItemDetail, setSelectedItemDetail] = useState<string | null>(null);
  const [isItemsCollapsed, setIsItemsCollapsed] = useState(false);
  const [expandedParticipantId, setExpandedParticipantId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isEditingParticipantName, setIsEditingParticipantName] = useState(false);
  const [participantNameInput, setParticipantNameInput] = useState('');

  const handleUpdateParticipantName = (pId: string) => {
    if (!participantNameInput.trim()) {
      setIsEditingParticipantName(false);
      return;
    }
    
    const updatedParticipants = project.participants.map(p => 
      p.id === pId ? { ...p, name: participantNameInput.trim() } : p
    );
    
    onUpdateProject({
      ...project,
      participants: updatedParticipants
    });
    setIsEditingParticipantName(false);
    toast.success('Nama anggota diperbarui');
  };

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState(activity.title);
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [selectedProofParticipantId, setSelectedProofParticipantId] = useState<string | null>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const [viewingProofUrl, setViewingProofUrl] = useState<string | null>(null);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [participantProfiles, setParticipantProfiles] = useState<Record<string, { paymentMethod?: string }>>({});

  // Fetch latest profiles for all participants to ensure payment methods are up to date
  useEffect(() => {
    const fetchProfiles = async () => {
      const profiles: Record<string, { paymentMethod?: string }> = {};
      const participantsWithUserId = project.participants.filter(p => p.userId);
      
      for (const p of participantsWithUserId) {
        if (p.userId) {
          try {
            // Mock profile fetch - normally would fetch from DB
            // We use the profile from the participant data directly now
          } catch (error) {
            console.error(`Failed to fetch profile for participant ${p.id}`, error);
          }
        }
      }
      setParticipantProfiles(profiles);
    };

    fetchProfiles();
  }, [project.participants.map(p => p.userId).join(',')]);

  // Crop states
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [showCropModal, setShowCropModal] = useState(false);
  const [activeUploadType, setActiveUploadType] = useState<'receipt' | 'proof' | null>(null);

  const onCropComplete = useCallback((_croppedArea: any, pixelCrop: any) => {
    setCroppedAreaPixels(pixelCrop);
  }, []);

  const [isProcessingImage, setIsProcessingImage] = useState(false);

  const handleApplyCrop = async () => {
    if (!imageToCrop || !croppedAreaPixels) return;

    setIsProcessingImage(true);
    try {
      const croppedBase64 = await getCroppedImg(imageToCrop, croppedAreaPixels, rotation);
      if (!croppedBase64) throw new Error('Crop failed');

      // Check size before saving (Firestore limit is 1MB total)
      if (croppedBase64.length > 850000) {
        toast.error('Gambar terlalu besar setelah di-crop. Silakan perkecil area crop.');
        setIsProcessingImage(false);
        return;
      }

      if (activeUploadType === 'receipt') {
        setIsUploadingReceipt(true);
        await onUpdateActivity({
          ...activity,
          receiptUrl: croppedBase64
        });
        setIsUploadingReceipt(false);
        toast.success('Nota pembayaran berhasil diupload');
      } else if (activeUploadType === 'proof' && selectedProofParticipantId) {
        setIsUploadingProof(true);
        const newProof: PaymentProof = {
          participantId: selectedProofParticipantId,
          imageUrl: croppedBase64,
          timestamp: new Date().toISOString(),
          status: 'pending'
        };
        const otherProofs = (activity.paymentProofs || []).filter(p => p.participantId !== selectedProofParticipantId);
        
        const updatedActivity = {
          ...activity,
          paymentProofs: [...otherProofs, newProof]
        };
        
        // Est. size check
        if (JSON.stringify(updatedActivity).length > 950000) {
          toast.error('Total data (nota + bukti-bukti) sudah penuh (1MB). Mohon hapus bukti lama.');
          setIsUploadingProof(false);
          setIsProcessingImage(false);
          return;
        }

        await onUpdateActivity(updatedActivity);
        setIsUploadingProof(false);
        toast.success('Bukti bayar berhasil dikirim');
      }

      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setRotation(0);
      setShowCropModal(false);
      setImageToCrop(null);
      setActiveUploadType(null);
      setSelectedProofParticipantId(null);
      
      if (receiptInputRef.current) receiptInputRef.current.value = '';
      if (proofInputRef.current) proofInputRef.current.value = '';
    } catch (e) {
      console.error(e);
      toast.error('Gagal menyimpan gambar. Periksa koneksi internet.');
    } finally {
      setIsProcessingImage(false);
      setIsUploadingReceipt(false);
      setIsUploadingProof(false);
    }
  };

  const handleProofUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedProofParticipantId) return;

    const reader = new FileReader();
    reader.onload = () => {
      setImageToCrop(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setRotation(0);
      setActiveUploadType('proof');
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleReceiptUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setImageToCrop(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setRotation(0);
      setActiveUploadType('receipt');
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyProof = (pId: string, status: 'verified' | 'rejected') => {
    if (!canVerify) {
      if (isAdmin && isDebtor) {
        toast.error('Admin yang ditalangi tidak bisa melakukan verifikasi');
      } else {
        toast.error('Hanya admin atau penanggung jawab pembayaran yang bisa verifikasi');
      }
      return;
    }

    const updatedProofs = (activity.paymentProofs || []).map(p => {
      if (p.participantId === pId) {
        return { ...p, status };
      }
      return p;
    });

    let updatedSettled = activity.settledParticipantIds || [];
    if (status === 'verified') {
      if (!updatedSettled.includes(pId)) {
        updatedSettled = [...updatedSettled, pId];
      }
    }

    onUpdateActivity({
      ...activity,
      paymentProofs: updatedProofs,
      settledParticipantIds: updatedSettled
    });

    if (status === 'verified') {
      toast.success('Bukti diverifikasi & Lunas');
    } else {
      toast.error('Bukti ditolak');
    }
  };

  const handleTitleSave = () => {
    if (!isAdmin) return;
    if (!editedTitle.trim() || editedTitle === activity.title) {
      setIsEditingTitle(false);
      setEditedTitle(activity.title);
      return;
    }
    onUpdateActivity({
      ...activity,
      title: editedTitle.trim()
    });
    setIsEditingTitle(false);
    toast.success('Nama kegiatan diperbarui');
  };

  const handleClaimIdentity = (id: string) => {
    setActingAsId(id);
    localStorage.setItem(`acting_as_${activity.id}`, id);
    
    // Sync claim to project level in Firestore
    if (user) {
      const updatedParticipants = project.participants.map(p => {
        // Clear user's previous claims in this project
        if (p.userId === user.uid && p.id !== id) {
          const { userId, userName, ...rest } = p as any;
          return rest as Participant;
        }
        // Set new claim
        if (p.id === id) {
          return { 
            ...p, 
            userId: user.uid,
            userName: userProfile?.name || user.displayName || 'Anggota',
            userEmail: user.email || undefined,
            avatar: userProfile?.avatar || user.photoURL || p.avatar
          };
        }
        return p;
      });

      onUpdateProject({
        ...project,
        participants: updatedParticipants
      });
    }
    
    setShowIdentityPicker(false);
  };

  const handleToggleSettled = (pId: string) => {
    if (!canVerify) {
      if (isAdmin && isDebtor) {
        toast.error('Admin yang ditalangi tidak bisa melakukan konfirmasi lunas');
      } else {
        toast.error('Hanya admin atau penanggung jawab pembayaran yang bisa mengubah status');
      }
      return;
    }
    // Only the person acting as the participant OR the project creator can toggle
    const isSettled = activity.settledParticipantIds?.includes(pId);
    let updatedSettled = isSettled 
      ? (activity.settledParticipantIds || []).filter(id => id !== pId)
      : [...(activity.settledParticipantIds || []), pId];
    
    let updatedProofs = activity.paymentProofs || [];
    if (!isSettled) {
      // If we are marking as settled, also set any pending proofs from this user to 'verified'
      updatedProofs = updatedProofs.map(pr => 
        pr.participantId === pId ? { ...pr, status: 'verified' } : pr
      );
    }
    
    onUpdateActivity({
      ...activity,
      settledParticipantIds: updatedSettled,
      paymentProofs: updatedProofs
    });
    toast.success(isSettled ? 'Status diubah ke Belum Lunas' : 'Status diubah ke Lunas');
  };

  const currentUser = useMemo(() => project.participants[0], [project.participants]);

  const formatNumber = (val: string) => {
    if (!val) return '';
    const num = val.replace(/\D/g, '');
    if (!num) return '';
    return new Intl.NumberFormat('id-ID').format(parseInt(num));
  };

  const handlePriceChange = (value: string) => {
    // Keep only digits for state
    const digits = value.replace(/\D/g, '');
    setNewItemPrice(digits);
  };
  const [payerId, setPayerId] = useState<string>(project.participants[0].id);
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>(project.participants.map(p => p.id));

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const handleAddItem = () => {
    if (!isAdmin) {
      toast.error('Hanya admin yang bisa menambah/mengubah pesanan');
      return;
    }
    if (!newItemName.trim() || !newItemPrice || selectedParticipants.length === 0) return;
    
    const quantity = parseInt(newItemQuantity) || 1;
    let unitPrice = parseInt(newItemPrice);
    if (includeTax) {
      const taxAmount = (unitPrice * parseInt(taxPercent || '0')) / 100;
      unitPrice = unitPrice + taxAmount;
    }
    
    let totalPrice = unitPrice * quantity;
    if (isEachMode) {
      totalPrice = totalPrice * selectedParticipants.length;
    }

    if (editingItemId) {
      const updatedItems = activity.items.map(item => {
        if (item.id === editingItemId) {
          return {
            ...item,
            name: newItemName.trim(),
            price: totalPrice,
            quantity: quantity,
            participants: [...selectedParticipants],
            paidBy: payerId,
            isEachMode: isEachMode
          };
        }
        return item;
      });

      const newTotal = updatedItems.reduce((acc, item) => acc + item.price, 0);

      onUpdateActivity({
        ...activity,
        items: updatedItems,
        totalAmount: newTotal
      });

      setEditingItemId(null);
      toast.success('Pesanan berhasil diubah');
    } else {
      const newItem: BillItem = {
        id: Math.random().toString(36).substr(2, 9),
        name: newItemName.trim(),
        price: totalPrice,
        quantity: quantity,
        participants: [...selectedParticipants],
        paidBy: payerId,
        isEachMode: isEachMode
      };

      onUpdateActivity({
        ...activity,
        items: [...activity.items, newItem],
        totalAmount: activity.totalAmount + newItem.price
      });
      toast.success('Pesanan baru ditambahkan');
    }

    setNewItemName('');
    setNewItemPrice('');
    setNewItemQuantity('1');
    setIsEachMode(false);
    setIncludeTax(false);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) {
      toast.error('Hanya admin yang bisa scan bill');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        let base64 = event.target?.result as string;
        
        // Resize image if it's too large for mobile performance
        try {
          base64 = await resizeImage(base64);
        } catch (resizeErr) {
          console.warn("Resize failed, using original image", resizeErr);
        }

        const results = await scanBillFromImage(base64, file.type || 'image/jpeg');
        setScannedResults(results);
        setUsedScannedIndices([]);
        setIsScanning(false);
      };
      reader.readAsDataURL(file);
    } catch (error: any) {
      console.error("Scan failed:", error);
      setIsScanning(false);
      
      let errorMsg = "Gagal membaca bill. Pastikan foto jelas.";
      if (error?.message) {
        if (error.message.includes("API key")) errorMsg = "Masalah koneksi AI (API Key).";
        else if (error.message.includes("network")) errorMsg = "Gangguan koneksi internet.";
        else errorMsg += " (" + error.message.substring(0, 50) + ")";
      }
      
      toast.error(errorMsg);
      // Fallback to alert for extreme cases or if toast fails
      if (typeof window !== 'undefined' && !document.querySelector('.hot-toast-base')) {
        alert(errorMsg);
      }
    }
  };

  const handleSelectScannedItem = (item: ExtractedBillItem, index: number) => {
    setNewItemName(item.name);
    setNewItemPrice(item.price.toString());
    if (!usedScannedIndices.includes(index)) {
      setUsedScannedIndices([...usedScannedIndices, index]);
    }
  };

  const handleEditItem = (item: BillItem) => {
    if (!isAdmin) {
      toast.error('Hanya admin yang bisa mengedit pesanan');
      return;
    }
    setEditingItemId(item.id);
    setNewItemName(item.name);
    // When editing, we show unit price (total price / quantity)
    const unitPrice = item.price / (item.quantity || 1);
    setNewItemPrice(unitPrice.toString());
    setNewItemQuantity((item.quantity || 1).toString());
    setPayerId(item.paidBy);
    setIsEachMode(!!item.isEachMode);
    setSelectedParticipants(item.participants);
    setIncludeTax(false); // Since stored price is already with tax, we don't want to double tax it
  };

  const handleCancelEdit = () => {
    setEditingItemId(null);
    setNewItemName('');
    setNewItemPrice('');
    setNewItemQuantity('1');
    setIsEachMode(false);
    setPayerId(project.participants[0].id);
    setSelectedParticipants(project.participants.map(p => p.id));
    setIncludeTax(false);
  };

  const handleRemoveItem = (id: string, name: string, price: number) => {
    if (!isAdmin) {
      toast.error('Hanya admin yang bisa menghapus pesanan');
      return;
    }
    setItemToDelete({ id, name, price });
  };

  const confirmRemoveItem = () => {
    if (!itemToDelete) return;
    const updatedActivity = {
      ...activity,
      items: activity.items.filter(i => i.id !== itemToDelete.id),
      totalAmount: activity.totalAmount - itemToDelete.price
    };
    onUpdateActivity(updatedActivity);
    toast.success('Pesanan dihapus');
    setItemToDelete(null);
  };

  const toggleParticipant = (id: string) => {
    if (selectedParticipants.includes(id)) {
      setSelectedParticipants(selectedParticipants.filter(p => p !== id));
    } else {
      setSelectedParticipants([...selectedParticipants, id]);
    }
  };

  const calculations = useMemo(() => {
    // shares[participantId] = what they should have paid
    // paid[participantId] = what they actually paid
    const shares: Record<string, number> = {};
    const paid: Record<string, number> = {};
    
    project.participants.forEach(p => {
      shares[p.id] = 0;
      paid[p.id] = 0;
    });

    activity.items.forEach(item => {
      // Add to paid amount for the payer
      paid[item.paidBy] = (paid[item.paidBy] || 0) + item.price;
      
      // Calculate share for each participant
      const splitAmount = item.price / item.participants.length;
      item.participants.forEach(pId => {
        shares[pId] = (shares[pId] || 0) + splitAmount;
      });
    });

    // Net Balance = Paid - Shares
    // Positive means they are owed, Negative means they owe
    const balances: Record<string, number> = {};
    project.participants.forEach(p => {
      balances[p.id] = paid[p.id] - shares[p.id];
    });

    return { shares, paid, balances };
  }, [activity, project.participants]);

  const amICreditor = useMemo(() => {
    if (!actingAsId) return false;
    return (calculations.balances[actingAsId] || 0) > 1;
  }, [actingAsId, calculations.balances]);

  const isDebtor = useMemo(() => {
    if (!actingAsId) return false;
    return (calculations.balances[actingAsId] || 0) < -1;
  }, [actingAsId, calculations.balances]);

  const canVerify = amICreditor || (isAdmin && !isDebtor);


  const handleCopySummary = () => {
    let summary = `*RINGKASAN: ${activity.title.toUpperCase()}*\n`;
    summary += `_Project: ${project.title}_\n\n`;
    
    summary += `*📦 RINCIAN:* \n`;
    activity.items.forEach(item => {
      const p = project.participants.find(part => part.id === item.paidBy);
      const payerName = p?.name || 'Unknown';
      summary += `• ${item.name}: ${formatCurrency(item.price)} (Oleh: ${payerName})\n`;
    });
    
    summary += `\n*💰 TOTAL: ${formatCurrency(activity.totalAmount)}*\n\n`;
    
    summary += `*👥 REKAP TAGIHAN:* \n`;
    project.participants.forEach(p => {
      const balance = calculations.balances[p.id];
      const isSettled = activity.settledParticipantIds?.includes(p.id);
      const isPayer = activity.items.some(item => item.paidBy === p.id);
      const displayName = p.name;
      
      if (isSettled) {
        summary += `✅ ${displayName}: LUNAS\n`;
      } else if (Math.abs(balance) > 1) {
        if (balance > 0) {
          summary += `✅ ${displayName}: +${formatCurrency(balance)} (Sudah nalangi)\n`;
        } else {
          summary += `❌ ${displayName}: -${formatCurrency(Math.abs(balance))} (Belum bayar)\n`;
        }
      } else if (isPayer) {
        summary += `✅ ${displayName}: Lunas (Pas)\n`;
      }
    });

    summary += `\n*💳 INFO PEMBAYARAN:* \n`;
    const creditors = project.participants.filter(p => (calculations.balances[p.id] || 0) > 1);
    if (creditors.length > 0) {
      creditors.forEach(p => {
        let pMethod = p.paymentMethod;
        if (!pMethod && p.userId === user?.uid) {
          pMethod = userProfile?.paymentMethod;
        }
        summary += `• ${p.name}: ${pMethod || '-(Silakan tanyakan langsung)-'}\n`;
      });
    } else {
      summary += `-(Silakan tanyakan ke penanggung jawab bill)-\n`;
    }

    summary += `\n_Bagikan ke WhatsApp grup untuk rekapan cepat_`;

    navigator.clipboard.writeText(summary);
    alert('Ringkasan WA Berhasil Disalin!');
  };

  const handleBillViaWhatsApp = (p: Participant) => {
    const balance = Math.abs(calculations.balances[p.id]);
    const items = activity.items.filter(item => item.participants.includes(p.id));
    
    let itemDetails = '';
    if (items.length > 0) {
      itemDetails = '\n*Rincian Pesanan:*\n';
      items.forEach(item => {
        const share = item.price / item.participants.length;
        itemDetails += `• ${item.name}${item.quantity > 1 ? ` (x${item.quantity})` : ''}: ${formatCurrency(share)}\n`;
      });
    }

    const message = `Halo ${p.name}, ini dari aplikasi *BayarinDulu* 💸\n\nKamu ada tagihan sebesar *${formatCurrency(balance)}* untuk kegiatan *${activity.title}* di project _${project.title}_.\n${itemDetails}\nBisa transfer ke sini ya:\n${userProfile?.paymentMethod || '-(Silakan tanyakan langsung ke saya)-'}\n\nTerima kasih! 🙏`;
    const encodedMessage = encodeURIComponent(message);
    window.open(`https://wa.me/?text=${encodedMessage}`, '_blank');
  };

  return (
    <div className="max-w-2xl mx-auto min-h-screen flex flex-col bg-slate-50">
      {/* Header */}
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
                onClick={() => isAdmin && setIsEditingTitle(true)}
                className={`font-bold text-sm text-slate-900 leading-tight ${isAdmin ? 'cursor-text hover:text-emerald-700' : ''}`}
              >
                {activity.title}
              </h1>
              {isAdmin && <Edit2 size={12} className="text-emerald-500/50 group-hover:text-emerald-600 transition-colors" />}
            </div>
          )}
          <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-tight">
            {project.title} • {activity.date} • {project.participants.length} Orang
          </p>
        </div>
      </header>

      <div className="px-5 py-8 flex-1 space-y-10">
        {/* Item List / Rincian Split */}
        <section>
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Rincian Pesanan</h3>
              {activity.items.length > 0 && (
                <button 
                  onClick={() => setIsItemsCollapsed(!isItemsCollapsed)}
                  className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {isItemsCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
              )}
            </div>
          </div>
          
          {activity.items.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-200 text-slate-400 text-[10px] font-bold uppercase tracking-widest">Belum ada item ditambahkan</div>
          ) : (
            <AnimatePresence initial={false}>
              {!isItemsCollapsed && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden space-y-3"
                >
                  {activity.items.map((item) => (
                    <div 
                      key={item.id} 
                      onClick={() => setSelectedItemDetail(item.id)}
                      className="p-4 bg-white rounded-2xl border border-slate-100 shadow-sm group hover:border-emerald-100 transition-colors cursor-pointer relative overflow-visible"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 pr-4">
                          <div className="text-[11px] font-black text-slate-900 mb-0.5">
                            {item.name} {item.quantity > 1 && <span className="text-slate-400 font-bold ml-1">x{item.quantity}</span>}
                          </div>
                          <div className="flex -space-x-1 grayscale group-hover:grayscale-0 transition-all opacity-60 mb-2">
                            {item.participants.map(pId => {
                              const p = project.participants.find(part => part.id === pId);
                              return p ? (
                                <div key={pId} className="w-4 h-4 rounded-full border border-white bg-slate-100 overflow-hidden">
                                   <img src={p.avatar} alt={p.name} className="w-full h-full" />
                                </div>
                              ) : null;
                            })}
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-[11px] font-black text-slate-900 tabular-nums flex items-center gap-1">
                              {item.isEachMode && <span className="text-[7px] font-black text-emerald-500 px-1 py-0.5 bg-emerald-50 border border-emerald-200 rounded uppercase tracking-tighter self-center">Masing2</span>}
                              {formatCurrency(item.price)}
                            </div>
                            <div className="text-[8px] font-bold text-emerald-600 uppercase tracking-tighter">@ {formatCurrency(item.price / item.participants.length)}</div>
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenItemMenuId(openItemMenuId === item.id ? null : item.id);
                              }}
                              className={`p-2 rounded-xl transition-all ${openItemMenuId === item.id ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-50 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'}`}
                            >
                              <MoreVertical size={14} strokeWidth={3} />
                            </button>

                            <AnimatePresence>
                              {openItemMenuId === item.id && (
                                <motion.div 
                                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                  className="absolute right-0 top-full mt-1 w-32 bg-white rounded-xl shadow-xl border border-slate-100 py-1 z-30"
                                >
                                  <button 
                                    onClick={() => {
                                      handleEditItem(item);
                                      setOpenItemMenuId(null);
                                    }}
                                    className="w-full px-3 py-2 text-left text-[10px] font-black text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 transition-colors"
                                  >
                                    <Edit2 size={12} strokeWidth={3} /> EDIT
                                  </button>
                                  <button 
                                    onClick={() => {
                                      handleRemoveItem(item.id, item.name, item.price);
                                      setOpenItemMenuId(null);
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
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          )}
          
          {isItemsCollapsed && activity.items.length > 0 && (
            <div 
              onClick={() => setIsItemsCollapsed(false)}
              className="py-3 px-4 bg-white border border-slate-100 rounded-2xl flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors"
            >
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{activity.items.length} Pesanan Disembunyikan</span>
              <span className="text-[10px] font-black text-slate-900">{formatCurrency(activity.totalAmount)}</span>
            </div>
          )}
        </section>

        {/* Scanned Items Shelf */}
        <AnimatePresence>
          {scannedResults.length > 0 && (
            <motion.section 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-emerald-50 rounded-[32px] border-2 border-emerald-100 p-6 space-y-4"
            >
              <div className="flex justify-between items-center px-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="text-emerald-500" size={16} />
                  <h3 className="text-[11px] font-black text-emerald-700 uppercase tracking-[0.2em]">Hasil Pindaian Bill</h3>
                </div>
                <button 
                  onClick={() => setScannedResults([])}
                  className="text-[9px] font-bold text-emerald-400 uppercase tracking-widest hover:text-red-500"
                >
                  Bersihkan
                </button>
              </div>
              <div className="flex flex-wrap gap-2 overflow-x-auto pb-2 scrollbar-hide">
                {scannedResults.map((item, idx) => {
                  const isUsed = usedScannedIndices.includes(idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectScannedItem(item, idx)}
                      className={`flex-shrink-0 px-4 py-3 rounded-2xl border-2 transition-all flex flex-col gap-0.5 text-left active:scale-95 ${
                        isUsed 
                        ? 'bg-slate-100 border-slate-200 opacity-50' 
                        : 'bg-white border-white shadow-sm hover:border-emerald-300'
                      }`}
                    >
                      <span className="text-[10px] font-black text-slate-800 line-clamp-1">{item.name}</span>
                      <span className="text-[9px] font-bold text-emerald-600">{formatCurrency(item.price)}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[8px] text-emerald-400 font-bold uppercase tracking-tight text-center px-4">
                Ketuk menu di atas untuk mengisi otomatis formulir di bawah
              </p>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Action: Add/Edit Item */}
        <section className={`p-8 rounded-[32px] border-2 transition-all relative overflow-hidden ${editingItemId ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-100 shadow-sm'}`}>
          {!isAdmin && (
            <div className="absolute inset-0 bg-slate-50/20 backdrop-blur-xs z-10 cursor-not-allowed flex items-center justify-center" onClick={() => toast.error('Hanya admin yang bisa mengubah data ini')}>
              <div className="bg-white/90 px-4 py-2 rounded-full shadow-sm border border-slate-100 flex items-center gap-2">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Mode Lihat Saja</span>
              </div>
            </div>
          )}
          {isScanning && (
              <div className="absolute inset-0 bg-white/80 backdrop-blur-xs z-30 flex flex-col items-center justify-center space-y-4">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                >
                  <Loader2 className="text-emerald-600" size={40} />
                </motion.div>
                <div className="text-center">
                  <p className="text-sm font-black text-slate-900 uppercase tracking-widest">Memindai Bill...</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Menggunakan Kecerdasan AI</p>
                </div>
              </div>
            )}

            <div className="flex justify-between items-center mb-6">
              <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">
                {editingItemId ? 'Edit Rincian' : 'Tambah Rincian'}
              </h3>
              <div className="flex items-center gap-3">
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment"
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  className="hidden" 
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-wider hover:bg-emerald-600 hover:text-white transition-all active:scale-95 shadow-sm"
                >
                  <Camera size={14} /> Scan Bill AI
                </button>
                {editingItemId && (
                  <button 
                    onClick={handleCancelEdit}
                    className="text-[9px] font-bold text-red-500 uppercase tracking-widest hover:underline"
                  >
                    Batal
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-8">
                  <input 
                    type="text"
                    placeholder="Pesanan"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    className="w-full bg-slate-50 px-5 py-4 rounded-2xl border border-slate-100 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-[11px] font-bold transition-all"
                  />
                </div>
                <div className="col-span-4">
                  <div className="relative">
                    <input 
                      type="number"
                      min="1"
                      placeholder="Qty"
                      value={newItemQuantity}
                      onChange={(e) => setNewItemQuantity(e.target.value)}
                      className="w-full bg-slate-50 px-5 py-4 rounded-2xl border border-slate-100 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-[11px] font-bold transition-all"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-300 pointer-events-none uppercase">Qty</div>
                  </div>
                </div>
                <div className="col-span-12">
                  <input 
                    type="text"
                    inputMode="numeric"
                    placeholder="Harga Satuan"
                    value={formatNumber(newItemPrice)}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    className="w-full bg-slate-50 px-5 py-4 rounded-2xl border border-slate-100 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-[11px] font-bold transition-all"
                  />
                  {(parseInt(newItemQuantity) > 1 && newItemPrice) && (
                    <p className="mt-1.5 px-1 text-[9px] font-bold text-emerald-600 uppercase tracking-tight">
                      Total: {formatCurrency(parseInt(newItemPrice) * parseInt(newItemQuantity))}
                    </p>
                  )}
                </div>
              </div>

              {/* Mode Toggle */}
              <div className="flex bg-slate-50 p-1.5 rounded-2xl border border-slate-100">
                <button
                  onClick={() => setIsEachMode(false)}
                  className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    !isEachMode 
                      ? 'bg-white text-emerald-600 shadow-sm border border-emerald-100' 
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  Patungan
                </button>
                <button
                  onClick={() => setIsEachMode(true)}
                  className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    isEachMode 
                      ? 'bg-white text-emerald-600 shadow-sm border border-emerald-100' 
                      : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  Menu Sama
                </button>
              </div>

              <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div className="flex items-center gap-3">
                  <input 
                    type="checkbox" 
                    id="tax-toggle"
                    checked={includeTax}
                    onChange={(e) => setIncludeTax(e.target.checked)}
                    className="w-5 h-5 rounded-md text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="tax-toggle" className="text-[10px] font-black text-slate-600 uppercase tracking-widest cursor-pointer select-none">Hitung Pajak</label>
                </div>
                {includeTax && (
                  <div className="flex items-center gap-2">
                    <input 
                      type="number"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      className="w-14 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[10px] font-bold text-center"
                    />
                    <span className="text-[10px] font-bold text-slate-400">%</span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-400 px-1">Siapa pembayar awal?</p>
                <div className="flex flex-wrap gap-2.5">
                  {project.participants.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setPayerId(p.id)}
                      className={`px-4 py-2.5 rounded-2xl border-2 text-[9px] font-black transition-all active:scale-95 ${
                        payerId === p.id 
                          ? 'bg-slate-900 border-slate-900 text-white shadow-lg shadow-slate-200' 
                          : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'
                      }`}
                    >
                      {p.name}{p.userName && p.userName.trim().toLowerCase() !== p.name.trim().toLowerCase() ? ` (${p.userName})` : ''}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center px-1">
                  <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-400">{isEachMode ? 'Peserta' : 'Peserta Patungan'}</p>
                  <div className="flex gap-2">
                    <button onClick={() => setSelectedParticipants(project.participants.map(p => p.id))} className="text-[8px] font-bold text-emerald-600 uppercase tracking-widest hover:underline">Semua</button>
                    <button onClick={() => setSelectedParticipants([])} className="text-[8px] font-bold text-slate-400 uppercase tracking-widest hover:underline">Hapus</button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {project.participants.map(p => (
                    <button
                      key={p.id}
                      onClick={() => toggleParticipant(p.id)}
                      className={`px-5 py-3 rounded-2xl border-2 text-[10px] font-black transition-all active:scale-95 ${
                        selectedParticipants.includes(p.id) 
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-700 shadow-sm shadow-emerald-100' 
                          : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'
                      }`}
                    >
                      {p.name}{p.userName && p.userName.trim().toLowerCase() !== p.name.trim().toLowerCase() ? ` (${p.userName})` : ''}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={handleAddItem}
                disabled={!newItemName || !newItemPrice || selectedParticipants.length === 0}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-5 rounded-[24px] text-[13px] font-black uppercase tracking-[0.2em] transition-all shadow-lg shadow-emerald-100 disabled:opacity-30 disabled:shadow-none active:scale-[0.98] mt-4"
              >
                {editingItemId ? 'Simpan Perubahan' : 'Tambah Pesanan'}
              </button>
            </div>
          </section>

        {/* Belum Bayar Section */}
        <section className="mt-4">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Status Tagihan Per Orang</h3>
            {!actingAsId && (
              <button 
                onClick={() => setShowIdentityPicker(true)}
                className="text-[8px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-2 py-1 rounded-lg"
              >
                Pilih Identitas Saya
              </button>
            )}
          </div>

          <div className="space-y-1">
            {project.participants.map(p => {
              const isSettled = activity.settledParticipantIds?.includes(p.id);
              const isOwer = calculations.balances[p.id] < 0;
              const canToggle = isAdmin;
              const hasActions = (isOwer && !isSettled && (
                                 p.id === actingAsId || 
                                 canVerify || 
                                 (actingAsId && calculations.balances[actingAsId] > 0)
                               )) || (isSettled && (
                                 !!activity.paymentProofs?.find(pr => pr.participantId === p.id) ||
                                 canVerify
                               ));
              const isExpanded = expandedParticipantId === p.id;

              return (
                <div 
                  key={p.id} 
                  className={`border-b border-slate-100 py-1 transition-all group px-1 ${isSettled ? 'opacity-50 grayscale-[0.5]' : ''}`}
                >
                  <div className="flex items-center justify-between py-2">
                    <div 
                      className="flex items-center gap-3 cursor-pointer flex-1"
                      onClick={() => setSelectedParticipantDetail(p.id)}
                    >
                      <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold overflow-hidden shadow-sm">
                        <img src={p.avatar} alt={p.name} className="w-full h-full" />
                      </div>
                      <div>
                        <div className="text-[11px] font-bold text-slate-900 leading-tight flex items-center gap-1.5 flex-wrap">
                          <span className="truncate max-w-[120px]">{p.name}</span>
                          {actingAsId === p.id && <span className="text-[8px] text-emerald-500 font-black uppercase tracking-widest px-1.5 py-0.5 bg-emerald-50 rounded-full border border-emerald-100">Anda</span>}
                          {canVerify && activity.paymentProofs?.find(pr => pr.participantId === p.id) && (
                            <button 
                              onClick={(e) => { e.stopPropagation(); setViewingProofUrl(activity.paymentProofs?.find(pr => pr.participantId === p.id)?.imageUrl || null); }}
                              className={`flex items-center gap-1 text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full transition-colors ${
                                (() => {
                                  const status = activity.paymentProofs?.find(pr => pr.participantId === p.id)?.status;
                                  if (status === 'pending') return 'bg-amber-100 text-amber-600';
                                  if (status === 'rejected') return 'bg-red-100 text-red-600';
                                  return 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100';
                                })()
                              }`}
                            >
                              <ImageIcon size={8} /> BUKTI {
                                (() => {
                                  const proof = activity.paymentProofs?.find(pr => pr.participantId === p.id);
                                  if (proof?.status === 'pending') return 'PENDING';
                                  if (proof?.status === 'rejected') return 'DITOLAK';
                                  return 'DITERIMA';
                                })()
                              }
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <div className={`text-[8px] font-black uppercase tracking-widest ${isSettled ? 'text-emerald-500' : (calculations.balances[p.id] > 0 ? 'text-emerald-500' : 'text-slate-400')}`}>
                            {isSettled ? '🎉 Lunas' : (calculations.balances[p.id] > 0 ? 'Penalang' : 'Ditalangi')}
                          </div>
                          {/* Removind redundant userName span */}
                        </div>
                      </div>
                    </div>

                      <div className="flex items-center gap-2 min-w-[110px] justify-end">
                        <div className="text-right">
                          <div className={`text-[11px] font-black tabular-nums ${(calculations.balances[p.id] >= 0 || isSettled) ? 'text-emerald-600' : 'text-slate-900'}`}>
                            {formatCurrency(Math.abs(calculations.balances[p.id]))}
                          </div>
                        </div>
                        
                        <div className="w-7 flex justify-end">
                          {hasActions && (
                            <button 
                              onClick={() => setExpandedParticipantId(isExpanded ? null : p.id)}
                              className={`p-1.5 rounded-lg transition-all ${isExpanded ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-50 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'}`}
                            >
                              {isExpanded ? <ChevronUp size={14} strokeWidth={3} /> : <ChevronDown size={14} strokeWidth={3} />}
                            </button>
                          )}
                        </div>
                      </div>
                  </div>

                  <AnimatePresence>
                    {isExpanded && hasActions && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden bg-slate-50 rounded-2xl p-3 mb-2 space-y-2 border border-slate-100/50"
                      >
                        <div className="flex flex-wrap gap-2">
                          {isOwer && !isSettled && p.id === actingAsId && (
                            <div className="w-full space-y-2 mb-1">
                              {/* Payment Info for Debtor to see where to pay */}
                              <div className="bg-white rounded-xl p-3 border border-slate-100 shadow-sm">
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">Tujuan Pembayaran (Penalang)</p>
                                <div className="space-y-2">
                                  {project.participants
                                    .filter(creditor => calculations.balances[creditor.id] > 1)
                                    .map(creditor => {
                                      let creditorMethod = participantProfiles[creditor.id]?.paymentMethod || creditor.paymentMethod;
                                      if (!creditorMethod && creditor.userId === user?.uid) {
                                        creditorMethod = userProfile?.paymentMethod;
                                      }
                                      return (
                                        <div key={creditor.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100/50">
                                          <div className="flex items-center gap-2">
                                            <img src={creditor.avatar} alt={creditor.name} className="w-5 h-5 rounded-full" />
                                            <div>
                                              <p className="text-[10px] font-bold text-slate-900 leading-none">{creditor.name}</p>
                                              <p className="text-[9px] text-slate-500 font-medium leading-relaxed mt-0.5">{creditorMethod || 'Menunggu info...'}</p>
                                            </div>
                                          </div>
                                          {creditorMethod && (
                                            <button 
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                navigator.clipboard.writeText(creditorMethod!);
                                                toast.success('Disalin!');
                                              }}
                                              className="p-1.5 hover:bg-slate-200 rounded-md transition-colors text-slate-400"
                                            >
                                              <Copy size={12} />
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })
                                  }
                                  {project.participants.filter(creditor => calculations.balances[creditor.id] > 1).length === 0 && (
                                    <p className="text-[9px] text-slate-400 font-medium italic">Belum ada rincian ditalangi</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {isOwer && !isSettled && (
                            <>
                              {actingAsId && calculations.balances[actingAsId] > 0 && (
                                <button 
                                  onClick={() => handleBillViaWhatsApp(p)}
                                  className="flex-1 min-w-[80px] px-3 py-2.5 bg-white border border-slate-200 text-emerald-600 text-[9px] font-black rounded-xl flex items-center justify-center gap-2 uppercase tracking-widest shadow-sm hover:border-emerald-200 transition-all active:scale-[0.98]"
                                >
                                  <MessageCircle size={12} /> TAGIH WA
                                </button>
                              )}
                              
                              {actingAsId === p.id && (
                                <button 
                                  onClick={() => {
                                    setSelectedProofParticipantId(p.id);
                                    proofInputRef.current?.click();
                                  }}
                                  className={`flex-1 min-w-[80px] px-3 py-2.5 text-[9px] font-black rounded-xl flex items-center justify-center gap-2 uppercase tracking-widest active:scale-[0.98] transition-all shadow-sm ${
                                    activity.paymentProofs?.find(pr => pr.participantId === p.id)?.status === 'pending'
                                      ? 'bg-amber-100 text-amber-600 border border-amber-200'
                                      : 'bg-slate-900 text-white border border-slate-900 hover:bg-slate-800'
                                  }`}
                                >
                                  <Upload size={12} /> 
                                  {activity.paymentProofs?.find(pr => pr.participantId === p.id)?.status === 'pending' 
                                    ? 'PENDING' 
                                    : 'KIRIM BUKTI'}
                                </button>
                              )}

                              {canVerify && (
                                <button 
                                  onClick={() => handleToggleSettled(p.id)}
                                  className="flex-1 min-w-[120px] px-4 py-2.5 bg-emerald-600 text-white text-[9px] font-black rounded-xl shadow-lg shadow-emerald-100 hover:bg-emerald-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
                                >
                                  <Check size={12} /> KONFIRMASI LUNAS
                                </button>
                              )}
                            </>
                          )}

                          {isSettled && (
                            <div className="w-full space-y-2 pt-1">
                              {activity.paymentProofs?.find(pr => pr.participantId === p.id) && (
                                <div className="space-y-1.5">
                                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Bukti Pembayaran</p>
                                  <div 
                                    className="w-full aspect-video rounded-xl overflow-hidden bg-slate-200 border border-slate-100 cursor-pointer relative group"
                                    onClick={() => setViewingProofUrl(activity.paymentProofs?.find(pr => pr.participantId === p.id)?.imageUrl || null)}
                                  >
                                    <img 
                                      src={activity.paymentProofs?.find(pr => pr.participantId === p.id)?.imageUrl} 
                                      alt="Bukti Bayar" 
                                      className="w-full h-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                      <Eye size={18} className="text-white" />
                                    </div>
                                  </div>
                                </div>
                              )}
                              {canVerify && (
                                <button 
                                  onClick={() => handleToggleSettled(p.id)}
                                  className="w-full px-4 py-2.5 bg-white border border-slate-200 text-slate-500 text-[9px] font-black rounded-xl flex items-center justify-center gap-2 uppercase tracking-widest hover:border-red-200 hover:text-red-500 transition-all active:scale-[0.98]"
                                >
                                  <X size={12} /> BATALKAN LUNAS
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

        {/* Nota Pembayaran Section */}
        <section className="pb-10">
          <div className="flex justify-between items-center mb-4 px-1">
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Bukti Pembayaran</h3>
          </div>
          
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-100 p-6 overflow-hidden relative">
            <div className="flex flex-col md:flex-row gap-6 items-center">
              {activity.receiptUrl ? (
                <div className="w-full md:w-32 aspect-square rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 relative group cursor-pointer" onClick={() => setViewingProofUrl(activity.receiptUrl || null)}>
                  <img src={activity.receiptUrl} alt="Nota" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Eye size={20} className="text-white" />
                  </div>
                </div>
              ) : (
                <div className="w-full md:w-32 aspect-square rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-300">
                  <ImageIcon size={32} strokeWidth={1} />
                  <span className="text-[8px] font-bold mt-2 uppercase tracking-widest">Belum ada nota</span>
                </div>
              )}
              
              <div className="flex-1 text-center md:text-left space-y-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Total Transaksi</p>
                <h2 className="text-3xl font-black text-slate-900">{formatCurrency(activity.totalAmount)}</h2>
                <p className="text-[10px] text-slate-500 font-medium">Nota asli keseluruhan di sini sebagai bukti fisik.</p>
              </div>

              {isAdmin && (
                <button 
                  onClick={() => receiptInputRef.current?.click()}
                  disabled={isUploadingReceipt}
                  className="w-full md:w-auto px-6 py-3 bg-slate-900 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-slate-200 hover:bg-slate-800 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {isUploadingReceipt ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                  {activity.receiptUrl ? 'Ganti Nota' : 'Upload Nota'}
                </button>
              )}
            </div>
            
            {/* Background Accent */}
            <div className="absolute -right-12 -bottom-12 w-32 h-32 bg-emerald-50 rounded-full opacity-50 -z-10" />
          </div>
        </section>

        {/* Identity Picker Modal Interface */}
        <AnimatePresence>
          {showIdentityPicker && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white rounded-[32px] w-full max-w-sm p-8 shadow-2xl border-4 border-slate-900"
              >
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h3 className="text-lg font-black text-slate-900 leading-tight">Pilih Nama Kamu</h3>
                    <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest">Agar bisa konfirmasi bayaran</p>
                  </div>
                  <button onClick={() => setShowIdentityPicker(false)} className="text-slate-300">
                    <X size={20} />
                  </button>
                </div>
                
                 <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                  {project.participants.map(p => {
                    const isClaimedByOther = p.userId && p.userId !== user?.uid;

                    return (
                      <button
                        key={p.id}
                        disabled={!!isClaimedByOther}
                        onClick={() => handleClaimIdentity(p.id)}
                        className={`w-full flex items-center gap-3 p-3 rounded-2xl border-2 transition-all active:scale-[0.98] ${
                          actingAsId === p.id 
                            ? 'border-emerald-600 bg-emerald-50' 
                            : isClaimedByOther
                              ? 'border-slate-50 bg-slate-50 opacity-60 grayscale cursor-not-allowed'
                              : 'border-slate-50 bg-slate-50 hover:border-slate-200'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-full overflow-hidden shrink-0">
                          <img src={p.avatar} alt={p.name} className="w-full h-full" />
                        </div>
                        <div className="flex flex-col items-start overflow-hidden">
                          <span className="text-[11px] font-black text-slate-900 truncate w-full">
                            {p.name}
                            {/* Removed redundant inline userName */}
                          </span>
                          {isClaimedByOther && (
                            <span className="text-[7px] font-black text-emerald-600 uppercase tracking-widest mt-0.5">
                              Dipilih oleh {p.userName || 'Anggota lain'} {p.userEmail && <span className="lowercase opacity-60">({p.userEmail})</span>}
                            </span>
                          )}
                        </div>
                        {actingAsId === p.id && <Check className="ml-auto text-emerald-600 shrink-0" size={16} />}
                        {isClaimedByOther && <Users className="ml-auto text-slate-300 shrink-0" size={14} />}
                      </button>
                    );
                  })}
                </div>
                
                <button 
                  onClick={() => setShowIdentityPicker(false)}
                  className="w-full mt-6 bg-slate-900 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg shadow-slate-200"
                >
                  Selesai
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Item Detail Modal */}
        <AnimatePresence>
          {selectedItemDetail && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="bg-white rounded-[32px] w-full max-w-sm p-8 shadow-2xl border-4 border-slate-900 relative"
              >
                <button 
                  onClick={() => setSelectedItemDetail(null)}
                  className="absolute right-6 top-6 text-slate-300 hover:text-slate-900 transition-colors"
                >
                  <X size={24} />
                </button>

                <div className="mb-8">
                  <h3 className="text-xl font-black text-slate-900 leading-tight">
                    {activity.items.find(i => i.id === selectedItemDetail)?.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[10px] font-black text-emerald-600 px-2 py-0.5 bg-emerald-50 border border-emerald-100 rounded-full uppercase tracking-widest">
                      {formatCurrency(activity.items.find(i => i.id === selectedItemDetail)?.price || 0)}
                    </span>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      Dibagi {activity.items.find(i => i.id === selectedItemDetail)?.participants.length} Orang
                    </span>
                  </div>
                </div>

                <div className="space-y-3 mb-8">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-4">Dipesan Oleh:</p>
                  <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-2">
                    {activity.items.find(i => i.id === selectedItemDetail)?.participants.map(pId => {
                      const p = project.participants.find(part => part.id === pId);
                      if (!p) return null;
                      return (
                        <div key={pId} className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                          <div className="w-8 h-8 rounded-full overflow-hidden shrink-0">
                            <img src={p.avatar} alt={p.name} className="w-full h-full" />
                          </div>
                          <div>
                            <p className="text-[11px] font-black text-slate-900 leading-none">{p.name}</p>
                            {/* Removed redundant userName */}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tagihan Per Orang</span>
                  <span className="text-lg font-black text-emerald-600 tabular-nums">
                    {formatCurrency((activity.items.find(i => i.id === selectedItemDetail)?.price || 0) / (activity.items.find(i => i.id === selectedItemDetail)?.participants.length || 1))}
                  </span>
                </div>

                <button 
                  onClick={() => setSelectedItemDetail(null)}
                  className="w-full mt-8 bg-slate-900 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                >
                  Tutup
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Participant Detail Modal */}
        <AnimatePresence>
          {selectedParticipantDetail && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="bg-white rounded-[32px] w-full max-w-sm p-8 shadow-2xl border-4 border-slate-900 relative"
              >
                <button 
                  onClick={() => setSelectedParticipantDetail(null)}
                  className="absolute right-6 top-6 text-slate-300 hover:text-slate-900 transition-colors"
                >
                  <X size={24} />
                </button>

                <div className="flex items-center gap-4 mb-8">
                  <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-slate-100">
                    <img 
                      src={project.participants.find(p => p.id === selectedParticipantDetail)?.avatar} 
                      alt="" 
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    {isEditingParticipantName ? (
                      <input
                        type="text"
                        value={participantNameInput}
                        onChange={(e) => setParticipantNameInput(e.target.value)}
                        onBlur={() => handleUpdateParticipantName(selectedParticipantDetail!)}
                        onKeyDown={(e) => e.key === 'Enter' && handleUpdateParticipantName(selectedParticipantDetail!)}
                        autoFocus
                        className="text-xl font-black text-slate-900 leading-tight bg-slate-50 border border-emerald-500 rounded-lg px-2 py-0.5 outline-hidden"
                      />
                    ) : (
                      <h3 
                        onClick={() => {
                          if (isAdmin) {
                            setParticipantNameInput(project.participants.find(p => p.id === selectedParticipantDetail)?.name || '');
                            setIsEditingParticipantName(true);
                          }
                        }}
                        className={`text-xl font-black text-slate-900 leading-tight flex items-center gap-2 ${isAdmin ? 'cursor-text hover:text-emerald-700' : ''}`}
                      >
                        {project.participants.find(p => p.id === selectedParticipantDetail)?.name}
                        {isAdmin && <Edit2 size={14} className="text-emerald-500/50" />}
                      </h3>
                    )}
                    {/* Removed redundant userName */}
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Rincian Belanjaan</p>
                  </div>
                </div>

                <div className="space-y-4 mb-8">
                  {activity.items
                    .filter(item => item.participants.includes(selectedParticipantDetail!))
                    .map(item => (
                      <div key={item.id} className="flex justify-between items-start gap-4 pb-3 border-b border-slate-50 last:border-0">
                        <div>
                          <p className="text-[11px] font-black text-slate-800 leading-tight">
                            {item.name} {item.quantity > 1 && <span className="text-slate-400 font-bold ml-1">x{item.quantity}</span>}
                          </p>
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                            Total: {formatCurrency(item.price)} • Dibagi {item.participants.length} Orang
                          </p>
                        </div>
                        <p className="text-[11px] font-black text-emerald-600 tabular-nums">
                          {formatCurrency(item.price / item.participants.length)}
                        </p>
                      </div>
                    ))}
                  
                  {activity.items.filter(item => item.participants.includes(selectedParticipantDetail!)).length === 0 && (
                    <div className="py-8 text-center bg-slate-50 rounded-2xl">
                      <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Tidak ada belanjaan</p>
                    </div>
                  )}
                </div>

                <div className="pt-6 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Ditanggung</span>
                  <span className="text-lg font-black text-slate-900 tabular-nums">
                    {formatCurrency(calculations.shares[selectedParticipantDetail!])}
                  </span>
                </div>

                <button 
                  onClick={() => setSelectedParticipantDetail(null)}
                  className="w-full mt-8 bg-slate-900 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                >
                  Tutup Rincian
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Quick Copy Box */}
        <div 
          onClick={handleCopySummary}
          className="p-5 bg-slate-900 rounded-[28px] text-white mt-10 cursor-pointer hover:bg-slate-800 transition-all active:scale-[0.98] border border-white/5"
        >
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center">
                <Share2 size={12} strokeWidth={3} className="text-white" />
              </div>
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em]">Quick Copy Summary</span>
            </div>
            <span className="bg-emerald-500/20 text-emerald-400 text-[8px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest">Ready</span>
          </div>
          <div className="space-y-1 opacity-70">
            <p className="text-[11px] font-bold leading-relaxed line-clamp-2">
              {activity.title}: Total {formatCurrency(activity.totalAmount)}.
              {project.participants.map(p => ` ${p.name}: ${formatCurrency(Math.abs(calculations.shares[p.id]))}`).join(',')}
            </p>
            <p className="text-[9px] font-medium text-slate-400 italic">Ketuk untuk salin rincian lengkap ke WhatsApp</p>
          </div>
        </div>
      </div>

      {/* Proof Viewer Modal */}
      <AnimatePresence>
        {viewingProofUrl && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white rounded-[32px] w-full max-w-xl h-[80vh] overflow-hidden flex flex-col shadow-2xl relative"
            >
              <TransformWrapper
                initialScale={1}
                minScale={0.5}
                maxScale={8}
                centerOnInit
              >
                {({ zoomIn, zoomOut, resetTransform }) => (
                  <>
                    <div className="flex justify-between items-center p-5 border-b border-slate-100 bg-white z-10 shrink-0">
                      <div>
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Detail Gambar</h3>
                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tight">Cubit atau scroll untuk zoom, geser untuk navigasi</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => zoomOut()}
                          className="p-2 text-slate-400 hover:text-slate-900 transition-colors"
                        >
                          <ZoomOut size={18} />
                        </button>
                        <button 
                          onClick={() => zoomIn()}
                          className="p-2 text-slate-400 hover:text-slate-900 transition-colors"
                        >
                          <ZoomIn size={18} />
                        </button>
                        <button 
                          onClick={() => resetTransform()}
                          className="p-2 text-slate-400 hover:text-slate-900 transition-colors"
                          title="Reset"
                        >
                          <RotateCw size={18} />
                        </button>
                        <button 
                          onClick={() => { setViewingProofUrl(null); }} 
                          className="p-2 text-slate-400 hover:text-slate-900 transition-colors ml-2"
                        >
                          <X size={20} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="flex-1 bg-slate-100 flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing">
                      <TransformComponent
                        wrapperStyle={{ width: '100%', height: '100%' }}
                        contentStyle={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <img 
                          src={viewingProofUrl} 
                          alt="Bukti" 
                          className="max-w-full max-h-full object-contain shadow-lg" 
                        />
                      </TransformComponent>
                    </div>
                  </>
                )}
              </TransformWrapper>
              
              <div className="p-4 bg-slate-50 text-center shrink-0">
                 <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Gunakan dua jari di mobile atau drag mouse untuk menggeser</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Crop Modal */}
      <AnimatePresence>
        {showCropModal && imageToCrop && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-6 bg-slate-900/95 backdrop-blur-xl">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white w-full h-full md:h-auto md:max-w-3xl md:rounded-[40px] flex flex-col shadow-2xl relative overflow-hidden"
            >
              <div className="flex justify-between items-center p-6 border-b border-slate-100 z-10 bg-white/80 backdrop-blur-md sticky top-0">
                <div>
                  <h3 className="text-base font-black text-slate-900 uppercase tracking-widest">Sesuaikan Gambar</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Geser & Zoom untuk hasil terbaik</p>
                </div>
                <button 
                  onClick={() => setShowCropModal(false)} 
                  className="p-2 bg-slate-50 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-all"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="flex-1 relative bg-slate-950 min-h-[300px] md:min-h-[500px]">
                <Cropper
                  image={imageToCrop}
                  crop={crop}
                  zoom={zoom}
                  rotation={rotation}
                  aspect={9 / 16}
                  onCropChange={setCrop}
                  onRotationChange={setRotation}
                  onCropComplete={onCropComplete}
                  onZoomChange={setZoom}
                  showGrid={true}
                  classes={{
                    containerClassName: "transition-all duration-300",
                    cropAreaClassName: "border-2 border-emerald-500 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]",
                    gridClassName: "text-white/20"
                  }}
                />
              </div>

              <div className="p-5 md:p-8 bg-white border-t border-slate-100 space-y-4 md:space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tingkat Zoom</label>
                      <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{Math.round(zoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      value={zoom}
                      min={1}
                      max={3}
                      step={0.01}
                      aria-labelledby="Zoom"
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Rotasi</label>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{rotation}°</span>
                        <button 
                          onClick={() => setRotation((rotation + 90) % 360)}
                          className="p-1 text-slate-400 hover:text-blue-600 transition-colors"
                        >
                          <RotateCw size={14} />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      value={rotation}
                      min={0}
                      max={360}
                      step={1}
                      aria-labelledby="Rotation"
                      onChange={(e) => setRotation(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
                
                <div className="flex gap-3 md:gap-4 pt-1">
                  <button 
                    disabled={isProcessingImage}
                    onClick={() => {
                      setShowCropModal(false);
                      setImageToCrop(null);
                      if (receiptInputRef.current) receiptInputRef.current.value = '';
                      if (proofInputRef.current) proofInputRef.current.value = '';
                    }}
                    className="flex-1 px-4 py-3.5 md:px-6 md:py-5 bg-slate-100 text-slate-600 rounded-[16px] md:rounded-[20px] text-[10px] md:text-[11px] font-black uppercase tracking-widest active:scale-95 transition-all hover:bg-slate-200 disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button 
                    disabled={isProcessingImage}
                    onClick={handleApplyCrop}
                    className="flex-[2] px-4 py-3.5 md:px-6 md:py-5 bg-emerald-600 text-white rounded-[16px] md:rounded-[20px] text-[10px] md:text-[11px] font-black uppercase tracking-widest shadow-xl shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 hover:bg-emerald-700 disabled:bg-slate-400"
                  >
                    {isProcessingImage ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
                    {isProcessingImage ? 'MENYIMPAN...' : 'Simpan Foto'}
                  </button>
                </div>
                
                <div className="text-center">
                  <p className="text-[9px] font-bold text-slate-300 uppercase tracking-[0.2em]">Kualitas Gambar: High Definition</p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        accept="image/*" 
        className="hidden" 
      />
      <input 
        type="file" 
        ref={proofInputRef} 
        onChange={handleProofUpload} 
        accept="image/*" 
        className="hidden" 
      />
      <input 
        type="file" 
        ref={receiptInputRef} 
        onChange={handleReceiptUpload} 
        accept="image/*" 
        className="hidden" 
      />

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-[32px] p-8 w-full max-w-sm relative z-10 shadow-2xl overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-full -translate-y-12 translate-x-12 -z-10" />
            
            <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center text-red-600 mb-6">
              <Trash2 size={32} />
            </div>
            
            <h3 className="text-xl font-black text-slate-900 mb-2 leading-tight">Hapus Item?</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              Hapus pesanan <span className="font-bold text-slate-900">"{itemToDelete.name}"</span>? Ketuk "Hapus" untuk mengonfirmasi.
            </p>
            
            <div className="flex flex-col gap-3">
              <button 
                onClick={confirmRemoveItem}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-red-200 transition-all active:scale-95"
              >
                Hapus
              </button>
              <button 
                onClick={() => setItemToDelete(null)}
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
