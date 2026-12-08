import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Lock, LogOut } from 'lucide-react';
import { setPassword } from '../../api';

export interface DashboardUserInfo {
  name: string;
  role: string;
  initials: string;
}

interface UserSettingsMenuProps {
  userInfo: DashboardUserInfo | null;
  onLogout: () => Promise<void>;
}

export default function UserSettingsMenu({ userInfo, onLogout }: UserSettingsMenuProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showSetPw, setShowSetPw] = useState(false);
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleSavePassword = async () => {
    setPwMsg('');
    if (newPw.length < 6) {
      setPwMsg('Min 6 characters');
      return;
    }
    try {
      await setPassword(newPw);
      setPwMsg('Password set successfully');
      setNewPw('');
      setTimeout(() => {
        setShowSetPw(false);
        setPwMsg('');
      }, 1500);
    } catch {
      setPwMsg('Failed to set password');
    }
  };

  return (
    <div ref={settingsRef} className="relative">
      <button
        onClick={() => setSettingsOpen(!settingsOpen)}
        className="p-2 rounded-full text-[var(--color-text-secondary)] hover:text-white hover:bg-[var(--color-bg-elevated)] transition-all"
      >
        <Settings className="w-5 h-5" />
      </button>
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-64 bg-[#0B1220] border border-gray-800 rounded-xl shadow-2xl shadow-black/50 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-gray-800">
              <p className="text-sm font-medium text-white truncate">{userInfo?.name || 'User'}</p>
              <p className="text-xs text-gray-400 truncate">{userInfo?.role || ''}</p>
            </div>
            {!showSetPw ? (
              <>
                <button
                  onClick={() => setShowSetPw(true)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:text-white hover:bg-[rgba(255,255,255,0.05)] transition-all"
                >
                  <Lock className="w-4 h-4" />
                  Set Password
                </button>
                <button
                  onClick={async () => {
                    setSettingsOpen(false);
                    await onLogout();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:text-white hover:bg-[rgba(255,255,255,0.05)] transition-all"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </>
            ) : (
              <div className="p-4">
                <p className="text-xs text-gray-400 mb-3">Enter a password for email login:</p>
                <input
                  type="password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  placeholder="New password"
                  minLength={6}
                  className="w-full bg-gray-900/50 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500/50 mb-2"
                />
                {pwMsg && (
                  <p className={`text-xs mb-2 ${pwMsg.includes('success') ? 'text-green-400' : 'text-red-400'}`}>
                    {pwMsg}
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={handleSavePassword}
                    className="flex-1 py-2 rounded-lg bg-cyan-600 text-white text-xs font-medium hover:bg-cyan-500 transition-all"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => {
                      setShowSetPw(false);
                      setNewPw('');
                      setPwMsg('');
                    }}
                    className="flex-1 py-2 rounded-lg border border-gray-700 text-gray-300 text-xs font-medium hover:bg-gray-800 transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
