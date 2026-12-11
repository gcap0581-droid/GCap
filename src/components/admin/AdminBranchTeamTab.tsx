import React, { useState, useEffect } from 'react';
import { Users, ShieldCheck, Plus, Lock, Key, Building2, UserCheck, Trash2, Edit3, Target, CheckCircle2, Clock, TrendingUp, MessageSquare, Send, BarChart3, Wallet } from 'lucide-react';
import { UserProfile, Language, StaffPermissions, BranchTarget } from '../../types';

interface AdminBranchTeamTabProps {
  currentUser: UserProfile;
  users: UserProfile[];
  language: Language;
  onSaveUser: (data: {
    userId?: string;
    name: string;
    loginId: string;
    phone: string;
    email: string;
    password?: string;
    role: 'BRANCH_ADMIN' | 'STAFF' | 'USER';
    status: 'ACTIVE' | 'BLOCKED';
    permissions: StaffPermissions;
    branchName?: string;
  }) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void> | void;
}

const TARGETS_STORAGE_KEY = 'gcap_branch_targets_v1';
const BROADCASTS_STORAGE_KEY = 'gcap_branch_broadcasts_v1';

export interface BranchBroadcastMessage {
  id: string;
  branchAdminId: string;
  branchName: string;
  messageText: string;
  isActive: boolean;
  updatedAt: string;
}

