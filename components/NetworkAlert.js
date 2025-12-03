import { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, X, RefreshCw } from 'lucide-react';
import { useWallet } from '../context/WalletContext';
import { NETWORK_NAMES } from '../utils/networks';

export default function NetworkAlert() {
  const {
    isConnected,
    currentNetwork,
    isCorrectNetwork,
    switchToSonicNetwork,
    getProviderForWalletType
  } = useWallet();

  const [isVisible, setIsVisible] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);

  useEffect(() => {
    if (isConnected && !isCorrectNetwork) {
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [isConnected, isCorrectNetwork]);

  const handleSwitchNetwork = async () => {
    try {
      setIsSwitching(true);
      const provider = getProviderForWalletType();
      if (provider) {
        await switchToSonicNetwork(provider);
        // The network change will be detected by the chainChanged listener
      }
    } catch (error) {
      console.error('Failed to switch network:', error);
      alert(`Failed to switch network: ${error.message}`);
    } finally {
      setIsSwitching(false);
    }
  };

  const getNetworkName = (chainId) => {
    return NETWORK_NAMES[chainId] || `Unknown Network (${chainId})`;
  };

  if (!isVisible) return null;

  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full mx-4 animate-fade-in">
      <div className="bg-yellow-500/95 backdrop-blur-sm border border-yellow-400 rounded-2xl p-4 shadow-2xl shadow-yellow-500/25">
        <div className="flex items-start space-x-3">
          <AlertTriangle size={24} className="text-yellow-800 mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <h4 className="text-yellow-900 font-bold text-sm mb-1">
              Wrong Network Detected
            </h4>
            <p className="text-yellow-800 text-sm mb-2">
              You're connected to <strong>{getNetworkName(currentNetwork)}</strong> but need to be on <strong>Sonic Testnet</strong> to use all features.
            </p>
            <div className="flex items-center space-x-2">
              <button
                onClick={handleSwitchNetwork}
                disabled={isSwitching}
                className="flex items-center space-x-2 px-4 py-2 bg-yellow-700 hover:bg-yellow-800 disabled:bg-yellow-600 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                {isSwitching ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Switching...</span>
                  </>
                ) : (
                  <span>Switch to Sonic Testnet</span>
                )}
              </button>
              <button
                onClick={() => setIsVisible(false)}
                disabled={isSwitching}
                className="px-3 py-2 bg-yellow-600/50 hover:bg-yellow-600 disabled:opacity-50 text-yellow-800 text-sm rounded-lg transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
          <button
            onClick={() => setIsVisible(false)}
            disabled={isSwitching}
            className="p-1 hover:bg-yellow-600/50 rounded transition-colors disabled:opacity-50"
          >
            <X size={16} className="text-yellow-800" />
          </button>
        </div>
      </div>
    </div>
  );
}