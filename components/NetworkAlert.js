import { AlertCircle, Wifi, CheckCircle } from 'lucide-react';
import { useSonicWallet } from '../context/SonicWalletContext';

export default function NetworkAlert() {
  const { isCorrectNetwork, currentNetwork } = useSonicWallet();

  // With Sonic deterministic wallets, we're always on the correct network
  if (isCorrectNetwork) return null;

  // This should rarely happen, but keep as safety
  return (
    <div className="fixed bottom-4 right-4 z-40 animate-pulse">
      <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-lg p-4 max-w-sm">
        <div className="flex items-start space-x-3">
          <AlertCircle className="text-yellow-400 mt-0.5 flex-shrink-0" size={20} />
          <div>
            <h4 className="text-white font-semibold">Network Issue</h4>
            <p className="text-yellow-300 text-sm mt-1">
              You should be on Sonic Testnet (14601).
              Current network: {currentNetwork || 'Unknown'}
            </p>
            <div className="mt-2 flex items-center space-x-2 text-yellow-300">
              <Wifi size={14} />
              <span className="text-xs">Sonic deterministic wallets work on any network</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}