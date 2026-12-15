import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LogOut, Trash2, ShieldAlert, Loader2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { clearAuthSession, getStoredUser } from '../utils/auth.js';

export default function Profile() {
  const navigate = useNavigate();
  const { id } = useParams();

  const stored = getStoredUser();
  const userData = {
    id: id || stored?.id || '1',
    name: stored?.name || stored?.username || 'John Doe',
    email: stored?.email || 'doeJohn123@gmail.com',
    joinedDate: stored?.joinedDate || 'October 2022'
  };

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [actionType, setActionType] = useState(null); // 'logout' or 'delete'

  const handleLogout = () => {
    setActionType('logout');
    setIsLoading(true);
    setTimeout(() => {
      clearAuthSession();
      navigate('/auth', { replace: true });
    }, 1000);
  };

  const handleDeleteAccount = () => {
    setShowDeleteModal(false);
    setActionType('delete');
    setIsLoading(true);
    setTimeout(() => {
      // API call to delete account would execute here
      clearAuthSession();
      navigate('/auth', { replace: true });
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-[#030303] text-white flex flex-col justify-between selection:bg-amber-500 selection:text-black relative">
      <Navbar />

      {/* Fullscreen Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md gap-4 animate-in fade-in duration-200">
          <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
          <p className="text-xs font-mono text-neutral-300 tracking-wider">
            {actionType === 'logout' ? 'LOGGING OUT...' : 'DELETING ACCOUNT ...'}
          </p>
        </div>
      )}

      <main className="pt-32 px-6 pb-24 max-w-md mx-auto w-full flex-1">
        
        {/* Clean Glass Card */}
        <div className="relative bg-[#0d0d0d]/80 backdrop-blur-xl border border-neutral-800/80 rounded-3xl p-8 shadow-2xl overflow-hidden">
          
          {/* Subtle Ambient Glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500/10 rounded-full blur-[80px] pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-amber-500/5 rounded-full blur-[80px] pointer-events-none"></div>

          {/* User Profile Header */}
          <div className="relative z-10 flex flex-col items-center text-center pb-6 border-b border-neutral-800/60">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 p-0.5 shadow-xl shadow-amber-500/10 mb-4">
              <div className="w-full h-full bg-[#121212] rounded-2xl flex items-center justify-center text-amber-400 font-black text-3xl tracking-tighter">
                {userData.name.charAt(0)}
              </div>
            </div>

            <h1 className="text-xl font-bold tracking-tight text-white mb-1">{userData.name}</h1>
            <p className="text-xs text-neutral-400 font-mono">{userData.email}</p>
          </div>

          {/* Simple Info List */}
          <div className="relative z-10 py-6 space-y-3 text-xs">
            <div className="flex items-center justify-between p-3.5 bg-[#141414] border border-neutral-800/50 rounded-2xl">
              <span className="text-neutral-500 font-mono">Account ID</span>
              <span className="text-neutral-200 font-mono font-semibold">#{userData.id}</span>
            </div>

            <div className="flex items-center justify-between p-3.5 bg-[#141414] border border-neutral-800/50 rounded-2xl">
              <span className="text-neutral-500 font-mono">Member Since</span>
              <span className="text-neutral-200 font-medium">{userData.joinedDate}</span>
            </div>
          </div>

          {/* Action Hub */}
          <div className="relative z-10 pt-2 flex items-center gap-3">
            <button
              onClick={handleLogout}
              disabled={isLoading}
              className="flex-1 py-3 bg-[#161616] hover:bg-neutral-800 border border-neutral-700/80 text-white rounded-2xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95 disabled:opacity-50"
            >
              <LogOut className="w-4 h-4 text-amber-500" /> Logout
            </button>
            <button
              onClick={() => setShowDeleteModal(true)}
              disabled={isLoading}
              className="flex-1 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-2xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-red-500/5 active:scale-95 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" /> Delete Account
            </button>
          </div>

        </div>

      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md px-4">
          <div className="bg-[#111111] border border-neutral-800 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex items-center gap-3 text-red-400">
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-2xl">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Permanently Delete Account?</h3>
                <p className="text-[11px] text-neutral-500 font-mono">ID: #{userData.id}</p>
              </div>
            </div>
            
            <p className="text-xs text-neutral-400 leading-relaxed">
              Are you sure you want to delete your account? This action cannot be undone and all your data will be removed.
            </p>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-3 bg-neutral-800 hover:bg-neutral-700 text-white rounded-2xl text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-2xl text-xs font-bold transition cursor-pointer shadow-lg shadow-red-600/20"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}