export const AdminBranchTeamTab: React.FC<AdminBranchTeamTabProps> = ({
  currentUser,
  users,
  language,
  onSaveUser,
  onDeleteUser,
}) => {
  const isHi = language === 'hi';
  const isSuperAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN' || currentUser.loginId === 'admin';
  const isBranchAdmin = currentUser.role === 'BRANCH_ADMIN';

  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserProfile | null>(null);

  // Target modal state
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [selectedBranchForTarget, setSelectedBranchForTarget] = useState<UserProfile | null>(null);
  const [targetPeriod, setTargetPeriod] = useState<'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY'>('MONTHLY');
  const [targetType, setTargetType] = useState<'INVESTMENT' | 'REGISTRATION' | 'COLLECTION'>('INVESTMENT');
  const [targetAmountInput, setTargetAmountInput] = useState('500000');

  const [targetsList, setTargetsList] = useState<BranchTarget[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(TARGETS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Branch Broadcasts state
  const [broadcastsList, setBroadcastsList] = useState<BranchBroadcastMessage[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(BROADCASTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [branchNoticeInput, setBranchNoticeInput] = useState(() => {
    const found = broadcastsList.find(b => b.branchAdminId === currentUser.id);
    return found ? found.messageText : '';
  });

  useEffect(() => {
    try {
      localStorage.setItem(TARGETS_STORAGE_KEY, JSON.stringify(targetsList));
    } catch {}
  }, [targetsList]);

  useEffect(() => {
    try {
      localStorage.setItem(BROADCASTS_STORAGE_KEY, JSON.stringify(broadcastsList));
    } catch {}
  }, [broadcastsList]);

  const [name, setName] = useState('');
  const [loginId, setLoginId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [branchName, setBranchName] = useState('');
  const [designation, setDesignation] = useState<'BRANCH_ADMIN' | 'RECEPTIONIST' | 'ACCOUNTANT' | 'COMPUTER_ASSISTANT' | 'FIELD_OFFICER'>('RECEPTIONIST');
  
  const [perms, setPerms] = useState<StaffPermissions>({
    manageUsers: true,
    manageWallet: false,
    manageTransactions: true,
    manageSchemes: false,
    manageTreasury: false,
    manageBroadcast: true,
    manageDeductions: false,
  });

  const branchAdmins = users.filter((u) => u.role === 'BRANCH_ADMIN');
  const officeStaff = users.filter((u) => u.role === 'STAFF');

  const handleOpenCreate = (targetRole: 'BRANCH_ADMIN' | 'STAFF') => {
    setEditTarget(null);
    setName('');
    setLoginId(`branch_${Math.floor(1000 + Math.random() * 9000)}`);
    setPhone('+91 ');
    setEmail('');
    setPassword('123456');
    setBranchName(isBranchAdmin ? (currentUser.branchName || 'Main Branch') : 'Sasaram Main Branch');
    setDesignation(targetRole === 'BRANCH_ADMIN' ? 'BRANCH_ADMIN' : 'RECEPTIONIST');
    setPerms({
      manageUsers: true,
      manageWallet: targetRole === 'BRANCH_ADMIN',
      manageTransactions: true,
      manageSchemes: false,
      manageTreasury: false,
      manageBroadcast: true,
      manageDeductions: false,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (user: UserProfile) => {
    setEditTarget(user);
    setName(user.name);
    setLoginId(user.loginId);
    setPhone(user.phone);
    setEmail(user.email || '');
    setPassword(user.password || '123456');
    setBranchName(user.branchName || 'Main Branch');
    setDesignation((user.permissions?.designation as any) || (user.role === 'BRANCH_ADMIN' ? 'BRANCH_ADMIN' : 'RECEPTIONIST'));
    setPerms(user.permissions || {
      manageUsers: true,
      manageWallet: false,
      manageTransactions: true,
      manageSchemes: false,
      manageTreasury: false,
      manageBroadcast: true,
      manageDeductions: false,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRole = designation === 'BRANCH_ADMIN' ? 'BRANCH_ADMIN' : 'STAFF';
    await onSaveUser({
      userId: editTarget ? editTarget.id : undefined,
      name,
      loginId,
      phone,
      email: email || `${loginId}@gcap.branch`,
      password,
      role: targetRole,
      status: 'ACTIVE',
      branchName,
      permissions: {
        ...perms,
        designation,
      },
    });
    setModalOpen(false);
  };

  const handleAssignTargetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranchForTarget) return;

    const amt = Number(targetAmountInput) || 0;
    const now = Date.now();
    const daysOffset = targetPeriod === 'WEEKLY' ? 7 : targetPeriod === 'MONTHLY' ? 30 : targetPeriod === 'QUARTERLY' ? 90 : 365;
    const dueDate = new Date(now + daysOffset * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const newTarget: BranchTarget = {
      id: `target-${Date.now()}`,
      branchAdminId: selectedBranchForTarget.id,
      branchName: selectedBranchForTarget.branchName || selectedBranchForTarget.name,
      period: targetPeriod,
      targetType,
      targetAmount: amt,
      achievedAmount: 0,
      startDate: new Date().toISOString().split('T')[0],
      dueDate,
      status: 'IN_PROGRESS',
      assignedBy: currentUser.name || 'Super Admin',
      createdAt: new Date().toISOString(),
    };

    setTargetsList((prev) => [newTarget, ...prev]);
    setTargetModalOpen(false);
  };

  const handleDeleteTarget = (targetId: string) => {
    setTargetsList((prev) => prev.filter((t) => t.id !== targetId));
  };

  const handleSaveBranchBroadcast = (branchId: string, branchNameStr: string, text: string) => {
    setBroadcastsList((prev) => {
      const filtered = prev.filter(b => b.branchAdminId !== branchId);
      if (!text.trim()) return filtered;
      const newMsg: BranchBroadcastMessage = {
        id: `bc-${Date.now()}`,
        branchAdminId: branchId,
        branchName: branchNameStr,
        messageText: text,
        isActive: true,
        updatedAt: new Date().toISOString(),
      };
      return [newMsg, ...filtered];
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900/90 border border-slate-800 p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Building2 className="w-6 h-6 text-amber-400" />
            <h2 className="text-lg font-black text-white">
              {isHi ? '🏢 सुपर एडमिन: टीम, बिजनेस एनालिटिक्स एवं शाखा प्रबंधन' : '🏢 Super Admin: Team, Business Analytics & Branch Management'}
            </h2>
          </div>
          <p className="text-xs text-slate-300">
            {isSuperAdmin
              ? (isHi ? 'सुपर एडमिन: अपनी पूरी टीम (शाखा एडमिन और स्टाफ) के सदस्य, उनका बिजनेस वॉल्यूम और परफॉर्मेंस देखें व एडिट करें।' : 'Super Admin: Inspect your entire team, branch-wise business volume, and manage credentials instantly.')
              : (isHi ? 'शाखा एडमिन: अपनी शाखा का प्रबंधन और लक्ष्य ट्रैक करें।' : 'Branch Admin: Manage your branch operations and targets.')}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isSuperAdmin && (
            <button
              onClick={() => handleOpenCreate('BRANCH_ADMIN')}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isHi ? '+ नया शाखा एडमिन बनाएं' : '+ Create Branch Admin'}</span>
            </button>
          )}

          {(isSuperAdmin || isBranchAdmin) && (
            <button
              onClick={() => handleOpenCreate('STAFF')}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isHi ? '+ ऑफिस स्टाफ जोड़ें' : '+ Add Office Staff'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Super Admin Team & Business Analytics Overview */}
      {isSuperAdmin && (
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-amber-300 uppercase tracking-wider flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <span>{isHi ? '📊 टीम बिजनेस एनालिटिक्स एवं प्रदर्शन (Team Business Analytics)' : '📊 Team Business Volume & Performance'}</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {branchAdmins.length === 0 ? (
              <div className="col-span-full p-6 text-center bg-slate-900/60 border border-slate-800 rounded-2xl text-slate-400 text-xs">
                {isHi ? 'कोई शाखा एडमिन नहीं है।' : 'No branch admins.'}
              </div>
            ) : (
              branchAdmins.map((ba) => {
                // Compute simulated or mock business volume for branch
                const branchNameMatch = ba.branchName || ba.name;
                const branchUsersCount = users.filter(u => u.role === 'USER').length;
                const simulatedBranchVolume = (ba.id.charCodeAt(3) || 5) * 45000 + 150000;
                const assignedTargets = targetsList.filter(t => t.branchAdminId === ba.id);

                return (
                  <div key={ba.id} className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 space-y-3 shadow-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                        {ba.branchName || 'BRANCH'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setSelectedBranchForTarget(ba);
                            setTargetModalOpen(true);
                          }}
                          className="px-2 py-1 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold hover:bg-amber-500/30 cursor-pointer"
                        >
                          🎯 {isHi ? 'लक्ष्य दें' : 'Target'}
                        </button>
                        <button onClick={() => handleOpenEdit(ba)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => onDeleteUser(ba.id)} className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-white">{ba.name}</h4>
                      <p className="text-xs text-slate-400">ID: <strong className="text-cyan-300 font-mono">{ba.loginId}</strong> | Pass: <strong className="text-emerald-400 font-mono">{ba.password || '••••••'}</strong></p>
                    </div>

                    {/* Business Volume Card */}
                    <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5 text-xs font-mono">
                      <div className="flex justify-between text-slate-400">
                        <span>{isHi ? 'कुल बिजनेस वॉल्यूम:' : 'Business Vol:'}</span>
                        <strong className="text-emerald-400">₹{simulatedBranchVolume.toLocaleString('en-IN')}</strong>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>{isHi ? 'पंजीकृत निवेशक:' : 'Branch Investors:'}</span>
                        <strong className="text-cyan-300">{Math.max(5, Math.floor(branchUsersCount / Math.max(1, branchAdmins.length)))}</strong>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span>{isHi ? 'सक्रिय लक्ष्य:' : 'Active Targets:'}</span>
                        <strong className="text-amber-300">{assignedTargets.length}</strong>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Branch Admin Broadcasting Notice Section */}
      {isBranchAdmin && (
        <div className="bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-5 space-y-3 shadow-xl">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm font-extrabold text-white">
              {isHi ? `📢 मेरी शाखा (${currentUser.branchName || 'Main Branch'}) का लाइव ब्रॉडकास्ट संदेश` : `📢 Branch Broadcast Notice for ${currentUser.branchName || 'Main Branch'}`}
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            {isHi ? 'आपकी शाखा से पंजीकृत सभी निवेशकों के डैशबोर्ड पर यह संदेश लाइव दिखेगा।' : 'This notice will appear live on the dashboards of all investors registered under your branch.'}
          </p>

          <div className="space-y-2">
            <textarea
              rows={3}
              value={branchNoticeInput}
              onChange={(e) => setBranchNoticeInput(e.target.value)}
              placeholder={isHi ? 'यहाँ अपनी शाखा का मुख्य नोटिस या ब्रॉडकास्ट मैसेज लिखें...' : 'Type branch notice or broadcast message here...'}
              className="w-full p-3 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <div className="flex justify-end">
              <button
                onClick={() => {
                  handleSaveBranchBroadcast(currentUser.id, currentUser.branchName || 'Main Branch', branchNoticeInput);
                  alert(isHi ? 'शाखा ब्रॉडकास्ट संदेश सफलतापूर्वक अपडेट हो गया!' : 'Branch broadcast message updated successfully!');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isHi ? 'ब्रॉडकास्ट लाइव करें' : 'Publish Broadcast'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Inspection of All Branch Broadcasts */}
      {isSuperAdmin && (
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-cyan-300 uppercase tracking-wider flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-cyan-400" />
            <span>{isHi ? '🔍 सभी शाखाओं के ब्रॉडकास्ट संदेश (सुपर एडमिन मॉनिटर)' : '🔍 All Branch Broadcast Messages (Super Admin Inspection)'}</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {branchAdmins.length === 0 ? (
              <div className="col-span-full p-6 text-center bg-slate-900/60 border border-slate-800 rounded-2xl text-slate-400 text-xs">
                {isHi ? 'कोई शाखा एडमिन नहीं है।' : 'No branch admins.'}
              </div>
            ) : (
              branchAdmins.map((ba) => {
                const existingBc = broadcastsList.find(b => b.branchAdminId === ba.id);
                return (
                  <div key={ba.id} className="bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-4 space-y-3 shadow-xl">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white">{ba.branchName || 'Branch'} ({ba.name})</h4>
                        <span className="text-[10px] text-cyan-400 font-mono">ID: {ba.loginId}</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${existingBc ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-slate-800 text-slate-400'}`}>
                        {existingBc ? (isHi ? 'सक्रिय' : 'ACTIVE') : (isHi ? 'संदेश नहीं' : 'NO NOTICE')}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        defaultValue={existingBc ? existingBc.messageText : ''}
                        onBlur={(e) => handleSaveBranchBroadcast(ba.id, ba.branchName || 'Branch', e.target.value)}
                        placeholder={isHi ? 'यहाँ क्लिक करके इस शाखा का संदेश एडिट करें...' : 'Click here to edit this branch notice...'}
                        className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-cyan-400"
                      />
                      <div className="text-[10px] text-slate-500 italic">
                        {isHi ? '💡 बाहर क्लिक करते ही सुपर एडमिन द्वारा यह संदेश तुरंत अपडेट हो जाएगा।' : '💡 Changes save automatically on blur.'}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Targets & Progress Tracking Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-amber-300 uppercase tracking-wider flex items-center gap-2">
            <Target className="w-4 h-4 text-amber-400" />
            <span>{isHi ? '🎯 शाखा लक्ष्य एवं प्रगति (Branch Targets & Progress)' : '🎯 Branch Targets & Live Progress'}</span>
          </h3>
          <span className="text-xs font-mono text-slate-400">
            {isHi ? `कुल सक्रिय लक्ष्य: ${targetsList.length}` : `Active Targets: ${targetsList.length}`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {targetsList.length === 0 ? (
            <div className="col-span-full p-6 text-center bg-slate-900/60 border border-slate-800 rounded-2xl text-slate-400 text-xs">
              {isHi ? 'कोई लक्ष्य (Target) अभी तक नहीं दिया गया है।' : 'No targets assigned yet.'}
            </div>
          ) : (
            targetsList.map((t) => {
              const pct = Math.min(100, Math.round((t.achievedAmount / t.targetAmount) * 100));
              const remaining = Math.max(0, t.targetAmount - t.achievedAmount);
              return (
                <div key={t.id} className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4 space-y-3 shadow-xl relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30 uppercase">
                      {t.period} • {t.targetType}
                    </span>
                    {isSuperAdmin && (
                      <button onClick={() => handleDeleteTarget(t.id)} className="text-rose-400 hover:text-rose-300 text-xs font-bold">
                        ✕
                      </button>
                    )}
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-white">{t.branchName}</h4>
                    <p className="text-[11px] text-slate-400">
                      {isHi ? `अधिष्ठाता: ${t.assignedBy} • डेडलाइन: ${t.dueDate}` : `By: ${t.assignedBy} • Due: ${t.dueDate}`}
                    </p>
                  </div>

                  {/* Progress Bar & Stats */}
                  <div className="space-y-1.5 bg-slate-950 p-3 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-slate-400">{isHi ? 'पूरा हुआ:' : 'Achieved:'} <strong className="text-emerald-400">₹{t.achievedAmount.toLocaleString('en-IN')}</strong></span>
                      <span className="text-amber-400 font-bold">{pct}%</span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="flex justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-900">
                      <span>{isHi ? 'लक्ष्य:' : 'Target:'} ₹{t.targetAmount.toLocaleString('en-IN')}</span>
                      <span className="text-rose-300">{isHi ? 'शेष:' : 'Remaining:'} ₹{remaining.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Office Management Staff Section */}
      <div className="space-y-3">
        <h3 className="text-sm font-extrabold text-emerald-300 uppercase tracking-wider flex items-center gap-2">
          <Users className="w-4 h-4 text-emerald-400" />
          <span>{isHi ? `ऑफिस मैनेजमेंट टीम / स्टाफ (${officeStaff.length})` : `Office Management Team / Staff (${officeStaff.length})`}</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {officeStaff.length === 0 ? (
            <div className="col-span-full p-6 text-center bg-slate-900/60 border border-slate-800 rounded-2xl text-slate-400 text-xs">
              {isHi ? 'कोई ऑफिस स्टाफ सदस्य नहीं जोड़ा गया है।' : 'No office staff added yet.'}
            </div>
          ) : (
            officeStaff.map((staff) => (
              <div key={staff.id} className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-4 space-y-3 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 uppercase">
                    {staff.permissions?.designation || 'STAFF'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleOpenEdit(staff)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => onDeleteUser(staff.id)} className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-white">{staff.name}</h4>
                  <p className="text-xs text-slate-400">{staff.branchName || 'Office Staff'}</p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono space-y-1 text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500">ID:</span>
                    <strong className="text-emerald-300">{staff.loginId}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Password:</span>
                    <strong className="text-emerald-400">{staff.password || '••••••'}</strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Target Assignment Modal */}
      {targetModalOpen && selectedBranchForTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 overflow-y-auto">
          <div className="bg-slate-900 border border-amber-500/40 w-full max-w-md rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Target className="w-5 h-5 text-amber-400" />
                <span>{isHi ? `लक्ष्य (Target) दें: ${selectedBranchForTarget.name}` : `Assign Target: ${selectedBranchForTarget.name}`}</span>
              </h3>
              <button onClick={() => setTargetModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleAssignTargetSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{isHi ? 'अवधि (Period)' : 'Period'}</label>
                <select
                  value={targetPeriod}
                  onChange={(e) => setTargetPeriod(e.target.value as any)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                >
                  <option value="WEEKLY">{isHi ? 'साप्ताहिक (Weekly)' : 'Weekly'}</option>
                  <option value="MONTHLY">{isHi ? 'मासिक (Monthly)' : 'Monthly'}</option>
                  <option value="QUARTERLY">{isHi ? 'त्रैमासिक (Quarterly)' : 'Quarterly'}</option>
                  <option value="YEARLY">{isHi ? 'वार्षिक (Yearly)' : 'Yearly'}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{isHi ? 'लक्ष्य का प्रकार (Target Type)' : 'Target Type'}</label>
                <select
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as any)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                >
                  <option value="INVESTMENT">{isHi ? 'कुल निवेश राशि (Investment Amount)' : 'Investment Amount'}</option>
                  <option value="REGISTRATION">{isHi ? 'नये यूज़र रजिस्ट्रेशन (New Registrations)' : 'New Registrations'}</option>
                  <option value="COLLECTION">{isHi ? 'कुल कलेक्शन (Total Collection)' : 'Total Collection'}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{isHi ? 'लक्ष्य राशि / संख्या (Target Amount/Count)' : 'Target Amount/Count'}</label>
                <input
                  type="number"
                  required
                  value={targetAmountInput}
                  onChange={(e) => setTargetAmountInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs font-mono text-amber-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setTargetModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  {isHi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 text-xs font-black shadow-lg cursor-pointer"
                >
                  {isHi ? 'लक्ष्य जारी करें (Assign)' : 'Assign Target'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal for Create/Edit Branch Admin or Staff */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 overflow-y-auto">
          <div className="bg-slate-900 border border-amber-500/40 w-full max-w-lg rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto max-h-[92vh] overflow-y-auto pb-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Key className="w-5 h-5 text-amber-400" />
                <span>
                  {editTarget
                    ? (isHi ? 'खाता विवरण संपादित करें' : 'Edit Account Details')
                    : (designation === 'BRANCH_ADMIN' ? (isHi ? 'नया शाखा एडमिन बनाएं' : 'Create Branch Admin') : (isHi ? 'नया ऑफिस स्टाफ जोड़ें' : 'Add Office Staff'))}
                </span>
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">{isHi ? 'पद / भूमिका (Designation)' : 'Designation / Role'}</label>
                <select
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value as any)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {isSuperAdmin && <option value="BRANCH_ADMIN">🏢 Branch Admin (शाखा एडमिन)</option>}
                  <option value="RECEPTIONIST">🙋‍♀️ Receptionist (रिसेप्शनिस्ट)</option>
                  <option value="ACCOUNTANT">📊 Accountant (अकाउंटेंट)</option>
                  <option value="COMPUTER_ASSISTANT">💻 Computer Assistant (कंप्यूटर असिस्टेंट)</option>
                  <option value="FIELD_OFFICER">🤝 Field Officer (फील्ड ऑफिसर)</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">{isHi ? 'पूरा नाम (Name)' : 'Full Name'}</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isHi ? 'कर्मचारी का नाम' : 'Staff Name'}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">{isHi ? 'शाखा का नाम (Branch Name)' : 'Branch Name'}</label>
                  <input
                    type="text"
                    required
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="Sasaram Branch"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">{isHi ? 'लॉगिन आईडी (Login ID)' : 'Login ID'}</label>
                  <input
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="branch_admin_01"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs font-mono text-cyan-300"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">{isHi ? 'पासवर्ड (Password)' : 'Password'}</label>
                  <input
                    type="text"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="123456"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs font-mono text-emerald-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">{isHi ? 'मोबाइल नंबर (Phone)' : 'Phone Number'}</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">{isHi ? 'ईमेल (Email)' : 'Email'}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@gcap.com"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="text-xs font-extrabold text-amber-400 uppercase tracking-wider">
                  {isHi ? 'अनुमतियां तय करें (Permissions)' : 'Assign Permissions'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {[
                    { key: 'manageUsers', label: isHi ? '👥 यूज़र मैनेजमेंट (प्रोफाइल/KYC)' : 'Manage Users' },
                    { key: 'manageWallet', label: isHi ? '💰 वॉलेट बैलेंस (जोड़ना/काटना)' : 'Manage Wallet' },
                    { key: 'manageTransactions', label: isHi ? '📥 लेन-देन अप्रूवल (डिपॉजिट/निकासी)' : 'Transactions Approval' },
                    { key: 'manageSchemes', label: isHi ? '📈 निवेश प्लान्स (641D/RD/FD)' : 'Schemes & Plans' },
                    { key: 'manageTreasury', label: isHi ? '🏛️ ट्रेजरी (कंपनी खजाना)' : 'Treasury Reserves' },
                    { key: 'manageBroadcast', label: isHi ? '📢 ब्रॉडकास्ट (अलर्ट/मैसेज)' : 'Broadcast Messages' },
                    { key: 'manageDeductions', label: isHi ? '🛡️ कटौतियां व TDS ऑडिट' : 'Deductions & TDS' },
                    { key: 'manageTally', label: isHi ? '📊 टैली प्राइम ERP लेजर' : 'TallyPrime ERP Ledger' },
                    { key: 'manageCertificates', label: isHi ? '📜 प्रमाण पत्र जारी करना' : 'Issue Certificates' },
                    { key: 'manageTargets', label: isHi ? '🎯 शाखा लक्ष्य (Targets)' : 'Branch Targets' },
                    { key: 'manageOfficeTeam', label: isHi ? '👥 ऑफिस टीम मैनेजमेंट' : 'Office Team Management' },
                  ].map((p) => (
                    <label key={p.key} className="flex items-center gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800 cursor-pointer hover:border-amber-500/40 transition-all">
                      <input
                        type="checkbox"
                        checked={Boolean((perms as any)[p.key])}
                        onChange={(e) => setPerms({ ...perms, [p.key]: e.target.checked })}
                        className="rounded border-slate-700 text-amber-500 focus:ring-0 w-4 h-4"
                      />
                      <span className="text-slate-200 font-semibold">{p.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  {isHi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 text-xs font-black shadow-lg cursor-pointer"
                >
                  {isHi ? 'सुरक्षित करें (Save)' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
