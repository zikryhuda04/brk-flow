import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  Zap, 
  RotateCcw, 
  ChevronDown, 
  Receipt, 
  FileQuestion, 
  AlertCircle, 
  Lock, 
  Unlock, 
  KeyRound, 
  PlusCircle, 
  Edit, 
  Trash2, 
  Save, 
  Bell, 
  Check, 
  X, 
  Send, 
  LogOut, 
  ShieldCheck, 
  Hourglass, 
  AlertTriangle,
  FolderPlus,
  Users,
  UserPlus,
  Sparkles
} from 'lucide-react';

const API_BASE = `http://${window.location.hostname}/SIRPO/api.php`;

const DEFAULT_USERS = [
  { id: '1', name: 'Admin Operasional KP', nip: 'ADM-2026-001', username: 'admin', password: 'admin123', role: 'Admin' },
  { id: '2', name: 'Ahmad Fauzi (PIC Pelimpahan)', nip: '199801202601', username: 'pic_ahmad', password: 'pic123', role: 'PIC' }
];

const DEFAULT_WORKFLOW = {
  pln_H0: [
    { id: 1, title: "1. Tarik Mutasi Cut-Off Core Banking", role: "Maker", desc: "Mengecek total mutasi kredit rekening Escrow PLN sesi berjalan.", details: ["Login Core Banking menu Inquiry Escrow PLN.", "Pilih cut-off sesi (11:30 / 15:30 WIB).", "Download mutasi kredit transaksi berhasil."] },
    { id: 2, title: "2. Input Form Pelimpahan H-0", role: "Maker", desc: "Membuat nota permohonan pelimpahan dana termin berjalan.", details: ["Siapkan nomor batch rekon dan rekening tujuan PLN.", "Lampirkan summary hasil tarikan cut-off.", "Kirim berkas ke Section Head (Checker)."] },
    { id: 3, title: "3. Verifikasi Saldo & Berkas", role: "Checker", desc: "Pemeriksaan kesesuaian saldo escrow dengan formulir pelimpahan.", details: ["Cross-check saldo realtime rekening escrow.", "Pastikan tidak ada data duplikasi.", "Setujui untuk diteruskan ke Signer."] },
    { id: 4, title: "4. Otorisasi Pemindahan Dana", role: "Signer", desc: "Otorisasi eksekusi pemindahbukuan ke rekening PLN.", details: ["Review nota dan lembar verifikasi.", "Berikan otorisasi tanda tangan digital.", "Rilis approval di Core Banking/RTGS."] },
    { id: 5, title: "5. Eksekusi Overbooking & Posting GL", role: "Maker", desc: "Penyelesaian jurnal pemindahbukuan dan pencetakan bukti.", details: ["Debit Rekening Escrow PLN Sentral.", "Kredit Rekening Giro PLN.", "Arsipkan bukti transaksi."] }
  ],
  pln_H1: [
    { id: 1, title: "1. Unduh File Rekon Portal PLN", role: "Maker", desc: "Menarik data settlement transaksi H-1 dari portal PLN.", details: ["Login ke portal settlement PLN.", "Download file rekon final kemarin.", "Ekstrak rekap transaksi."] },
    { id: 2, title: "2. Rekonsiliasi & Hitung Net Pelimpahan", role: "Maker", desc: "Gross Transaksi dikurangi porsi Fee/Margin Bank BRK.", details: ["Cocokkan gross file rekon dengan mutasi GL.", "Hitung hak Fee Sharing Bank.", "Tetapkan nilai transfer bersih ke PLN."] },
    { id: 3, title: "3. Validasi & Approval Rekonsiliasi", role: "Checker", desc: "Memastikan angka rekon klop 100% tanpa selisih.", details: ["Validasi lembar kerja rekon.", "Pastikan sisa saldo H-0 klop.", "Teruskan ke Signer."] },
    { id: 4, title: "4. Otorisasi Final Pelimpahan", role: "Signer", desc: "Persetujuan pemindahan sisa dana tagihan ke PLN.", details: ["Review rekon final.", "Otorisasi pelepasan dana final.", "Disposisi ke Pembukuan GL."] },
    { id: 5, title: "5. Jurnal Pengakuan Fee & Tutup Buku", role: "Maker", desc: "Posting porsi Fee Bank ke Pendapatan Operasional.", details: ["Debit Escrow PLN sebesar net pelimpahan.", "Kredit Giro PLN.", "Kredit Pos Pendapatan Fee Bank BRK."] }
  ],
  klaim_pln: [
    { id: 1, title: "1. Penerimaan Tiket Komplain Cabang", role: "Maker", desc: "Menerima laporan token listrik gantung/tidak keluar.", details: ["Cek no. referensi core banking.", "Catat ID Pelanggan PLN.", "Cek mutasi debit rekening nasabah."] },
    { id: 2, title: "2. Investigasi Log ke Portal PLN", role: "Maker", desc: "Pengecekan respon transaksi di agregator PLN.", details: ["Cek status respon (Sukses/Gagal).", "Jika Sukses: Ambil 20 digit token listrik.", "Jika Gagal: Buat tiket Reversal GL."] },
    { id: 3, title: "3. Verifikasi Tindakan Checker", role: "Checker", desc: "Validasi Push Token atau persetujuan Reversal Saldo.", details: ["Pastikan saldo rekening perantara sesuai.", "Approve perintah reversal/token."] },
    { id: 4, title: "4. Eksekusi & Closing Tiket", role: "Signer / Maker", desc: "Kirim token ke nasabah atau reversal saldo tabungan.", details: ["Posting jurnal pengembalian dana.", "Kirim notifikasi penyelesaian ke cabang."] }
  ]
};

