import { useState } from 'react';
import { Wallet, LogOut, User, Settings, Copy, Check } from 'lucide-react';
import { useWallet } from '../context/WalletContext';

export default function ConnectionStatus() {
  const {
    isConnected,
    walletAddress,
    setShowWalletModal,
    disconnectWallet,
    walletType
  } = useWallet();

  const [showDropdown, setShowDropdown] = useState(false);
  const [copied, setCopied] = useState(false);

  const shortenAddress = (address) => {
    if (!address) return '';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const copyAddress = async () => {
    if (walletAddress) {
      await navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleProfileManagement = () => {
    // Navigate to profile page or open profile settings
    if (typeof window !== 'undefined') {
      window.location.href = `/profile/${walletAddress}`;
    }
    setShowDropdown(false);
  };

  // ADD THESE MISSING FUNCTIONS:
  const getWalletDisplayName = () => {
    switch (walletType) {
      case 'metamask':
        return 'MetaMask';
      case 'trustwallet':
        return 'Trust Wallet';
      case 'sonic':
        return 'Sonic Wallet';
      default:
        return 'Wallet';
    }
  };

  const getWalletIcon = () => {
    switch (walletType) {
      case 'metamask':
        return '🦊';
      case 'trustwallet':
        return '🛡️';
      case 'sonic':
        return '⚡';
      default:
        return '👛';
    }
  };

  const getConnectionBadgeColor = () => {
    switch (walletType) {
      case 'metamask':
        return 'from-orange-500 to-yellow-500';
      case 'trustwallet':
        return 'from-blue-600 to-cyan-500';
      case 'sonic':
        return 'from-cyan-500 to-purple-500';
      default:
        return 'from-green-500 to-cyan-500';
    }
  };

  const getWalletBadge = () => {
    switch (walletType) {
      case 'metamask':
        return { text: 'MetaMask', color: 'bg-orange-500' };
      case 'trustwallet':
        return { text: 'Trust Wallet', color: 'bg-blue-600' };
      case 'sonic':
        return { text: 'Sonic Wallet', color: 'bg-cyan-500' };
      default:
        return { text: 'Connected', color: 'bg-green-500' };
    }
  };

  if (!isConnected) {
    return (
      <button
        onClick={() => setShowWalletModal(true)}
        className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-cyan-400 to-purple-500 hover:from-cyan-500 hover:to-purple-600 rounded-2xl transition-all duration-300 hover:scale-105 shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 animate-pulse-glow group"
      >
        <Wallet size={20} className="text-white" />
        <span className="text-sm font-bold text-white">Connect Wallet</span>
      </button>
    );
  }

  const walletBadge = getWalletBadge();

  return (
    <div className="relative">
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className={`flex items-center space-x-3 px-6 py-3 bg-gradient-to-r ${getConnectionBadgeColor()} rounded-2xl transition-all duration-300 hover:scale-105 shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 group`}
      >
        <span className="text-white text-lg font-bold">{getWalletIcon()}</span>
        <div className="text-left">
          <div className="flex items-center space-x-2">
            <span className="text-sm font-bold text-white">{shortenAddress(walletAddress)}</span>
            <div className={`px-2 py-1 ${walletBadge.color} rounded-full text-xs text-white font-medium`}>
              {walletBadge.text}
            </div>
          </div>
        </div>
      </button>

      {showDropdown && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-gray-900 border border-cyan-400/30 rounded-2xl shadow-2xl shadow-cyan-500/20 z-50 backdrop-blur-xl">
          {/* Header Section */}
          <div className="p-4 border-b border-cyan-400/20">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-cyan-300 font-medium">Connected with {getWalletDisplayName()}</p>
              <div className={`px-2 py-1 ${walletBadge.color} rounded-full text-xs text-white font-medium`}>
                {walletBadge.text}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-sm font-mono text-white truncate">{walletAddress}</p>
              <button
                onClick={copyAddress}
                className="flex items-center space-x-1 px-2 py-1 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors ml-2"
                title="Copy address"
              >
                {copied ? (
                  <Check size={12} className="text-green-400" />
                ) : (
                  <Copy size={12} className="text-gray-400" />
                )}
                <span className="text-xs text-gray-400">{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="p-2 space-y-1">
            <button
              onClick={handleProfileManagement}
              className="flex items-center space-x-3 w-full px-3 py-3 text-cyan-400 hover:bg-cyan-500/10 rounded-xl transition-all duration-200 hover:scale-[1.02] group"
            >
              <User size={18} className="text-cyan-400" />
              <div className="text-left">
                <span className="text-sm font-medium text-white">View Profile</span>
                <p className="text-xs text-cyan-300">Manage your public profile</p>
              </div>
            </button>

            <button
              onClick={() => {
                // Add settings functionality here
                setShowDropdown(false);
              }}
              className="flex items-center space-x-3 w-full px-3 py-3 text-purple-400 hover:bg-purple-500/10 rounded-xl transition-all duration-200 hover:scale-[1.02] group"
            >
              <Settings size={18} className="text-purple-400" />
              <div className="text-left">
                <span className="text-sm font-medium text-white">Settings</span>
                <p className="text-xs text-purple-300">Preferences & configuration</p>
              </div>
            </button>
          </div>

          {/* Disconnect Button */}
          <div className="p-2 border-t border-cyan-400/20">
            <button
              onClick={() => {
                disconnectWallet();
                setShowDropdown(false);
              }}
              className="flex items-center space-x-3 w-full px-3 py-3 text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200 hover:scale-[1.02] group"
            >
              <LogOut size={18} className="text-red-400" />
              <div className="text-left">
                <span className="text-sm font-medium text-white">Disconnect</span>
                <p className="text-xs text-red-300">Disconnect your wallet</p>
              </div>
            </button>
          </div>

          {/* Network Info */}
          <div className="p-3 bg-gray-800/50 rounded-b-2xl border-t border-cyan-400/10">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400">Network:</span>
              <span className="text-green-400 font-mono">Sonic Testnet</span>
            </div>
            <div className="flex items-center justify-between text-xs mt-1">
              <span className="text-gray-400">Status:</span>
              <span className="text-green-400 font-medium">● Connected</span>
            </div>
          </div>
        </div>
      )}

      {/* Backdrop for closing dropdown */}
      {showDropdown && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowDropdown(false)}
        />
      )}
    </div>
  );
}