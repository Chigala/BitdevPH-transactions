import React, { useState, useEffect } from 'react';
import { Box, Text, Newline, useInput } from 'ink';
import TextInput from 'ink-text-input';
import { WalletInfo, NetworkConfig,  } from '../types/index.js';
import { BitcoinWallet } from '../utils/wallet.js';

interface Props {
  wallet: WalletInfo;
  network: NetworkConfig;
  onLogout: () => void;
  onError: (error: string) => void;
}

export function WalletDashboard({ wallet, network, onLogout, onError }: Props) {
  const [mode, setMode] = useState<'dashboard' | 'send' | 'sending'>('dashboard');
  const [toAddress, setToAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [currentInput, setCurrentInput] = useState<'address' | 'amount'>('address');
  const [balance, setBalance] = useState(wallet.balance || 0);
  const [pendingBalance, setPendingBalance] = useState(wallet.pendingBalance || 0);
  const [isRefreshingBalance, setIsRefreshingBalance] = useState(false);

  const bitcoinWallet = new BitcoinWallet(network);

  useEffect(() => {
    const refreshBalance = async () => {
      try {
        const balanceData = await bitcoinWallet.getBalance(wallet.address);
        setBalance(balanceData.confirmed);
        setPendingBalance(balanceData.pending);
      } catch (error) {
        onError('Failed to refresh balance');
      }
    };
    
    const interval = setInterval(refreshBalance, 30000);
    return () => clearInterval(interval);
  }, [wallet.address]);

  useInput((input, key) => {
    if (mode === 'dashboard') {
      if (input === 's') {
        setMode('send');
      } else if (input === 'r') {
        refreshBalance();
      } else if (input === 'q') {
        onLogout();
      }
    }
    
    if (key.escape && mode === 'send') {
      setMode('dashboard');
      setToAddress('');
      setAmount('');
      setCurrentInput('address');
    }
  });

  const refreshBalance = async () => {
    setIsRefreshingBalance(true);
    try {
      const balanceData = await bitcoinWallet.getBalance(wallet.address);
      setBalance(balanceData.confirmed);
      setPendingBalance(balanceData.pending);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      
      // Don't show timeout errors as prominently - just log and keep old balance
      if (errorMsg.includes('timeout') || errorMsg.includes('Network error')) {
        console.warn('Balance refresh failed (keeping old balance):', errorMsg);
      } else {
        onError(`⚠️ Failed to refresh balance: ${errorMsg}`);
      }
    } finally {
      setIsRefreshingBalance(false);
    }
  };

  const handleAddressSubmit = () => {
    if (toAddress.trim()) {
      setCurrentInput('amount');
    }
  };

  const handleAmountSubmit = async () => {
    if (!amount.trim()) return;
    
    const amountSats = parseInt(amount);
    if (isNaN(amountSats) || amountSats <= 0) {
      onError('❌ Invalid amount - must be a positive number');
      return;
    }

    if (amountSats < 546) {
      onError('❌ Amount too small - minimum is 546 satoshis (dust limit)');
      return;
    }

    const totalBalance = balance + pendingBalance;
    if (amountSats > balance) {
      onError(`❌ Insufficient confirmed balance - you have ${balance.toLocaleString()} confirmed sats (${pendingBalance.toLocaleString()} pending), trying to send ${amountSats.toLocaleString()} sats`);
      return;
    }

    // Validate address format
    try {
      const script = await import('bitcoinjs-lib').then(lib => 
        lib.address.toOutputScript(toAddress, bitcoinWallet['network'])
      );
    } catch {
      onError('❌ Invalid recipient address format');
      return;
    }

    setMode('sending');
    
    try {
      const txHex = await bitcoinWallet.createTransaction(
        wallet.privateKey,
        toAddress,
        amountSats,
        10 
      );
      
      const txid = await bitcoinWallet.broadcastTransaction(txHex);
      
      setMode('dashboard');
      setToAddress('');
      setAmount('');
      setCurrentInput('address');
      
      onError(`✅ Transaction sent successfully!\n\nTXID: ${txid}\n\nView on explorer: ${network.name === 'testnet' ? 'https://mempool.space/testnet/tx/' : 'https://mempool.space/tx/'}${txid}`);
      
      // Refresh balance after a delay
      setTimeout(refreshBalance, 3000);
    } catch (error) {
      setMode('send');
      const errorMsg = error instanceof Error ? error.message : 'Transaction failed';
      onError(`❌ Transaction failed: ${errorMsg}`);
    }
  };

  if (mode === 'sending') {
    return (
      <Box flexDirection="column">
        <Text color="cyan" bold>
          ₿ Bitcoin Wallet ({network.name})
        </Text>
        <Newline />
        <Text color="yellow">📡 Broadcasting transaction...</Text>
        <Text dimColor>Please wait...</Text>
      </Box>
    );
  }

  if (mode === 'send') {
    return (
      <Box flexDirection="column">
        <Text color="cyan" bold>
          📤 Send Bitcoin ({network.name})
        </Text>
        <Newline />
        <Text>Address: {wallet.address}</Text>
        <Text>Confirmed: {balance.toLocaleString()} sats</Text>
        {pendingBalance > 0 && <Text color="yellow">Pending: +{pendingBalance.toLocaleString()} sats</Text>}
        <Text>Total: {(balance + pendingBalance).toLocaleString()} sats</Text>
        <Newline />
        
        {currentInput === 'address' ? (
          <>
            <Text>Recipient address:</Text>
            <Box>
              <Text color="green">{'> '}</Text>
              <TextInput
                value={toAddress}
                onChange={setToAddress}
                onSubmit={handleAddressSubmit}
                placeholder="Enter Bitcoin address..."
              />
            </Box>
          </>
        ) : (
          <>
            <Text>To: {toAddress}</Text>
            <Text>Amount (satoshis):</Text>
            <Box>
              <Text color="green">{'> '}</Text>
              <TextInput
                value={amount}
                onChange={setAmount}
                onSubmit={handleAmountSubmit}
                placeholder="Enter amount in satoshis..."
              />
            </Box>
          </>
        )}
        
        <Newline />
        <Text dimColor>Press ESC to cancel • Enter to continue</Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column">
      <Text color="cyan" bold>
        ₿ Bitcoin Wallet ({network.name})
      </Text>
      <Newline />
      <Box flexDirection="column" borderStyle="single" borderColor="gray" padding={1}>
        <Text color="green">Address ({network.name}):</Text>
        <Text>{wallet.address}</Text>
        <Newline />
        <Text color="yellow">Balance:</Text>
        <Box flexDirection="column">
          <Box>
            <Text color="green">Confirmed: {balance.toLocaleString()} sats</Text>
            {isRefreshingBalance && <Text color="yellow"> 🔄</Text>}
          </Box>
          {pendingBalance > 0 && (
            <Text color="yellow">Pending: +{pendingBalance.toLocaleString()} sats ⏳</Text>
          )}
          <Text bold>Total: {(balance + pendingBalance).toLocaleString()} sats</Text>
          <Text dimColor>({((balance + pendingBalance) / 100000000).toFixed(8)} {network.name === 'testnet' ? 'tBTC' : 'BTC'})</Text>
        </Box>
      </Box>
      <Newline />
      <Text color="cyan">Actions:</Text>
      <Text color="yellow">s) Send Bitcoin</Text>
      <Text color="yellow">r) Refresh balance</Text>
      <Text color="yellow">q) Logout</Text>
      <Newline />
      <Text dimColor>Press a key to select an action</Text>
    </Box>
  );
}