const DEFAULT_SUBMENUS = [
  { id: 'pln', title: 'Pelimpahan PLN', parent: 'pelimpahan', icon: 'Zap' },
  { id: 'klaim_pln', title: 'Klaim Transaksi PLN', parent: 'klaim', icon: 'AlertCircle' }
];

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = sessionStorage.getItem('brk_currentUser');
    return saved ? JSON.parse(saved) : null;
  });

  const [usersList, setUsersList] = useState(() => {
    const saved = localStorage.getItem('brk_users_list');
    return saved ? JSON.parse(saved) : DEFAULT_USERS;
  });

  const [loginForm, setLoginForm] = useState({ username: '', password: '', role: 'PIC' });
  const [loginError, setLoginError] = useState('');

  const [openMenu, setOpenMenu] = useState('pelimpahan');
  const [activeSubMenuId, setActiveSubMenuId] = useState('pln');
  const [selectedFlow, setSelectedFlow] = useState('H0');
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [subMenus, setSubMenus] = useState(() => {
    const saved = localStorage.getItem('brk_submenus');
    return saved ? JSON.parse(saved) : DEFAULT_SUBMENUS;
  });

  const [workflowData, setWorkflowData] = useState(() => {
    const saved = localStorage.getItem('brk_workflow_data');
    return saved ? JSON.parse(saved) : DEFAULT_WORKFLOW;
  });

  const [permissionRequest, setPermissionRequest] = useState(() => {
    const saved = localStorage.getItem('brk_permission_request');
    return saved ? JSON.parse(saved) : { 
      status: 'none', 
      actionType: 'edit_workflow', 
      targetModuleId: 'pln', 
      targetModuleTitle: 'Pelimpahan PLN',
      newSubmenuParent: 'pelimpahan',
      newSubmenuName: '',
      picName: '', 
      picNip: '', 
      picNik: '', 
      note: '', 
      timestamp: '' 
    };
  });

  const syncToServer = async (payload) => {
    try {
      await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      // Fallback
    }
  };

  const fetchDataFromServer = useCallback(async () => {
    try {
      const res = await fetch(API_BASE);
      if (res.ok) {
        const data = await res.json();
        if (data.users && data.users.length > 0) {
          setUsersList(data.users);
          localStorage.setItem('brk_users_list', JSON.stringify(data.users));
        }
        if (data.subMenus && data.subMenus.length > 0) {
          setSubMenus(data.subMenus);
          localStorage.setItem('brk_submenus', JSON.stringify(data.subMenus));
        }
        if (data.workflowData && Object.keys(data.workflowData).length > 0) {
          setWorkflowData(data.workflowData);
          localStorage.setItem('brk_workflow_data', JSON.stringify(data.workflowData));
        }
        if (data.permissionRequest) {
          setPermissionRequest(data.permissionRequest);
          localStorage.setItem('brk_permission_request', JSON.stringify(data.permissionRequest));
        }
      }
    } catch (e) {
      // Offline fallback
    }
  }, []);

  useEffect(() => {
    fetchDataFromServer();
    const interval = setInterval(fetchDataFromServer, 2500);
    return () => clearInterval(interval);
  }, [fetchDataFromServer]);

  // INACTIVITY AUTO-LOCK 3 MENIT
  const INACTIVITY_LIMIT = 180;
  const [remainingTime, setRemainingTime] = useState(INACTIVITY_LIMIT);
  const timerRef = useRef(null);
  const [timeoutAlertModal, setTimeoutAlertModal] = useState(false);

  const handleEditTimeout = useCallback(() => {
    const revoked = { 
      status: 'none', 
      actionType: 'edit_workflow', 
      targetModuleId: '', 
      targetModuleTitle: '', 
      newSubmenuParent: 'pelimpahan', 
      newSubmenuName: '', 
      picName: '', 
      picNip: '', 
      picNik: '', 
      note: '', 
      timestamp: '' 
    };
    setPermissionRequest(revoked);
    localStorage.setItem('brk_permission_request', JSON.stringify(revoked));
    syncToServer({ permissionRequest: revoked });
    setShowEditModal(false);
    setShowAddSubMenuModal(false);
    setTimeoutAlertModal(true);
  }, []);

  const resetInactivityTimer = useCallback(() => {
    setRemainingTime(INACTIVITY_LIMIT);
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'PIC' && permissionRequest.status === 'approved' && permissionRequest.picNip === currentUser.nip) {
      const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
      const handleUserActivity = () => resetInactivityTimer();
      events.forEach((event) => window.addEventListener(event, handleUserActivity));

      timerRef.current = setInterval(() => {
        setRemainingTime((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            handleEditTimeout();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
        events.forEach((event) => window.removeEventListener(event, handleUserActivity));
      };
    }
  }, [currentUser, permissionRequest.status, permissionRequest.picNip, handleEditTimeout, resetInactivityTimer]);

  const [picReasonModal, setPicReasonModal] = useState(false);
  const [selectedTargetKey, setSelectedTargetKey] = useState('edit:pln');
  const [inputNik, setInputNik] = useState('');
  const [inputReason, setInputReason] = useState('');
  const [inputNewMenuTitle, setInputNewMenuTitle] = useState('');
  const [inputNewMenuParent, setInputNewMenuParent] = useState('pelimpahan');

  const [showAdminNotifDropdown, setShowAdminNotifDropdown] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddSubMenuModal, setShowAddSubMenuModal] = useState(false);
  const [showUserManagementModal, setShowUserManagementModal] = useState(false);

  const [newUserForm, setNewUserForm] = useState({ name: '', nip: '', username: '', password: '', role: 'PIC' });
  const [newSubMenuTitle, setNewSubMenuTitle] = useState('');
  const [newSubMenuParent, setNewSubMenuParent] = useState('pelimpahan');
  const [editingNode, setEditingNode] = useState(null);

  const activeKey = activeSubMenuId === 'pln' ? `pln_${selectedFlow}` : activeSubMenuId;
  const currentFlowSteps = workflowData[activeKey] || DEFAULT_WORKFLOW[activeKey] || [
    { id: 1, title: "Langkah Inisiasi Operasional", role: "Maker", desc: "Inisiasi tugas alur kerja.", details: ["Buka menu sistem terkait.", "Lakukan input data."] }
  ];
  const currentStep = currentFlowSteps[activeStepIndex] || currentFlowSteps[0];
  const currentActiveMenuObj = subMenus.find(m => m.id === activeSubMenuId) || subMenus[0];

  const isCurrentModuleApprovedForPic = currentUser?.role === 'PIC' && 
                                       permissionRequest.status === 'approved' && 
                                       permissionRequest.targetModuleId === activeSubMenuId &&
                                       permissionRequest.picNip === currentUser?.nip;

  const canEditCurrentWorkflow = currentUser?.role === 'Admin' || isCurrentModuleApprovedForPic;

  // Handler Transisi Ganti Tahap yang Halus
  const handleStepChange = (newIndex) => {
    setIsTransitioning(true);
    setTimeout(() => {
      setActiveStepIndex(newIndex);
      setIsTransitioning(false);
    }, 150);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');

    const matchedUser = usersList.find(
      u => u.username === loginForm.username && u.password === loginForm.password && u.role === loginForm.role
    );

    if (matchedUser) {
      setCurrentUser(matchedUser);
      sessionStorage.setItem('brk_currentUser', JSON.stringify(matchedUser));
      setLoginForm({ username: '', password: '', role: 'PIC' });
    } else {
      setLoginError('Username atau Password salah! Pastikan akun telah didaftarkan oleh Admin.');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('brk_currentUser');
  };

  const handleCreateUserByAdmin = (e) => {
    e.preventDefault();
    if (!newUserForm.name || !newUserForm.nip || !newUserForm.username || !newUserForm.password) {
      alert('Mohon isi semua data akun pengguna.');
      return;
    }

    if (usersList.some(u => u.username.toLowerCase() === newUserForm.username.toLowerCase())) {
      alert('Username sudah digunakan oleh pegawai lain!');
      return;
    }

    const newUser = {
      id: Date.now().toString(),
      name: newUserForm.name.trim(),
      nip: newUserForm.nip.trim(),
      username: newUserForm.username.trim(),
      password: newUserForm.password.trim(),
      role: newUserForm.role
    };

    const updatedUsers = [...usersList, newUser];
    setUsersList(updatedUsers);
    localStorage.setItem('brk_users_list', JSON.stringify(updatedUsers));
    syncToServer({ users: updatedUsers });

    setNewUserForm({ name: '', nip: '', username: '', password: '', role: 'PIC' });
    alert(`Akun untuk pegawai ${newUser.name} berhasil dibuat!`);
  };

  const handleDeleteUser = (userId) => {
    if (userId === '1') {
      alert('Akun Admin utama tidak dapat dihapus!');
      return;
    }

    if (!window.confirm('Yakin ingin menghapus akun pegawai ini?')) return;

    const updatedUsers = usersList.filter(u => u.id !== userId);
    setUsersList(updatedUsers);
    localStorage.setItem('brk_users_list', JSON.stringify(updatedUsers));
    syncToServer({ users: updatedUsers });
  };

  const submitPicPermissionRequest = (e) => {
    e.preventDefault();
    if (!inputNik.trim() || !inputReason.trim()) return;

    const isAddNew = selectedTargetKey === 'add:new';
    const actionType = isAddNew ? 'add_submenu' : 'edit_workflow';
    
    let targetModId = '';
    let targetModTitle = '';

    if (isAddNew) {
      if (!inputNewMenuTitle.trim()) {
        alert('Mohon masukkan nama sub-menu baru.');
        return;
      }
      targetModId = inputNewMenuTitle.toLowerCase().replace(/\s+/g, '-');
      targetModTitle = inputNewMenuTitle.trim();
    } else {
      const selectedId = selectedTargetKey.replace('edit:', '');
      const foundMenu = subMenus.find(m => m.id === selectedId);
      targetModId = selectedId;
      targetModTitle = foundMenu ? foundMenu.title : selectedId;
    }

    const req = {
      status: 'pending',
      actionType: actionType,
      targetModuleId: targetModId,
      targetModuleTitle: targetModTitle,
      newSubmenuParent: inputNewMenuParent,
      newSubmenuName: inputNewMenuTitle.trim(),
      picName: currentUser?.name || 'PIC',
      picNip: currentUser?.nip || '-',
      picNik: inputNik.trim(),
      note: inputReason.trim(),
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
    };

    setPermissionRequest(req);
    localStorage.setItem('brk_permission_request', JSON.stringify(req));
    syncToServer({ permissionRequest: req });

    setPicReasonModal(false);
    setInputReason('');
    setInputNik('');
    setInputNewMenuTitle('');
    alert(`Permohonan izin untuk [${isAddNew ? 'Penambahan Sub-Menu' : `Edit Alur: ${targetModTitle}`}] berhasil dikirim ke Admin Web!`);
  };

  const handleAdminApprove = () => {
    const isAddNew = permissionRequest.actionType === 'add_submenu';
    let updatedMenus = [...subMenus];
    let updatedWf = { ...workflowData };

    if (isAddNew) {
      const newId = permissionRequest.targetModuleId;
      const newTitle = permissionRequest.newSubmenuName;
      const newParent = permissionRequest.newSubmenuParent;

      if (!updatedMenus.some(m => m.id === newId)) {
        updatedMenus.push({ id: newId, title: newTitle, parent: newParent, icon: 'Zap' });
        updatedWf[newId] = [
          { id: 1, title: `1. Inisiasi ${newTitle}`, role: "Maker", desc: "Langkah awal pengolahan berkas.", details: ["Buka menu sistem terkait.", "Input formulir permohonan."] },
          { id: 2, title: `2. Verifikasi Data`, role: "Checker", desc: "Pemeriksaan validitas data oleh Supervisor.", details: ["Cross-check berkas lampiran.", "Validasi nominal."] },
          { id: 3, title: `3. Otorisasi & Selesai`, role: "Signer", desc: "Persetujuan final dan posting jurnal.", details: ["Otorisasi pelepasan dana.", "Arsipkan bukti transaksi."] }
        ];
      }

      setSubMenus(updatedMenus);
      setWorkflowData(updatedWf);
      localStorage.setItem('brk_submenus', JSON.stringify(updatedMenus));
      localStorage.setItem('brk_workflow_data', JSON.stringify(updatedWf));

      setOpenMenu(newParent);
      setActiveSubMenuId(newId);
      setActiveStepIndex(0);
    } else {
      const foundMenu = subMenus.find(m => m.id === permissionRequest.targetModuleId);
      if (foundMenu) {
        setOpenMenu(foundMenu.parent);
        setActiveSubMenuId(foundMenu.id);
        setActiveStepIndex(0);
      }
    }

    const approvedReq = { ...permissionRequest, status: 'approved' };
    setPermissionRequest(approvedReq);
    setRemainingTime(INACTIVITY_LIMIT);
    localStorage.setItem('brk_permission_request', JSON.stringify(approvedReq));
    syncToServer({ subMenus: updatedMenus, workflowData: updatedWf, permissionRequest: approvedReq });
    setShowAdminNotifDropdown(false);
    alert(`Izin disetujui untuk ${permissionRequest.picName} pada modul '${permissionRequest.targetModuleTitle}'.`);
  };

  const handleDeleteSubMenu = (menuToDelete, e) => {
    e.stopPropagation();

    if (subMenus.length <= 1) {
      alert("Harus ada minimal 1 sub-menu di dalam sistem!");
      return;
    }

    const confirmDelete = window.confirm(`Apakah Anda yakin ingin menghapus sub-menu '${menuToDelete.title}' beserta diagram alurnya?`);
    if (!confirmDelete) return;

    const updatedMenus = subMenus.filter(m => m.id !== menuToDelete.id);
    const updatedWf = { ...workflowData };
    delete updatedWf[menuToDelete.id];

    setSubMenus(updatedMenus);
    setWorkflowData(updatedWf);
    localStorage.setItem('brk_submenus', JSON.stringify(updatedMenus));
    localStorage.setItem('brk_workflow_data', JSON.stringify(updatedWf));
    syncToServer({ subMenus: updatedMenus, workflowData: updatedWf });

    if (activeSubMenuId === menuToDelete.id) {
      const nextMenu = updatedMenus[0];
      setOpenMenu(nextMenu.parent);
      setActiveSubMenuId(nextMenu.id);
      setActiveStepIndex(0);
    }

    alert(`Sub-menu '${menuToDelete.title}' berhasil dihapus!`);
  };

  const handleSaveStep = (e) => {
    e.preventDefault();
    if (!editingNode) return;
    const updated = currentFlowSteps.map(step => step.id === editingNode.id ? editingNode : step);
    const updatedWf = { ...workflowData, [activeKey]: updated };
    setWorkflowData(updatedWf);
    localStorage.setItem('brk_workflow_data', JSON.stringify(updatedWf));
    syncToServer({ workflowData: updatedWf });
    setShowEditModal(false);
    setEditingNode(null);
  };

  const handleAddNewStep = () => {
    const newStepItem = {
      id: currentFlowSteps.length + 1,
      title: `${currentFlowSteps.length + 1}. Langkah Baru Alur`,
      role: "Maker",
      desc: "Deskripsi instruksi operasional baru.",
      details: ["Lakukan pengecekan sistem.", "Lampirkan bukti transaksi."]
    };
    const updatedWf = { ...workflowData, [activeKey]: [...currentFlowSteps, newStepItem] };
    setWorkflowData(updatedWf);
    localStorage.setItem('brk_workflow_data', JSON.stringify(updatedWf));
    syncToServer({ workflowData: updatedWf });
  };

  const handleDeleteStep = (id) => {
    if (currentFlowSteps.length <= 1) {
      alert("Alur harus memiliki minimal 1 langkah!");
      return;
    }
    const filtered = currentFlowSteps.filter(s => s.id !== id).map((s, idx) => ({ ...s, id: idx + 1 }));
    const updatedWf = { ...workflowData, [activeKey]: filtered };
    setWorkflowData(updatedWf);
    localStorage.setItem('brk_workflow_data', JSON.stringify(updatedWf));
    syncToServer({ workflowData: updatedWf });
    setActiveStepIndex(0);
  };

  const handleCreateSubMenuAdmin = (e) => {
    e.preventDefault();
    if (!newSubMenuTitle) return;
    const newId = newSubMenuTitle.toLowerCase().replace(/\s+/g, '-');
    
    if (subMenus.some(m => m.id === newId)) {
      alert('Nama sub-menu sudah ada!');
      return;
    }

    const updatedMenus = [...subMenus, { id: newId, title: newSubMenuTitle, parent: newSubMenuParent, icon: 'Zap' }];
    const updatedWf = {
      ...workflowData,
      [newId]: [
        { id: 1, title: `1. Inisiasi ${newSubMenuTitle}`, role: "Maker", desc: "Langkah awal pengolahan berkas.", details: ["Buka menu sistem terkait.", "Input formulir permohonan."] },
        { id: 2, title: `2. Verifikasi Data`, role: "Checker", desc: "Pemeriksaan validitas data oleh Supervisor.", details: ["Cross-check berkas lampiran.", "Validasi nominal."] },
        { id: 3, title: `3. Otorisasi & Selesai`, role: "Signer", desc: "Persetujuan final dan posting jurnal.", details: ["Otorisasi pelepasan dana.", "Arsipkan bukti transaksi."] }
      ]
    };

    setSubMenus(updatedMenus);
    setWorkflowData(updatedWf);
    localStorage.setItem('brk_submenus', JSON.stringify(updatedMenus));
    localStorage.setItem('brk_workflow_data', JSON.stringify(updatedWf));
    syncToServer({ subMenus: updatedMenus, workflowData: updatedWf });

    setActiveSubMenuId(newId);
    setActiveStepIndex(0);
    setNewSubMenuTitle('');
    setShowAddSubMenuModal(false);
    alert(`Sub-menu '${newSubMenuTitle}' berhasil ditambahkan!`);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // =========================================================================
  // HALAMAN 1: FULLPAGE LOGIN GATEWAY
  // =========================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans text-slate-100">
        <div className="max-w-md w-full bg-[#07271A] border border-[#0D3B29] rounded-2xl shadow-2xl overflow-hidden transition-all duration-300">
          <div className="p-8 pb-6 border-b border-[#0D3B29] text-center bg-gradient-to-b from-[#0B3825] to-[#07271A]">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 mb-3 text-[#D4AF37]">
              <Lock className="w-6 h-6" />
            </div>
            <div className="text-[11px] tracking-widest text-[#D4AF37] font-semibold uppercase">
              Bank Riau Kepri Syariah
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white mt-1">BRK-FLOW</h1>
            <p className="text-xs text-emerald-300/70 mt-1">Portal Alur Kerja Monitoring Operasional</p>
          </div>

          <div className="p-8 pt-6">
            {loginError && (
              <div className="mb-4 p-3 bg-red-950/80 border border-red-500/50 rounded-xl text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">Tipe Akun:</label>
                <select
                  value={loginForm.role}
                  onChange={(e) => setLoginForm({ ...loginForm, role: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="PIC">PIC Unit Operasional (Pegawai)</option>
                  <option value="Admin">Admin Web (Pengelola)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">Username:</label>
                <input
                  type="text"
                  required
                  placeholder="Masukkan Username Akun Anda..."
                  value={loginForm.username}
                  onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5">Password:</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-[#114B35] hover:bg-[#165e43] text-emerald-200 font-bold py-3.5 rounded-xl border border-emerald-500/50 shadow-lg transition-all cursor-pointer text-sm mt-2 flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                <span>Masuk ke Aplikasi</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-900 text-slate-100 font-sans overflow-hidden">
      {/* SIDEBAR */}
      <aside className="w-64 bg-[#07271A] border-r border-[#0D3B29] flex flex-col justify-between shrink-0 select-none shadow-2xl">
        <div>
          <div className="p-5 border-b border-[#0D3B29]">
            <div className="text-[10px] tracking-widest text-[#D4AF37] font-semibold uppercase">
              Bank Riau Kepri Syariah
            </div>
            <div className="text-xl font-bold tracking-tight text-white flex items-center gap-2 mt-0.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
              BRK-FLOW
            </div>
            <div className="text-[11px] text-emerald-300/70 mt-1 flex items-center justify-between">
              <span>Divisi Operasional KP</span>
              <span className="bg-emerald-950 text-[#D4AF37] px-1.5 py-0.5 rounded text-[9px] border border-emerald-800 font-semibold shadow-inner">
                {currentUser.role}
              </span>
            </div>
          </div>

          <div className="p-3 space-y-2.5 overflow-y-auto max-h-[calc(100vh-210px)]">
            {/* 1. PELIMPAHAN & SETTLEMENT */}
            <div className="rounded-xl overflow-hidden bg-[#0A3323]/50 border border-[#0D3B29] transition-all duration-300 hover:border-emerald-700/60">
              <button
                onClick={() => setOpenMenu(openMenu === 'pelimpahan' ? null : 'pelimpahan')}
                className="w-full flex items-center justify-between px-3.5 py-3 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:bg-[#0D3B29] cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Receipt className="w-4 h-4 text-[#D4AF37]" />
                  <span>Pelimpahan & Settlement</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-emerald-400 transform transition-transform duration-300 ${openMenu === 'pelimpahan' ? 'rotate-0' : '-rotate-90'}`} />
              </button>

              <div className={`grid transition-all duration-300 ease-in-out ${openMenu === 'pelimpahan' ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'}`}>
                <div className="overflow-hidden bg-[#051C13]/70 border-t border-[#0D3B29]/60">
                  <nav className="p-2 space-y-1">
                    {subMenus.filter(m => m.parent === 'pelimpahan').map(sub => {
                      const isSubApproved = currentUser?.role === 'PIC' && permissionRequest.status === 'approved' && permissionRequest.targetModuleId === sub.id && permissionRequest.picNip === currentUser.nip;
                      const canDelete = currentUser?.role === 'Admin' || (currentUser?.role === 'PIC' && permissionRequest.status === 'approved' && permissionRequest.picNip === currentUser.nip);

                      return (
                        <div
                          key={sub.id}
                          onClick={() => { setActiveSubMenuId(sub.id); setActiveStepIndex(0); }}
                          className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition-all duration-200 cursor-pointer group ${
                            activeSubMenuId === sub.id ? 'bg-[#114B35] text-white font-semibold border-l-4 border-[#D4AF37] shadow-md translate-x-1' : 'text-slate-300 hover:bg-[#0D3B29] hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Zap className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span className="truncate">{sub.title}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isSubApproved && <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded">Edit</span>}
                            {canDelete && (
                              <button onClick={(e) => handleDeleteSubMenu(sub, e)} className="p-1 text-slate-400 hover:text-red-400 hover:bg-red-950/60 rounded cursor-pointer" title="Hapus Sub-Menu">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </nav>
                </div>
              </div>
            </div>

            {/* 2. KLAIM PENGADUAN */}
            <div className="rounded-xl overflow-hidden bg-[#0A3323]/50 border border-[#0D3B29] transition-all duration-300 hover:border-emerald-700/60">
              <button
                onClick={() => setOpenMenu(openMenu === 'klaim' ? null : 'klaim')}
                className="w-full flex items-center justify-between px-3.5 py-3 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:bg-[#0D3B29] cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <FileQuestion className="w-4 h-4 text-[#D4AF37]" />
                  <span>Klaim Pengaduan</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-emerald-400 transform transition-transform duration-300 ${openMenu === 'klaim' ? 'rotate-0' : '-rotate-90'}`} />
              </button>

              <div className={`grid transition-all duration-300 ease-in-out ${openMenu === 'klaim' ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'}`}>
                <div className="overflow-hidden bg-[#051C13]/70 border-t border-[#0D3B29]/60">
                  <nav className="p-2 space-y-1">
                    {subMenus.filter(m => m.parent === 'klaim').map(sub => {
                      const isSubApproved = currentUser?.role === 'PIC' && permissionRequest.status === 'approved' && permissionRequest.targetModuleId === sub.id && permissionRequest.picNip === currentUser.nip;
                      const canDelete = currentUser?.role === 'Admin' || (currentUser?.role === 'PIC' && permissionRequest.status === 'approved' && permissionRequest.picNip === currentUser.nip);

                      return (
                        <div
                          key={sub.id}
                          onClick={() => { setActiveSubMenuId(sub.id); setActiveStepIndex(0); }}
                          className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition-all duration-200 cursor-pointer group ${
                            activeSubMenuId === sub.id ? 'bg-[#114B35] text-white font-semibold border-l-4 border-[#D4AF37] shadow-md translate-x-1' : 'text-slate-300 hover:bg-[#0D3B29] hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <AlertCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span className="truncate">{sub.title}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isSubApproved && <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded">Edit</span>}
                            {canDelete && (
                              <button onClick={(e) => handleDeleteSubMenu(sub, e)} className="p-1 text-slate-400 hover:text-red-400 hover:bg-red-950/60 rounded cursor-pointer" title="Hapus Sub-Menu">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </nav>
                </div>
              </div>
            </div>

            {currentUser?.role === 'Admin' && (
              <div className="space-y-2 pt-1">
                <button
                  onClick={() => setShowAddSubMenuModal(true)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-dashed border-emerald-600/60 rounded-xl hover:bg-emerald-900/60 transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 text-[#D4AF37]" />
                  <span>+ Tambah Sub-Menu Baru</span>
                </button>

                <button
                  onClick={() => setShowUserManagementModal(true)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-amber-300 bg-amber-950/40 border border-amber-500/40 rounded-xl hover:bg-amber-900/40 transition-all cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#D4AF37]" />
                  <span>Kelola Akun Pegawai PIC</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-3 bg-[#051C13] border-t border-[#0D3B29] text-xs">
          <div className="flex items-center justify-between">
            <div className="truncate pr-2">
              <div className="text-[11px] font-semibold text-white truncate">{currentUser.name}</div>
              <div className="text-[10px] text-slate-400 font-mono">NIP: {currentUser.nip}</div>
            </div>
            <button onClick={handleLogout} className="p-2 text-red-400 hover:text-red-300 hover:bg-red-950/50 rounded-lg cursor-pointer" title="Keluar">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* WORKSPACE AREA */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden bg-slate-900">
        
        {/* Navbar Atas */}
        <header className="h-16 bg-slate-800/80 border-b border-slate-700/60 px-6 flex items-center justify-between backdrop-blur shrink-0">
          <div className="flex items-center gap-3">
            <Zap className="w-5 h-5 text-[#D4AF37]" />
            <h1 className="text-base font-bold text-white">{currentActiveMenuObj?.title || activeSubMenuId}</h1>
            <span className="text-xs bg-slate-700 text-slate-300 px-2.5 py-0.5 rounded-full">Kantor Pusat</span>
          </div>

          <div className="flex items-center gap-3">
            {activeSubMenuId === 'pln' && (
              <div className="bg-slate-950 p-1 rounded-lg border border-slate-700 flex items-center">
                <button onClick={() => { setSelectedFlow('H0'); setActiveStepIndex(0); }} className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${selectedFlow === 'H0' ? 'bg-[#114B35] text-emerald-200' : 'text-slate-400'}`}>H-0</button>
                <button onClick={() => { setSelectedFlow('H1'); setActiveStepIndex(0); }} className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${selectedFlow === 'H1' ? 'bg-[#114B35] text-emerald-200' : 'text-slate-400'}`}>H+1</button>
              </div>
            )}

            {currentUser.role === 'PIC' && (
              <div>
                {!isCurrentModuleApprovedForPic && permissionRequest.status !== 'pending' && (
                  <button onClick={() => setPicReasonModal(true)} className="bg-amber-600/20 text-amber-300 border border-amber-500/50 hover:bg-amber-600/30 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                    <KeyRound className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Minta Izin Edit / Tambah Sub-Menu</span>
                  </button>
                )}

                {permissionRequest.status === 'pending' && (
                  <div className="bg-amber-950 text-amber-300 border border-amber-600 px-3 py-1.5 rounded-lg text-xs flex items-center gap-2 animate-pulse">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Menunggu Izin: {permissionRequest.targetModuleTitle}...</span>
                  </div>
                )}

                {isCurrentModuleApprovedForPic && (
                  <div className="flex items-center gap-2 bg-emerald-950/80 border border-emerald-600 px-3 py-1 rounded-lg">
                    <span className="text-xs text-emerald-300 font-semibold flex items-center gap-1"><Unlock className="w-3.5 h-3.5 text-[#D4AF37]" /> Mode Edit</span>
                    <span className="text-[11px] font-mono bg-slate-950 px-2 py-0.5 rounded text-amber-300 flex items-center gap-1"><Hourglass className="w-3 h-3 animate-spin" /> {formatTime(remainingTime)}</span>
                    <button onClick={() => { const revoked = { status: 'none', actionType: 'edit_workflow', targetModuleId: '', targetModuleTitle: '', newSubmenuParent: 'pelimpahan', newSubmenuName: '', picName: '', picNip: '', picNik: '', note: '', timestamp: '' }; setPermissionRequest(revoked); localStorage.setItem('brk_permission_request', JSON.stringify(revoked)); syncToServer({ permissionRequest: revoked }); }} className="text-[10px] text-slate-400 hover:text-red-400 underline cursor-pointer">Selesai</button>
                  </div>
                )}
              </div>
            )}

            {currentUser.role === 'Admin' && (
              <div className="relative">
                <button onClick={() => setShowAdminNotifDropdown(!showAdminNotifDropdown)} className={`p-2 rounded-lg border cursor-pointer ${permissionRequest.status === 'pending' ? 'bg-amber-950 border-amber-500 text-amber-300 animate-bounce' : 'bg-slate-800 border-slate-700 text-slate-300'}`}>
                  <Bell className="w-4 h-4" />
                </button>

                {showAdminNotifDropdown && (
                  <div className="absolute right-0 mt-2 w-84 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 p-4 text-xs">
                    <div className="font-bold text-white mb-2 flex items-center gap-1.5"><Bell className="w-3.5 h-3.5 text-[#D4AF37]" /> Pusat Notifikasi Admin</div>
                    {permissionRequest.status === 'pending' ? (
                      <div className="bg-slate-950 p-3 rounded-lg border border-amber-500/40 space-y-2">
                        <div className="text-amber-300 font-bold">{permissionRequest.picName} (NIP: {permissionRequest.picNip})</div>
                        <div className="text-slate-300">Permohonan: <strong>{permissionRequest.actionType === 'add_submenu' ? `Tambah Sub-Menu "${permissionRequest.targetModuleTitle}"` : `Edit Alur "${permissionRequest.targetModuleTitle}"`}</strong></div>
                        <div className="text-slate-400 italic">"{permissionRequest.note}"</div>
                        <div className="flex gap-2 pt-1">
                          <button onClick={handleAdminApprove} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-1.5 rounded cursor-pointer">Setujui</button>
                          <button onClick={() => { const rejected = { status: 'none', actionType: 'edit_workflow', targetModuleId: '', targetModuleTitle: '', newSubmenuParent: 'pelimpahan', newSubmenuName: '', picName: '', picNip: '', picNik: '', note: '', timestamp: '' }; setPermissionRequest(rejected); localStorage.setItem('brk_permission_request', JSON.stringify(rejected)); syncToServer({ permissionRequest: rejected }); setShowAdminNotifDropdown(false); }} className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold py-1.5 rounded cursor-pointer">Tolak</button>
                        </div>
                      </div>
                    ) : <div className="text-slate-500 text-center py-2">Tidak ada permohonan aktif</div>}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* WORKSPACE GRID DENGAN TRANSIISI DINAMIS */}
        <div className="flex-1 p-5 grid grid-cols-12 gap-5 min-h-0 overflow-hidden">
          
          {/* PANEL KIRI: DIAGRAM ALUR */}
          <div className="col-span-8 bg-slate-800/60 border border-slate-700/60 rounded-xl p-5 flex flex-col h-full min-h-0 shadow-lg relative overflow-hidden">
            
            {/* Header Judul Diagram */}
            <div className="flex items-center justify-between pb-3 shrink-0">
              <h2 className="text-sm font-bold text-white uppercase tracking-wide flex items-center gap-2">
                <span>Diagram Alur: {currentActiveMenuObj?.title}</span>
              </h2>
              {canEditCurrentWorkflow && (
                <button 
                  onClick={handleAddNewStep} 
                  className="bg-[#114B35] hover:bg-[#165e43] text-emerald-200 px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-sm transition-all active:scale-95"
                >
                  <PlusCircle className="w-3.5 h-3.5 text-[#D4AF37]" /> 
                  <span>+ Tambah Node</span>
                </button>
              )}
            </div>

            {/* Area Scroll Tahapan Alur */}
            <div className="flex-1 overflow-y-auto pr-1.5 space-y-2.5 min-h-0 mb-3 custom-scrollbar">
              {currentFlowSteps.map((step, idx) => {
                const isCompleted = idx < activeStepIndex;
                const isActive = idx === activeStepIndex;
                return (
                  <div 
                    key={step.id} 
                    onClick={() => handleStepChange(idx)}
                    className={`cursor-pointer p-3 rounded-xl border flex items-center justify-between transition-all duration-300 ease-out ${
                      isActive 
                        ? 'bg-gradient-to-r from-[#0B3324] to-[#0d3f2c] border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg shadow-emerald-950/40 translate-x-1' 
                        : isCompleted 
                          ? 'bg-slate-800/90 border-emerald-800/60 text-slate-300 hover:border-emerald-700 hover:bg-slate-800' 
                          : 'bg-slate-800/40 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0 pr-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-all duration-300 ${
                        isCompleted 
                          ? 'bg-emerald-500 text-slate-950 scale-100' 
                          : isActive 
                            ? 'bg-[#D4AF37] text-slate-950 ring-4 ring-emerald-500/30 animate-pulse' 
                            : 'bg-slate-700 text-slate-300'
                      }`}>
                        {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : step.id}
                      </div>
                      <div className="truncate">
                        <div className={`text-xs font-bold truncate transition-colors duration-200 ${isActive ? 'text-emerald-200' : 'text-white'}`}>
                          {step.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">{step.desc}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded border transition-all duration-200 ${
                        isActive ? 'text-emerald-300 bg-emerald-950/80 border-emerald-600' : 'text-emerald-400 bg-slate-900/60 border-slate-700'
                      }`}>
                        {step.role}
                      </span>
                      {canEditCurrentWorkflow && (
                        <div className="flex items-center gap-1">
                          <button onClick={(e) => { e.stopPropagation(); setEditingNode(step); setShowEditModal(true); }} className="p-1 text-amber-400 hover:bg-slate-700 rounded cursor-pointer transition-colors"><Edit className="w-3.5 h-3.5" /></button>
                          <button onClick={(e) => { e.stopPropagation(); handleDeleteStep(step.id); }} className="p-1 text-red-400 hover:bg-slate-700 rounded cursor-pointer transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* TOMBOL NAVIGASI BAWAH */}
            <div className="pt-3 border-t border-slate-700/70 shrink-0 space-y-2 bg-[#0B1E28]/40 -mx-5 -mb-5 px-5 pb-5 rounded-b-xl">
              <button
                onClick={() => {
                  if (activeStepIndex < currentFlowSteps.length - 1) {
                    handleStepChange(activeStepIndex + 1);
                  } else {
                    alert("Alur kerja selesai!");
                    handleStepChange(0);
                  }
                }}
                className="w-full bg-gradient-to-r from-[#114B35] to-[#165e43] hover:from-[#14573e] hover:to-[#1b7352] text-emerald-200 py-3 rounded-lg font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all duration-300 active:scale-[0.99] shadow-lg shadow-emerald-950/60 border border-emerald-500/40"
              >
                <span>{activeStepIndex === currentFlowSteps.length - 1 ? 'Selesaikan & Tutup Alur' : 'Lanjut Langkah Berikutnya'}</span>
                <ArrowRight className="w-4 h-4 transform group-hover:translate-x-1 transition-transform" />
              </button>

              <button 
                onClick={() => handleStepChange(0)} 
                className="w-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 py-2 text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 border border-slate-700/60 font-medium active:scale-[0.99]"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 
                <span>Reset ke Awal</span>
              </button>
            </div>
          </div>

          {/* PANEL KANAN: PETUNJUK SOP PEGAWAI DENGAN EFEK FADE/SLIDE HALUS */}
          <div className="col-span-4 bg-slate-800/80 border border-slate-700/60 rounded-xl p-5 flex flex-col h-full min-h-0 shadow-lg overflow-hidden">
            <div className="border-b border-slate-700 pb-3 mb-3 flex justify-between items-center shrink-0">
              <div>
                <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                  Petunjuk SOP Pegawai
                </span>
                <h3 className="text-sm font-bold text-white mt-1 transition-all duration-200">
                  {currentStep?.title}
                </h3>
              </div>
              <span className="text-xs bg-emerald-950 text-emerald-300 border border-emerald-800 px-3 py-1 rounded-md font-mono shrink-0 shadow-inner">
                {currentStep?.role}
              </span>
            </div>

            {/* Container SOP dengan animasi pergantian dinamis */}
            <div 
              key={activeStepIndex} 
              className={`space-y-2.5 flex-1 overflow-y-auto pr-1 min-h-0 transition-all duration-300 ease-out ${
                isTransitioning ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
              }`}
            >
              {currentStep?.details?.map((item, i) => (
                <div 
                  key={i} 
                  style={{ transitionDelay: `${i * 50}ms` }}
                  className="flex items-start gap-2.5 text-xs text-slate-300 bg-slate-900/70 p-3 rounded-lg border border-slate-700/50 leading-relaxed shadow-sm hover:border-emerald-800/60 transition-all duration-200"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </main>

      {/* MODAL KELOLA USER PIC OLEH ADMIN */}
      {showUserManagementModal && currentUser?.role === 'Admin' && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#D4AF37]" /> Kelola Pengguna Pegawai PIC
              </h3>
              <button onClick={() => setShowUserManagementModal(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleCreateUserByAdmin} className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 mb-4 space-y-3 text-xs">
              <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-[#D4AF37]" /> Tambah Akun Pegawai PIC Baru
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Nama Lengkap Pegawai:</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Budi Santoso"
                    value={newUserForm.name}
                    onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">NIP Pegawai:</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 199801202602"
                    value={newUserForm.nip}
                    onChange={(e) => setNewUserForm({ ...newUserForm, nip: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Username Login:</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: pic_budi"
                    value={newUserForm.username}
                    onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Password:</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button type="submit" className="px-4 py-2 bg-[#114B35] hover:bg-[#165e43] text-emerald-200 font-bold rounded-lg flex items-center gap-1.5 cursor-pointer">
                  <UserPlus className="w-3.5 h-3.5" /> Daftarkan Akun
                </button>
              </div>
            </form>

            <div className="flex-1 overflow-y-auto">
              <div className="text-xs font-semibold text-slate-400 mb-2">Daftar Akun Terdaftar:</div>
              <div className="space-y-2">
                {usersList.map((user) => (
                  <div key={user.id} className="flex items-center justify-between bg-slate-950/50 p-3 rounded-lg border border-slate-800 text-xs">
                    <div>
                      <div className="font-bold text-white flex items-center gap-2">
                        {user.name}
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${user.role === 'Admin' ? 'bg-amber-950 text-[#D4AF37] border border-amber-800' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'}`}>
                          {user.role}
                        </span>
                      </div>
                      <div className="text-slate-400 text-[11px]">NIP: {user.nip} | Username: <code className="text-emerald-400 font-mono">{user.username}</code></div>
                    </div>
                    {user.id !== '1' && (
                      <button onClick={() => handleDeleteUser(user.id)} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-950/50 rounded cursor-pointer" title="Hapus Pengguna">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PENGAJUAN IZIN PIC */}
      {picReasonModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-amber-500/50 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#D4AF37]" /> Permohonan Izin PIC
              </h3>
              <button onClick={() => setPicReasonModal(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>

            <form onSubmit={submitPicPermissionRequest} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Pilih Modul / Jenis Izin <span className="text-red-400">*</span>:</label>
                <select
                  value={selectedTargetKey}
                  onChange={(e) => setSelectedTargetKey(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white focus:border-emerald-500 cursor-pointer"
                >
                  <optgroup label="📂 KELOMPOK: PELIMPAHAN & SETTLEMENT" className="bg-slate-900 text-emerald-400 font-bold">
                    {subMenus.filter(m => m.parent === 'pelimpahan').map(sub => (
                      <option key={sub.id} value={`edit:${sub.id}`} className="text-slate-200 font-normal">
                        Edit Alur: {sub.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="📂 KELOMPOK: KLAIM PENGADUAN" className="bg-slate-900 text-emerald-400 font-bold">
                    {subMenus.filter(m => m.parent === 'klaim').map(sub => (
                      <option key={sub.id} value={`edit:${sub.id}`} className="text-slate-200 font-normal">
                        Edit Alur: {sub.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="➕ PENAMBAHAN SUB-MENU BARU" className="bg-slate-900 text-[#D4AF37] font-bold">
                    <option value="add:new" className="text-amber-200 font-semibold">
                      + Tambah Sub-Menu Baru ke Sidebar
                    </option>
                  </optgroup>
                </select>
              </div>

              {selectedTargetKey === 'add:new' && (
                <div className="bg-emerald-950/40 p-3 rounded-lg border border-emerald-600/40 space-y-2.5">
                  <div>
                    <label className="block text-slate-300 mb-1">Kategori Menu Utama:</label>
                    <select
                      value={inputNewMenuParent}
                      onChange={(e) => setInputNewMenuParent(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white cursor-pointer"
                    >
                      <option value="pelimpahan">Pelimpahan & Settlement</option>
                      <option value="klaim">Klaim Pengaduan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">Nama Sub-Menu Baru <span className="text-red-400">*</span>:</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Pelimpahan PDAM..."
                      value={inputNewMenuTitle}
                      onChange={(e) => setInputNewMenuTitle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">NIK Pegawai PIC <span className="text-red-400">*</span>:</label>
                <input
                  type="text"
                  required
                  placeholder="Masukkan NIK pegawai pemohon..."
                  value={inputNik}
                  onChange={(e) => setInputNik(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Alasan Pengajuan <span className="text-red-400">*</span>:</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Masukkan rincian alasan..."
                  value={inputReason}
                  onChange={(e) => setInputReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button type="button" onClick={() => setPicReasonModal(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer">Batal</button>
                <button type="submit" disabled={!inputNik.trim() || !inputReason.trim() || (selectedTargetKey === 'add:new' && !inputNewMenuTitle.trim())} className="px-4 py-2 bg-[#114B35] hover:bg-[#165e43] text-emerald-200 font-bold rounded-lg flex items-center gap-1.5 cursor-pointer">
                  <Send className="w-3.5 h-3.5" /> Kirim ke Admin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDIT LANGKAH */}
      {showEditModal && editingNode && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2"><Edit className="w-4 h-4 text-[#D4AF37]" /> Edit Langkah #{editingNode.id}</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveStep} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-semibold">Judul Tahapan:</label>
                <input type="text" value={editingNode.title} onChange={(e) => setEditingNode({ ...editingNode, title: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Peran:</label>
                  <select value={editingNode.role} onChange={(e) => setEditingNode({ ...editingNode, role: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white cursor-pointer">
                    <option value="Maker">Maker (Staf)</option>
                    <option value="Checker">Checker (Spv)</option>
                    <option value="Signer">Signer (Pemimpin)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">Deskripsi:</label>
                  <input type="text" value={editingNode.desc} onChange={(e) => setEditingNode({ ...editingNode, desc: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white" required />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1 font-semibold">Butir SOP (Per Baris):</label>
                <textarea rows={4} value={editingNode.details?.join('\n')} onChange={(e) => setEditingNode({ ...editingNode, details: e.target.value.split('\n') })} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-white font-mono" required />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer">Batal</button>
                <button type="submit" className="px-4 py-2 bg-[#114B35] hover:bg-[#165e43] text-emerald-200 font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"><Save className="w-3.5 h-3.5" /> Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH SUB MENU ADMIN */}
      {showAddSubMenuModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-sm w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2"><PlusCircle className="w-4 h-4 text-[#D4AF37]" /> Tambah Sub-Menu (Admin)</h3>
              <button onClick={() => setShowAddSubMenuModal(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleCreateSubMenuAdmin} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-semibold">Kategori Menu Utama:</label>
                <select value={newSubMenuParent} onChange={(e) => setNewSubMenuParent(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white cursor-pointer">
                  <option value="pelimpahan">Pelimpahan & Settlement</option>
                  <option value="klaim">Klaim Pengaduan</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1 font-semibold">Nama Sub-Menu Alur:</label>
                <input type="text" required placeholder="Contoh: Pelimpahan PDAM..." value={newSubMenuTitle} onChange={(e) => setNewSubMenuTitle(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddSubMenuModal(false)} className="px-3 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer">Batal</button>
                <button type="submit" className="px-4 py-2 bg-[#114B35] hover:bg-[#165e43] text-emerald-200 border border-emerald-500/50 rounded-lg font-bold cursor-pointer">Tambahkan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TIMEOUT */}
      {timeoutAlertModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-amber-500/60 rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white mb-1">Sesi Edit Kedaluwarsa</h3>
            <p className="text-xs text-slate-300 mb-6">Tidak ada aktivitas selama 3 menit. Mode edit dikunci otomatis demi keamanan.</p>
            <button onClick={() => setTimeoutAlertModal(false)} className="w-full bg-[#114B35] hover:bg-[#165e43] text-emerald-200 font-bold py-2.5 rounded-xl text-xs cursor-pointer">Mengerti & Tutup</button>
          </div>
        </div>
      )}
    </div>
  );
}