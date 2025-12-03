import { useState } from 'react';
import { X, Wallet, Smartphone, ExternalLink, Shield, AlertCircle, RefreshCw, Wifi } from 'lucide-react';
import { useWallet } from '../context/WalletContext';

export default function WalletSelectionModal() {
  const {
    showWalletModal,
    setShowWalletModal,
    connectMetaMask,
    connectTrustWallet,
    setupSonicConnection,
    isMetaMaskInstalled,
    isTrustWalletInstalled
  } = useWallet();

  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const handleMetaMaskConnect = async () => {
    try {
      setIsConnecting(true);
      setError('');

      // Check if MetaMask is actually installed
      if (!isMetaMaskInstalled()) {
        window.open('https://metamask.io/download/', '_blank');
        return;
      }

      await connectMetaMask();
      setRetryCount(0);
    } catch (err) {
      setError(err.message || 'Failed to connect to MetaMask');
      setRetryCount(prev => prev + 1);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleTrustWalletConnect = async () => {
    try {
      setIsConnecting(true);
      setError('');

      // Check if Trust Wallet is actually installed
      if (!isTrustWalletInstalled()) {
        window.open('https://trustwallet.com/download', '_blank');
        return;
      }

      await connectTrustWallet();
      setRetryCount(0);
    } catch (err) {
      setError(err.message || 'Failed to connect to Trust Wallet');
      setRetryCount(prev => prev + 1);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSonicConnect = () => {
    setupSonicConnection();
  };

  const installMetaMask = () => {
    window.open('https://metamask.io/download/', '_blank');
  };

  const installTrustWallet = () => {
    window.open('https://trustwallet.com/download', '_blank');
  };

  const handleRetry = () => {
    setError('');
    setRetryCount(0);
  };

  const handleClose = () => {
    setShowWalletModal(false);
    setError('');
    setRetryCount(0);
  };

  if (!showWalletModal) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-2xl max-w-md w-full p-6 border border-gray-700">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-white">Connect Wallet</h3>
            <p className="text-gray-400 text-sm mt-1">
              Choose your preferred wallet to continue
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-800 rounded-full transition-colors"
            disabled={isConnecting}
          >
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        {/* Network Info */}
        <div className="mb-4 p-3 bg-cyan-500/20 border border-cyan-500/50 rounded-lg">
          <div className="flex items-center space-x-2">
            <Wifi size={16} className="text-cyan-400" />
            <span className="text-cyan-400 text-sm font-medium">Automatic Network Setup</span>
          </div>
          <p className="text-cyan-300 text-xs mt-1">
            We'll automatically switch you to Sonic Testnet when you connect
          </p>
        </div>

        {/* Security Badge */}
        <div className="mb-4 p-3 bg-green-500/20 border border-green-500/50 rounded-lg">
          <div className="flex items-center space-x-2">
            <Shield size={16} className="text-green-400" />
            <span className="text-green-400 text-sm font-medium">Secure Connection</span>
          </div>
          <p className="text-green-300 text-xs mt-1">
            Your wallet connection is encrypted and secure
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg">
            <div className="flex items-start space-x-2">
              <AlertCircle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-red-400 text-sm">{error}</p>
                {retryCount > 0 && (
                  <div className="mt-2 flex items-center space-x-2">
                    <button
                      onClick={handleRetry}
                      className="text-red-300 text-xs hover:text-red-200 underline flex items-center space-x-1"
                    >
                      <RefreshCw size={12} />
                      <span>Try again</span>
                    </button>
                    <span className="text-red-400 text-xs">•</span>
                    <button
                      onClick={handleClose}
                      className="text-red-300 text-xs hover:text-red-200 underline"
                    >
                      Close and retry
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Wallet Options */}
        <div className="space-y-3">
          {/* MetaMask Option */}
          <button
            onClick={isMetaMaskInstalled() ? handleMetaMaskConnect : installMetaMask}
            disabled={isConnecting}
            className="w-full flex items-center justify-between p-4 bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/50 rounded-xl transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 group"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                <Wallet size={20} className="text-white" />
              </div>
              <div className="text-left">
                <p className="text-white font-semibold">MetaMask</p>
                <p className="text-orange-300 text-sm">
                  {isMetaMaskInstalled() ? 'Browser wallet - Click to connect' : 'Install MetaMask'}
                </p>
              </div>
            </div>
            {!isMetaMaskInstalled() ? (
              <ExternalLink size={16} className="text-orange-300" />
            ) : isConnecting ? (
              <div className="w-5 h-5 border-2 border-orange-300 border-t-transparent rounded-full animate-spin" />
            ) : (
              <div className="w-2 h-2 bg-orange-400 rounded-full" />
            )}
          </button>

          {/* Trust Wallet Option */}
          <button
            onClick={isTrustWalletInstalled() ? handleTrustWalletConnect : installTrustWallet}
            disabled={isConnecting}
            className="w-full flex items-center justify-between p-4 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/50 rounded-xl transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 group"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                <Shield size={20} className="text-white" />
              </div>
              <div className="text-left">
                <p className="text-white font-semibold">Trust Wallet</p>
                <p className="text-blue-300 text-sm">
                  {isTrustWalletInstalled() ? 'Mobile & Browser - Click to connect' : 'Install Trust Wallet'}
                </p>
              </div>
            </div>
            {!isTrustWalletInstalled() ? (
              <ExternalLink size={16} className="text-blue-300" />
            ) : isConnecting ? (
              <div className="w-5 h-5 border-2 border-blue-300 border-t-transparent rounded-full animate-spin" />
            ) : (
              <div className="w-2 h-2 bg-blue-400 rounded-full" />
            )}
          </button>

          {/* Sonic Wallet Option */}
          <button
            onClick={handleSonicConnect}
            disabled={isConnecting}
            className="w-full flex items-center justify-between p-4 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/50 rounded-xl transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 group"
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                <Smartphone size={20} className="text-white" />
              </div>
              <div className="text-left">
                <p className="text-white font-semibold">Sonic Wallet</p>
                <p className="text-purple-300 text-sm">Mobile wallet</p>
              </div>
            </div>
            <div className="w-2 h-2 bg-purple-400 rounded-full" />
          </button>
        </div>

        {/* Network Requirements */}
        <div className="mt-4 p-3 bg-gray-800/50 rounded-lg border border-gray-600/50">
          <p className="text-gray-400 text-xs text-center">
            <span className="text-green-400">Required Network:</span> Sonic Testnet (14601)
          </p>
          <p className="text-gray-400 text-xs text-center mt-1">
            We'll automatically add and switch to Sonic Testnet for you
          </p>
        </div>

        {/* Signature Info */}
        <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
          <div className="flex items-start space-x-2">
            <AlertCircle size={14} className="text-blue-400 mt-0.5 flex-shrink-0" />
            <p className="text-blue-300 text-xs">
              You'll be asked to approve network switching and sign a message to verify ownership.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-gray-700">
          <p className="text-gray-400 text-xs text-center">
            By connecting your wallet, you agree to our{' '}
            <a href="#" className="text-cyan-400 hover:text-cyan-300 underline">Terms of Service</a>{' '}
            and{' '}
            <a href="#" className="text-cyan-400 hover:text-cyan-300 underline">Privacy Policy</a>
          </p>
        </div>
      </div>
    </div>
  );
}