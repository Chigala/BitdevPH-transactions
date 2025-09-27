import React, { useState, useEffect } from 'react';
import { Box, Text, Newline, useInput } from 'ink';
import { NetworkSelector } from './NetworkSelector.js';
import { WalletSetup } from './WalletSetup.js';
import { WalletDashboard } from './WalletDashboard.js';
import { AppState, NetworkConfig, WalletInfo } from '../types/index.js';

export function App() {
  const [state, setState] = useState<AppState>({
    wallet: null,
    network: null,
    isLoading: false,
    error: null,
  });

  const handleNetworkSelected = (network: NetworkConfig) => {
    setState(prev => ({ ...prev, network, error: null }));
  };

  const handleWalletCreated = (wallet: WalletInfo) => {
    setState(prev => ({ ...prev, wallet, error: null }));
  };

  const handleError = (error: string) => {
    setState(prev => ({ ...prev, error }));
  };

  const handleLogout = () => {
    setState(prev => ({ ...prev, wallet: null, error: null }));
  };

  const clearError = () => {
    setState(prev => ({ ...prev, error: null }));
  };

  // Auto-clear info messages after 3 seconds
  useEffect(() => {
    if (state.error && state.error.includes('ℹ️')) {
      const timer = setTimeout(() => {
        clearError();
      }, 3000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [state.error]);

  // Handle key presses to clear error messages
  useInput((input, key) => {
    if (state.error) {
      clearError();
    }
  });

  if (state.error) {
    const isSuccess = state.error.includes('✅');
    const isInfo = state.error.includes('ℹ️');
    
    return (
      <Box flexDirection="column">
        <Text color={isSuccess ? "green" : isInfo ? "cyan" : "red"} bold>
          {isSuccess ? "Success:" : isInfo ? "Info:" : "Error:"}
        </Text>
        <Text>{state.error}</Text>
        <Newline />
        <Text dimColor>
          {isInfo 
            ? "Continuing in 3 seconds... (press any key to continue now)" 
            : isSuccess 
              ? "Press any key to continue..." 
              : "Press any key to continue..."}
        </Text>
      </Box>
    );
  }

  if (!state.network) {
    return <NetworkSelector onNetworkSelected={handleNetworkSelected} />;
  }

  if (!state.wallet) {
    return (
      <WalletSetup
        network={state.network}
        onWalletCreated={handleWalletCreated}
        onError={handleError}
      />
    );
  }

  return (
    <WalletDashboard
      wallet={state.wallet}
      network={state.network}
      onLogout={handleLogout}
      onError={handleError}
    />
  );
}