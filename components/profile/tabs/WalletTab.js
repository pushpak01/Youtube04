// components/profile/tabs/WalletTab.js
import { Wallet, Copy, CheckCircle, ExternalLink } from 'lucide-react';

export default function WalletTab({ address, copiedAddress, onCopyAddress }) {
  const formatAddress = (addr) => {
    if (!addr) return '';
    return `${addr.slice(0, 8)}...${addr.slice(-6)}`;
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-2xl font-bold mb-6 flex items-center space-x-3 text-cyan-400">
          <Wallet size={24} />
          <span>Wallet Address</span>
        </h3>

        <div className="bg-gray-900/30 p-6 rounded-2xl border border-cyan-400/20">
          <div className="relative">
            <code className="bg-gray-800/50 px-4 py-4 rounded-xl text-sm break-all border border-gray-700 font-mono backdrop-blur-sm block">
              {address}
            </code>

            <button
              onClick={onCopyAddress}
              className="absolute top-3 right-3 p-2 bg-cyan-500/20 hover:bg-cyan-500/30 rounded-lg transition-all duration-200 hover:scale-110 border border-cyan-400/50"
              title="Copy address"
            >
              {copiedAddress ? (
                <CheckCircle size={18} className="text-green-400" />
              ) : (
                <Copy size={18} className="text-cyan-400" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-gray-400">
              {copiedAddress ? 'Copied!' : formatAddress(address)}
            </span>
            <button
              onClick={() => window.open(`https://testnet.sonicscan.org/address/${address}`, '_blank')}
              className="flex items-center space-x-2 text-sm text-cyan-400 hover:text-cyan-300 transition-colors group"
            >
              <span>View on Explorer</span>
              <ExternalLink size={16} className="group-hover:scale-110 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}