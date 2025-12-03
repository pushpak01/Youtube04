// components/profile/DisconnectModal.js
import { LogOut } from 'lucide-react';

export default function DisconnectModal({ isOpen, onClose, onDisconnect }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="card-holographic max-w-md w-full p-8 border border-red-500/30 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-red-500/10 to-pink-500/10 rounded-3xl"></div>

        <div className="text-center relative z-10">
          <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/30">
            <LogOut size={32} className="text-red-400" />
          </div>

          <h3 className="text-2xl font-bold text-white mb-3">Disconnect Wallet?</h3>
          <p className="text-gray-400 mb-8 leading-relaxed">
            You will be signed out of your wallet connection. Don't worry, your profile and data will be saved. You can reconnect anytime.
          </p>

          <div className="flex space-x-4">
            <button
              onClick={onClose}
              className="flex-1 py-4 bg-gray-700 hover:bg-gray-600 text-white font-semibold rounded-xl transition-all duration-300 hover:scale-105 border border-gray-600"
            >
              Cancel
            </button>
            <button
              onClick={onDisconnect}
              className="flex-1 py-4 bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 text-white font-semibold rounded-xl transition-all duration-300 hover:scale-105 flex items-center justify-center space-x-2 border border-red-500/50"
            >
              <LogOut size={20} />
              <span>Disconnect</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}