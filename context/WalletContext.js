import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { SONIC_TESTNET, isSonicNetwork, getCurrentNetwork } from '../utils/networks';

const WalletContext = createContext();

export function WalletProvider({ children }) {
  const [isConnected, setIsConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [connectionSession, setConnectionSession] = useState(null);
  const [showQRModal, setShowQRModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [walletType, setWalletType] = useState(null);
  const [isSigning, setIsSigning] = useState(false);
  const [currentNetwork, setCurrentNetwork] = useState(null);
  const [isCorrectNetwork, setIsCorrectNetwork] = useState(false);

  // Refs to track pending requests
  const pendingSignatureRef = useRef(null);
  const isProcessingRef = useRef(false);

  // Check if MetaMask is installed - IMPROVED
  const isMetaMaskInstalled = () => {
    if (typeof window === 'undefined') return false;

    // Multiple ways to detect MetaMask
    if (window.ethereum?.isMetaMask) {
      return true;
    }

    // Check in providers array
    if (window.ethereum?.providers) {
      return window.ethereum.providers.some(provider => provider.isMetaMask);
    }

    // Check for MetaMask specific methods
    if (window.ethereum && typeof window.ethereum.request === 'function') {
      // Additional check: see if it has MetaMask specific properties
      if (window.ethereum.isMetaMask !== false) { // Not explicitly false
        return true;
      }
    }

    return false;
  };

  // Check if Trust Wallet is installed - IMPROVED
  const isTrustWalletInstalled = () => {
    if (typeof window === 'undefined') return false;

    // Multiple ways to detect Trust Wallet
    if (window.ethereum?.isTrust) {
      return true;
    }

    // Check trustwallet object
    if (window.trustwallet) {
      return true;
    }

    // Check in providers array
    if (window.ethereum?.providers) {
      return window.ethereum.providers.some(provider => provider.isTrust);
    }

    return false;
  };

  // Get MetaMask provider - SIMPLIFIED AND IMPROVED
  const getMetaMaskProvider = () => {
    if (typeof window === 'undefined') return null;

    try {
      console.log('🔍 Looking for MetaMask provider...');
      console.log('window.ethereum:', window.ethereum);
      console.log('providers:', window.ethereum?.providers);

      // Strategy 1: If there are multiple providers, find MetaMask
      if (window.ethereum?.providers) {
        const metaMaskProvider = window.ethereum.providers.find(provider =>
          provider.isMetaMask
        );

        if (metaMaskProvider) {
          console.log('✅ Found MetaMask in providers array');
          return metaMaskProvider;
        }
      }

      // Strategy 2: If the main provider is MetaMask
      if (window.ethereum?.isMetaMask) {
        console.log('✅ Main provider is MetaMask');
        return window.ethereum;
      }

      // Strategy 3: If only one provider exists, use it (likely MetaMask)
      if (window.ethereum && !window.ethereum.providers) {
        console.log('✅ Single provider detected, assuming MetaMask');
        return window.ethereum;
      }

      // Strategy 4: Last resort - check if any provider responds
      if (window.ethereum) {
        console.log('⚠️ Using fallback - testing provider');
        return window.ethereum;
      }

      console.log('❌ No suitable provider found');
      return null;
    } catch (error) {
      console.error('❌ Error getting MetaMask provider:', error);
      return null;
    }
  };

  // Get Trust Wallet provider - SIMPLIFIED
  const getTrustWalletProvider = () => {
    if (typeof window === 'undefined') return null;

    try {
      console.log('🔍 Looking for Trust Wallet provider...');

      // Strategy 1: If there are multiple providers, find Trust Wallet
      if (window.ethereum?.providers) {
        const trustProvider = window.ethereum.providers.find(provider =>
          provider.isTrust
        );

        if (trustProvider) {
          console.log('✅ Found Trust Wallet in providers array');
          return trustProvider;
        }
      }

      // Strategy 2: If the main provider is Trust Wallet
      if (window.ethereum?.isTrust) {
        console.log('✅ Main provider is Trust Wallet');
        return window.ethereum;
      }

      // Strategy 3: Check trustwallet object
      if (window.trustwallet) {
        console.log('✅ Found Trust Wallet via legacy object');
        return window.trustwallet;
      }

      console.log('❌ No Trust Wallet provider found');
      return null;
    } catch (error) {
      console.error('❌ Error getting Trust Wallet provider:', error);
      return null;
    }
  };

  // Test if provider is responsive
  const testProvider = async (provider) => {
    try {
      if (!provider) return false;
      await provider.request({ method: 'net_version' });
      return true;
    } catch (error) {
      console.log('❌ Provider test failed:', error.message);
      return false;
    }
  };

  // Check if connected to Sonic Testnet
  const checkIsSonicNetwork = async (provider) => {
    try {
      if (!provider) return false;
      const chainId = await provider.request({ method: 'eth_chainId' });
      const isSonic = isSonicNetwork(chainId);
      console.log('🌐 Network check:', { chainId, isSonic });
      return isSonic;
    } catch (error) {
      console.error('Error checking network:', error);
      return false;
    }
  };

  // Add Sonic Testnet to wallet
  const addSonicNetwork = async (provider) => {
    try {
      console.log('➕ Adding Sonic Testnet to wallet...');
      await provider.request({
        method: 'wallet_addEthereumChain',
        params: [SONIC_TESTNET],
      });
      console.log('✅ Sonic Testnet added successfully');
      return true;
    } catch (error) {
      console.error('❌ Error adding Sonic network:', error);
      if (error.code === 4001) {
        throw new Error('You rejected adding Sonic Testnet to your wallet');
      }
      throw new Error('Failed to add Sonic Testnet to your wallet');
    }
  };

  // Switch to Sonic Testnet
  const switchToSonicNetwork = async (provider) => {
    try {
      console.log('🔄 Switching to Sonic Testnet...');
      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: SONIC_TESTNET.chainId }],
      });
      console.log('✅ Switched to Sonic Testnet successfully');
      return true;
    } catch (error) {
      console.error('❌ Error switching network:', error);

      // If network is not added, add it first
      if (error.code === 4902) {
        console.log('📝 Sonic Testnet not found, adding it...');
        return await addSonicNetwork(provider);
      }

      if (error.code === 4001) {
        throw new Error('You rejected switching to Sonic Testnet');
      }

      throw new Error('Failed to switch to Sonic Testnet. Please try again.');
    }
  };

  // Force disconnect from all providers before connecting to a new one
  const forceDisconnectAllProviders = async () => {
    if (typeof window === 'undefined') return;

    console.log('🔄 Force disconnecting all providers...');

    try {
      // Get all possible providers
      const providers = [];

      if (window.ethereum?.providers) {
        providers.push(...window.ethereum.providers);
      } else if (window.ethereum) {
        providers.push(window.ethereum);
      }

      if (window.trustwallet) {
        providers.push(window.trustwallet);
      }

      // Try to disconnect from each provider
      for (const provider of providers) {
        try {
          if (provider.disconnect && typeof provider.disconnect === 'function') {
            await provider.disconnect();
            console.log('✅ Disconnected from provider');
          }
          if (provider.close && typeof provider.close === 'function') {
            await provider.close();
            console.log('✅ Closed provider connection');
          }
        } catch (error) {
          console.log('ℹ️ Could not disconnect from provider:', error.message);
        }
      }

      // Clear any stored connections
      localStorage.removeItem('walletConnection');

      // Add a small delay to ensure disconnection is complete
      await new Promise(resolve => setTimeout(resolve, 500));

    } catch (error) {
      console.log('ℹ️ Error during force disconnect:', error.message);
    }
  };

  // Check if wallet is still connected and responsive
  const checkWalletConnection = async (provider) => {
    try {
      if (!provider) return false;
      const accounts = await provider.request({ method: 'eth_accounts' });
      return accounts.length > 0;
    } catch (error) {
      console.error('❌ Wallet connection check failed:', error);
      return false;
    }
  };

  // Generate unique session ID for Sonic
  const generateSessionId = () => {
    return `sonic_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  // Generate QR code data for SonicWallet
  const generateQRData = () => {
    const sessionId = generateSessionId();
    const payload = {
      type: 'sonic_youtube_connection',
      version: '1.0',
      dappName: 'Sonic YouTube',
      dappUrl: typeof window !== 'undefined' ? window.location.origin : '',
      chains: [14601],
      methods: ['sonic_signMessage', 'sonic_signTransaction'],
      sessionId: sessionId,
      timestamp: Date.now(),
      callbackUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/api/connection`
    };

    sessionStorage.setItem(`sonic_session_${sessionId}`, JSON.stringify({
      ...payload,
      status: 'pending',
      connectedAt: null,
      walletAddress: null
    }));

    return JSON.stringify(payload);
  };

  // MetaMask connection - UPDATED WITH NETWORK SWITCHING
  const connectMetaMask = async () => {
    try {
      console.log('🦊 Connecting to MetaMask...');

      // First, force disconnect from all providers
      await forceDisconnectAllProviders();

      // Get MetaMask provider with multiple fallback strategies
      let provider = getMetaMaskProvider();

      if (!provider) {
        // Final fallback: use window.ethereum directly
        if (window.ethereum) {
          console.log('⚠️ Using window.ethereum as fallback provider');
          provider = window.ethereum;
        } else {
          throw new Error('MetaMask not found. Please install MetaMask.');
        }
      }

      console.log('✅ Using provider:', provider);

      // Check if we're on Sonic Testnet, if not, switch
      const isSonic = await checkIsSonicNetwork(provider);
      if (!isSonic) {
        console.log('🌐 Not on Sonic Testnet, prompting user to switch...');
        await switchToSonicNetwork(provider);

        // Wait for network switch to complete
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Verify we're now on Sonic
        const verifiedSonic = await checkIsSonicNetwork(provider);
        if (!verifiedSonic) {
          throw new Error('Failed to switch to Sonic Testnet. Please switch manually.');
        }
      }

      // Test if provider is responsive
      const isResponsive = await testProvider(provider);
      if (!isResponsive) {
        throw new Error('MetaMask is not responding. Please check your wallet and try again.');
      }

      // Request accounts
      console.log('🔄 Requesting accounts from provider...');
      const accounts = await Promise.race([
        provider.request({
          method: 'eth_requestAccounts',
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Connection timeout. Please check your wallet.')), 15000)
        )
      ]);

      if (accounts.length > 0) {
        const address = accounts[0];
        setIsConnected(true);
        setWalletAddress(address);
        setWalletType('metamask');
        setShowWalletModal(false);

        // Update network status
        const networkId = await getCurrentNetwork(provider);
        setCurrentNetwork(networkId);
        setIsCorrectNetwork(isSonicNetwork(networkId));

        localStorage.setItem('walletConnection', JSON.stringify({
          type: 'metamask',
          address: address,
          connectedAt: Date.now(),
          network: networkId
        }));

        console.log('✅ SUCCESS: Connected to wallet:', address);
        return address;
      } else {
        throw new Error('No accounts found. Please ensure you have accounts in your wallet.');
      }
    } catch (error) {
      console.error('❌ Connection error:', error);

      if (error.code === 4001) {
        throw new Error('Connection was rejected. Please approve the connection request.');
      } else if (error.message.includes('timeout')) {
        throw new Error('Connection timed out. Please check your wallet.');
      } else {
        throw new Error(`Connection failed: ${error.message}`);
      }
    }
  };

  // Trust Wallet connection - UPDATED WITH NETWORK SWITCHING
  const connectTrustWallet = async () => {
    try {
      console.log('🛡️ Connecting to Trust Wallet...');

      // First, force disconnect from all providers
      await forceDisconnectAllProviders();

      // Get Trust Wallet provider
      const provider = getTrustWalletProvider();
      if (!provider) {
        throw new Error('Trust Wallet not found. Please install Trust Wallet.');
      }

      console.log('✅ Using Trust Wallet provider:', provider);

      // Check if we're on Sonic Testnet, if not, switch
      const isSonic = await checkIsSonicNetwork(provider);
      if (!isSonic) {
        console.log('🌐 Not on Sonic Testnet, prompting user to switch...');
        await switchToSonicNetwork(provider);

        // Wait for network switch to complete
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Verify we're now on Sonic
        const verifiedSonic = await checkIsSonicNetwork(provider);
        if (!verifiedSonic) {
          throw new Error('Failed to switch to Sonic Testnet. Please switch manually.');
        }
      }

      // Test if provider is responsive
      const isResponsive = await testProvider(provider);
      if (!isResponsive) {
        throw new Error('Trust Wallet is not responding. Please check your wallet and try again.');
      }

      // Request accounts
      console.log('🔄 Requesting accounts from Trust Wallet...');
      const accounts = await Promise.race([
        provider.request({
          method: 'eth_requestAccounts',
        }),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Trust Wallet connection timeout. Please check your wallet.')), 15000)
        )
      ]);

      if (accounts.length > 0) {
        const address = accounts[0];
        setIsConnected(true);
        setWalletAddress(address);
        setWalletType('trustwallet');
        setShowWalletModal(false);

        // Update network status
        const networkId = await getCurrentNetwork(provider);
        setCurrentNetwork(networkId);
        setIsCorrectNetwork(isSonicNetwork(networkId));

        localStorage.setItem('walletConnection', JSON.stringify({
          type: 'trustwallet',
          address: address,
          connectedAt: Date.now(),
          network: networkId
        }));

        console.log('✅ SUCCESS: Connected to Trust Wallet:', address);
        return address;
      } else {
        throw new Error('No accounts found in Trust Wallet. Please ensure you have accounts in your wallet.');
      }
    } catch (error) {
      console.error('❌ Trust Wallet connection error:', error);

      if (error.code === 4001) {
        throw new Error('Trust Wallet connection was rejected. Please approve the connection request.');
      } else if (error.message.includes('timeout')) {
        throw new Error('Trust Wallet connection timed out. Please check your wallet.');
      } else {
        throw new Error(`Trust Wallet connection failed: ${error.message}`);
      }
    }
  };

  // Sonic connection setup
  const setupSonicConnection = () => {
    setWalletType('sonic');
    setShowQRModal(true);
    setShowWalletModal(false);
  };

  // Check connection status for Sonic
  const checkConnectionStatus = async (sessionId) => {
    try {
      const sessionKey = `sonic_session_${sessionId}`;
      const sessionData = sessionStorage.getItem(sessionKey);

      if (sessionData) {
        const session = JSON.parse(sessionData);
        if (session.status === 'connected' && session.walletAddress) {
          setIsConnected(true);
          setWalletAddress(session.walletAddress);
          setConnectionSession(session);
          setWalletType('sonic');
          setCurrentNetwork(14601);
          setIsCorrectNetwork(true);

          localStorage.setItem('walletConnection', JSON.stringify({
            type: 'sonic',
            address: session.walletAddress,
            connectedAt: Date.now(),
            sessionId: sessionId,
            network: 14601
          }));

          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Error checking connection status:', error);
      return false;
    }
  };

  // Auto-reconnect on page load
  useEffect(() => {
    const reconnectWallet = async () => {
      try {
        const storedConnection = localStorage.getItem('walletConnection');
        if (storedConnection) {
          const connection = JSON.parse(storedConnection);
          console.log('🔄 Attempting to reconnect wallet:', connection.type);

          if (connection.type === 'metamask') {
            const provider = getMetaMaskProvider() || window.ethereum;
            if (provider) {
              const accounts = await provider.request({ method: 'eth_accounts' });
              if (accounts.length > 0 && accounts[0].toLowerCase() === connection.address.toLowerCase()) {
                setIsConnected(true);
                setWalletAddress(accounts[0]);
                setWalletType('metamask');

                // Update network status
                const networkId = await getCurrentNetwork(provider);
                setCurrentNetwork(networkId);
                setIsCorrectNetwork(isSonicNetwork(networkId));

                console.log('✅ Auto-reconnected to MetaMask');
              } else {
                console.log('❌ No matching accounts found for MetaMask');
                localStorage.removeItem('walletConnection');
              }
            } else {
              console.log('❌ MetaMask provider not available for reconnect');
              localStorage.removeItem('walletConnection');
            }
          } else if (connection.type === 'trustwallet') {
            const provider = getTrustWalletProvider();
            if (provider) {
              const accounts = await provider.request({ method: 'eth_accounts' });
              if (accounts.length > 0 && accounts[0].toLowerCase() === connection.address.toLowerCase()) {
                setIsConnected(true);
                setWalletAddress(accounts[0]);
                setWalletType('trustwallet');

                // Update network status
                const networkId = await getCurrentNetwork(provider);
                setCurrentNetwork(networkId);
                setIsCorrectNetwork(isSonicNetwork(networkId));

                console.log('✅ Auto-reconnected to Trust Wallet');
              } else {
                console.log('❌ No matching accounts found for Trust Wallet');
                localStorage.removeItem('walletConnection');
              }
            } else {
              console.log('❌ Trust Wallet provider not available for reconnect');
              localStorage.removeItem('walletConnection');
            }
          } else if (connection.type === 'sonic' && connection.sessionId) {
            await checkConnectionStatus(connection.sessionId);
          }
        }
      } catch (error) {
        console.error('Error reconnecting wallet:', error);
        localStorage.removeItem('walletConnection');
      }
    };

    reconnectWallet();
  }, []);

  // Disconnect wallet
  const disconnectWallet = async () => {
    try {
      await forceDisconnectAllProviders();
    } catch (error) {
      console.log('ℹ️ Error during wallet disconnection:', error.message);
    } finally {
      setIsConnected(false);
      setWalletAddress('');
      setConnectionSession(null);
      setWalletType(null);
      setIsSigning(false);
      setCurrentNetwork(null);
      setIsCorrectNetwork(false);

      // Clear any pending signatures
      pendingSignatureRef.current = null;
      isProcessingRef.current = false;

      localStorage.removeItem('walletConnection');

      Object.keys(sessionStorage).forEach(key => {
        if (key.startsWith('sonic_session_')) {
          sessionStorage.removeItem(key);
        }
      });

      console.log('🔌 Wallet disconnected');
    }
  };

  // Check if there's a pending signature request
  const hasPendingSignature = () => {
    return isProcessingRef.current;
  };

  // Clear pending signature
  const clearPendingSignature = () => {
    pendingSignatureRef.current = null;
    isProcessingRef.current = false;
    setIsSigning(false);
    console.log('🔄 Cleared pending signature state');
  };

  // Get appropriate provider based on wallet type
  const getProviderForWalletType = () => {
    switch (walletType) {
      case 'metamask':
        return getMetaMaskProvider() || window.ethereum;
      case 'trustwallet':
        return getTrustWalletProvider();
      default:
        return null;
    }
  };

  // Sign message
  const signMessage = async (message, purpose = 'authentication') => {
    if (!isConnected || !walletType) {
      throw new Error('Wallet not connected. Please reconnect your wallet.');
    }

    // Check if we're already processing a request
    if (isProcessingRef.current) {
      console.log('🚫 Blocking duplicate signature request - already processing');
      throw new Error('Please wait for the current signature request to complete.');
    }

    // Get the appropriate provider
    const provider = getProviderForWalletType();
    if (!provider) {
      throw new Error('Wallet provider not found. Please reconnect your wallet.');
    }

    // Check wallet connection before proceeding
    const isWalletConnected = await checkWalletConnection(provider);
    if (!isWalletConnected) {
      throw new Error('Wallet connection lost. Please check your wallet and try again.');
    }

    // Set processing flag IMMEDIATELY
    isProcessingRef.current = true;
    pendingSignatureRef.current = message;
    setIsSigning(true);

    console.log('📝 Starting signature request for purpose:', purpose);
    console.log('📝 Using wallet type:', walletType);

    try {
      if (walletType === 'metamask' || walletType === 'trustwallet') {
        try {
          // Add a short delay to ensure wallet is ready
          await new Promise(resolve => setTimeout(resolve, 500));

          console.log('🔄 Sending signature request to wallet...');
          const signature = await provider.request({
            method: 'personal_sign',
            params: [message, walletAddress],
          });

          console.log('✅ Signature received successfully for:', purpose);

          // Clear state immediately after success
          clearPendingSignature();

          return {
            message,
            signature,
            address: walletAddress,
            purpose
          };
        } catch (signError) {
          console.error('❌ Signature request failed:', signError);

          // Clear state on error
          clearPendingSignature();

          if (signError.code === 4001) {
            throw new Error('Signature request was rejected. Please approve the signature to continue.');
          } else if (signError.message?.includes('already pending')) {
            throw new Error('A signature request is already waiting in your wallet. Please check your wallet.');
          } else {
            throw new Error(`Signature failed: ${signError.message || 'Please check your wallet and try again.'}`);
          }
        }
      } else if (walletType === 'sonic') {
        // Sonic message signing (simulated)
        return new Promise((resolve, reject) => {
          const userConfirmed = window.confirm(
            `Sonic Wallet Signature Request (${purpose}):\n\nMessage: ${message}\n\nClick OK to sign or Cancel to deny.`
          );

          if (userConfirmed) {
            // Clear state on success
            clearPendingSignature();

            resolve({
              message,
              signature: `sonic_signature_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              address: walletAddress,
              purpose
            });
          } else {
            // Clear state on denial
            clearPendingSignature();
            reject(new Error(`User denied ${purpose} signature`));
          }
        });
      }
    } catch (error) {
      console.error('❌ Sign message error:', error);
      // Ensure we clear the state on any error
      clearPendingSignature();
      throw error;
    }
  };

  // Force clear pending signature (for manual recovery)
  const forceClearPendingSignature = () => {
    clearPendingSignature();
    console.log('🔄 Manual force clear of signature state');
  };

  // Switch network
  const switchNetwork = async (chainId) => {
    try {
      const provider = getProviderForWalletType();
      if (!provider) throw new Error('No wallet provider found');

      await provider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${chainId.toString(16)}` }],
      });
    } catch (error) {
      console.error('Error switching network:', error);
      throw error;
    }
  };

  // Listen for account changes
  useEffect(() => {
    const provider = getProviderForWalletType();
    if (provider && (walletType === 'metamask' || walletType === 'trustwallet')) {
      const handleAccountsChanged = (accounts) => {
        console.log('🔄 Accounts changed:', accounts);
        if (accounts.length === 0) {
          disconnectWallet();
        } else if (accounts[0] !== walletAddress) {
          setWalletAddress(accounts[0]);
          localStorage.setItem('walletConnection', JSON.stringify({
            type: walletType,
            address: accounts[0],
            connectedAt: Date.now()
          }));
        }
      };

      const handleChainChanged = async (chainId) => {
        console.log('🔄 Chain changed:', chainId);
        const newNetworkId = parseInt(chainId);
        setCurrentNetwork(newNetworkId);
        setIsCorrectNetwork(isSonicNetwork(newNetworkId));

        // Update localStorage
        const storedConnection = localStorage.getItem('walletConnection');
        if (storedConnection) {
          const connection = JSON.parse(storedConnection);
          connection.network = newNetworkId;
          localStorage.setItem('walletConnection', JSON.stringify(connection));
        }
      };

      provider.on('accountsChanged', handleAccountsChanged);
      provider.on('chainChanged', handleChainChanged);

      return () => {
        provider.removeListener('accountsChanged', handleAccountsChanged);
        provider.removeListener('chainChanged', handleChainChanged);
      };
    }
  }, [walletType, walletAddress]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearPendingSignature();
    };
  }, []);

  return (
    <WalletContext.Provider value={{
      isConnected,
      walletAddress,
      connectionSession,
      showQRModal,
      setShowQRModal,
      showWalletModal,
      setShowWalletModal,
      walletType,
      isSigning,
      currentNetwork,
      isCorrectNetwork,
      hasPendingSignature,
      forceClearPendingSignature,
      generateQRData,
      checkConnectionStatus,
      connectMetaMask,
      connectTrustWallet,
      setupSonicConnection,
      disconnectWallet,
      signMessage,
      switchNetwork,
      switchToSonicNetwork,
      addSonicNetwork,
      checkIsSonicNetwork,
      isMetaMaskInstalled,
      isTrustWalletInstalled,
      setIsConnected,
      setWalletAddress,
      setConnectionSession
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}