import { useState, useEffect } from 'react';
import { User, Wifi, LogOut, Download, X, CheckCircle, AlertCircle } from 'lucide-react';
import { useSonicWallet } from '../context/SonicWalletContext';

export default function ConnectionStatus() {
  const {
    isAuthenticated,
    isLoading,
    userInfo,
    logout,
    exportBackup,
    sonicNetwork
  } = useSonicWallet();

  const [showDropdown, setShowDropdown] = useState(false);
  const [backupStatus, setBackupStatus] = useState(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showDropdown && !event.target.closest('.connection-status-dropdown')) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [showDropdown]);

  const handleExportBackup = async () => {
    try {
      setBackupStatus('exporting');
      const result = exportBackup();

      if (result.success) {
        // Create download link
        const link = document.createElement('a');
        link.href = result.data.url;
        link.download = result.data.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // Clean up URL
        setTimeout(() => URL.revokeObjectURL(result.data.url), 100);

        setBackupStatus('success');
        setTimeout(() => setBackupStatus(null), 3000);
      } else {
        throw new Error(result.error || 'Export failed');
      }
    } catch (error) {
      console.error('Backup export error:', error);
      setBackupStatus('error');
      setTimeout(() => setBackupStatus(null), 3000);
    }
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to sign out?')) {
      logout();
      setShowDropdown(false);
    }
  };

  // Don't show anything if not authenticated (Connect button is in NeonHeader)
  if (!isAuthenticated) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="fixed top-4 right-4 z-40 connection-status-dropdown">
        <div className="bg-gray-800 border border-gray-600 rounded-lg p-3 animate-pulse">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gray-700 rounded-full"></div>
            <div className="space-y-1">
              <div className="w-24 h-3 bg-gray-700 rounded"></div>
              <div className="w-16 h-2 bg-gray-700 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed top-4 right-4 z-40 connection-status-dropdown">
      {/* User Status Card */}
      <div className="bg-gray-800 border border-gray-600 rounded-lg p-3 shadow-xl">
        <div className="flex items-center space-x-3">
          {/* User Avatar with Network Indicator */}
          <div className="relative">
            <div className="w-10 h-10 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full flex items-center justify-center">
              <User size={20} className="text-white" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-gray-800 flex items-center justify-center">
              <Wifi size={10} className="text-white" />
            </div>
          </div>

          {/* User Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <p className="text-white font-semibold truncate">
                {userInfo?.username || 'Sonic User'}
              </p>
              {userInfo?.hasFullAccess ? (
                <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full">
                  Full Access
                </span>
              ) : (
                <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full">
                  Session Only
                </span>
              )}
            </div>
            <p className="text-gray-400 text-xs truncate">
              {userInfo?.address?.slice(0, 10)}...{userInfo?.address?.slice(-8)}
            </p>
            <div className="flex items-center justify-between mt-1">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-green-400 text-xs">Sonic Wallet</span>
              </div>
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  {showDropdown ? (
                    <X size={16} />
                  ) : (
                    <>
                      <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                      <div className="w-1 h-1 bg-gray-400 rounded-full mx-1"></div>
                      <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                    </>
                  )}
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Dropdown Menu */}
        {showDropdown && (
          <div className="mt-3 pt-3 border-t border-gray-700 animate-slideDown">
            {/* Backup Status Messages */}
            {backupStatus === 'exporting' && (
              <div className="mb-2 p-2 bg-blue-500/20 border border-blue-500/50 rounded-lg">
                <p className="text-blue-400 text-xs text-center">Exporting backup...</p>
              </div>
            )}

            {backupStatus === 'success' && (
              <div className="mb-2 p-2 bg-green-500/20 border border-green-500/50 rounded-lg">
                <div className="flex items-center justify-center space-x-2">
                  <CheckCircle size={14} className="text-green-400" />
                  <p className="text-green-400 text-xs">Backup downloaded!</p>
                </div>
              </div>
            )}

            {backupStatus === 'error' && (
              <div className="mb-2 p-2 bg-red-500/20 border border-red-500/50 rounded-lg">
                <div className="flex items-center justify-center space-x-2">
                  <AlertCircle size={14} className="text-red-400" />
                  <p className="text-red-400 text-xs">Backup failed</p>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="space-y-1">
              <button
                onClick={handleExportBackup}
                disabled={backupStatus === 'exporting'}
                className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-300 hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50"
              >
                <div className="flex items-center space-x-2">
                  <Download size={14} />
                  <span>Download Backup</span>
                </div>
                <span className="text-xs text-gray-500">JSON</span>
              </button>

              <button
                onClick={handleLogout}
                className="w-full flex items-center space-x-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>

            {/* Network Info */}
            <div className="mt-3 pt-3 border-t border-gray-700">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Network</span>
                  <span className="text-green-400 font-semibold">{sonicNetwork?.name || 'Sonic Testnet'}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Chain ID</span>
                  <span className="text-cyan-400">{sonicNetwork?.chainId || 14601}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Gas</span>
                  <span className="text-green-400">Sponsored ✓</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Wallet Type</span>
                  <span className="text-purple-400">Password-Based</span>
                </div>
              </div>
            </div>

            {/* Important Note */}
            <div className="mt-3 pt-3 border-t border-gray-700">
              <p className="text-yellow-400 text-xs text-center">
                ⚠️ Password = Wallet Access
              </p>
              <p className="text-gray-400 text-xs text-center mt-1">
                Store password securely
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Add CSS animation */}
      <style jsx>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-slideDown {
          animation: slideDown 0.2s ease-out;
        }
      `}</style>
    </div>
  );
}