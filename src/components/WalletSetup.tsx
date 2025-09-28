import React, { useState } from 'react';
import { Box, Text, Newline, useInput } from 'ink';
import TextInput from 'ink-text-input';
import { WalletInfo, NetworkConfig } from '../types/index.js';
import { BitcoinWallet } from '../utils/wallet.js';

interface Props {
  network: NetworkConfig;
  onWalletCreated: (wallet: WalletInfo) => void;
  onError: (error: string) => void;
}

const walletOptions = [
  { key: 'generate', label: 'Generate new wallet (recommended)', color: 'green' as const, icon: '🎲' },
  { key: 'mnemonic', label: 'Import seed phrase (12/24 words)', color: 'yellow' as const, icon: '📥' },
  { key: 'privatekey', label: 'Import private key (WIF)', color: 'yellow' as const, icon: '🔑' },
];

export function WalletSetup({ network, onWalletCreated, onError }: Props) {
  const [mode, setMode] = useState<'select' | 'generate' | 'mnemonic' | 'privatekey' | 'confirm-seed'>('select');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [input, setInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generatedMnemonic, setGeneratedMnemonic] = useState('');
  const [confirmationInput, setConfirmationInput] = useState('');

  useInput((input, key) => {
    if (mode === 'select') {
      if (key.upArrow) {
        setSelectedIndex(prev => Math.max(0, prev - 1));
      } else if (key.downArrow) {
        setSelectedIndex(prev => Math.min(walletOptions.length - 1, prev + 1));
      } else if (key.return) {
        const selectedOption = walletOptions[selectedIndex];
        if (selectedOption) {
          setMode(selectedOption.key as any);
        }
      } else if (input === '1') {
        setMode('generate');
      } else if (input === '2') {
        setMode('mnemonic');
      } else if (input === '3') {
        setMode('privatekey');
      }
    }
    
    if (mode === 'generate' && key.return && !isSubmitting) {
      handleGenerateWallet();
    }
    
    if (key.escape) {
      setMode('select');
      setSelectedIndex(0);
      setInput('');
      setConfirmationInput('');
      setGeneratedMnemonic('');
    }
  });

  const handleGenerateWallet = async () => {
    setIsSubmitting(true);
    
    try {
      const wallet = new BitcoinWallet(network);
      const { mnemonic, wallet: walletInfo } = wallet.generateNewWallet();
      
      setGeneratedMnemonic(mnemonic);
      setMode('confirm-seed');
      setIsSubmitting(false);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error occurred';
      onError(`❌ Wallet generation failed (${network.name}): ${errorMsg}`);
      setIsSubmitting(false);
      setMode('select');
    }
  };

  const handleConfirmSeed = async () => {
    if (confirmationInput.trim() !== generatedMnemonic) {
      onError('❌ Seed phrase confirmation does not match. Please try again.');
      setConfirmationInput('');
      return;
    }

    setIsSubmitting(true);
    
    try {
      const wallet = new BitcoinWallet(network);
      const walletInfo = wallet.createWalletFromMnemonic(generatedMnemonic);
      
      // Add network info to address for debugging
      console.log(`Creating wallet for ${network.name} - Address: ${walletInfo.address}`);
      
      // Try to fetch balance, but don't fail wallet creation if it times out
      try {
        const balanceData = await wallet.getBalance(walletInfo.address);
        walletInfo.balance = balanceData.confirmed;
        walletInfo.pendingBalance = balanceData.pending;
      } catch (balanceError) {
        console.warn('Balance fetch failed, setting to 0:', balanceError);
        walletInfo.balance = 0; // Default to 0 if balance fetch fails
        walletInfo.pendingBalance = 0;
        
        // Show a brief notification about balance delay
        setTimeout(() => {
          onError(`ℹ️ Wallet created successfully! Balance will load shortly (Mempool.space API may be slow)`);
        }, 100);
      }
      
      onWalletCreated(walletInfo);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error occurred';
      onError(`❌ Wallet setup failed (${network.name}): ${errorMsg}`);
      setIsSubmitting(false);
      setConfirmationInput('');
      setMode('select');
    }
  };

  const handleSubmit = async () => {
    if (!input.trim() || isSubmitting) return;
    
    setIsSubmitting(true);
    
    try {
      const wallet = new BitcoinWallet(network);
      let walletInfo: WalletInfo;
      
      if (mode === 'mnemonic') {
        walletInfo = wallet.createWalletFromMnemonic(input.trim());
      } else {
        walletInfo = wallet.createWalletFromPrivateKey(input.trim());
      }
      
      // Add network info to address for debugging
      console.log(`Importing wallet for ${network.name} - Address: ${walletInfo.address}`);
      
      // Try to fetch balance, but don't fail wallet creation if it times out
      try {
        const balanceData = await wallet.getBalance(walletInfo.address);
        walletInfo.balance = balanceData.confirmed;
        walletInfo.pendingBalance = balanceData.pending;
      } catch (balanceError) {
        console.warn('Balance fetch failed, setting to 0:', balanceError);
        walletInfo.balance = 0; // Default to 0 if balance fetch fails
        walletInfo.pendingBalance = 0;
      }
      
      onWalletCreated(walletInfo);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error occurred';
      onError(`❌ Wallet setup failed (${network.name}): ${errorMsg}`);
      setIsSubmitting(false);
      setInput('');
      setMode('select');
    }
  };

  if (mode === 'select') {
    return (
      <Box flexDirection="column">
        <Text color="cyan" bold>
          🔐 Wallet Setup ({network.name})
        </Text>
        <Newline />
        <Text>Choose wallet setup option:</Text>
        <Newline />
        {walletOptions.map((option, index) => (
          <Box 
            key={option.key}
            paddingLeft={1}
            paddingRight={1}
            backgroundColor={selectedIndex === index ? 'blue' : undefined}
          >
            <Text color={selectedIndex === index ? 'white' : 'dim'}>
              {selectedIndex === index ? '▶ ' : '  '}
            </Text>
            <Text 
              color={selectedIndex === index ? 'white' : option.color}
              bold={selectedIndex === index}
            >
              {option.icon} {index + 1}. {option.label}
            </Text>
          </Box>
        ))}
        <Newline />
        <Text dimColor>Use ↑↓ arrow keys and Enter to select, or press 1/2/3</Text>
      </Box>
    );
  }

  if (mode === 'generate') {
    return (
      <Box flexDirection="column">
        <Text color="cyan" bold>
          🎲 Generate New Wallet ({network.name})
        </Text>
        <Newline />
        <Text>This will create a brand new Bitcoin wallet with a 12-word seed phrase.</Text>
        <Newline />
        <Text color="red" bold>⚠️  IMPORTANT SECURITY NOTICE:</Text>
        <Text color="red">• Write down your seed phrase and store it safely</Text>
        <Text color="red">• Never share your seed phrase with anyone</Text>
        <Text color="red">• You will need it to recover your wallet</Text>
        <Newline />
        {isSubmitting ? (
          <Text color="yellow">🎲 Generating new wallet...</Text>
        ) : (
          <Box flexDirection="column">
            <Box 
              paddingLeft={1}
              paddingRight={1}
              backgroundColor="green"
            >
              <Text color="white" bold>▶ Press ENTER to generate wallet</Text>
            </Box>
            <Newline />
            <Text dimColor>Press ESC to go back</Text>
          </Box>
        )}
      </Box>
    );
  }

  if (mode === 'confirm-seed') {
    return (
      <Box flexDirection="column">
        <Text color="cyan" bold>
          🔒 Your New Wallet Seed Phrase ({network.name})
        </Text>
        <Newline />
        <Text color="red" bold>⚠️  WRITE THIS DOWN AND KEEP IT SAFE!</Text>
        <Newline />
        <Box borderStyle="double" borderColor="yellow" padding={1}>
          <Text color="white" bold>{generatedMnemonic}</Text>
        </Box>
        <Newline />
        <Text>Please type the seed phrase to confirm you've saved it:</Text>
        <Newline />
        <Box>
          <Text color="green">{'> '}</Text>
          <TextInput
            value={confirmationInput}
            onChange={setConfirmationInput}
            onSubmit={handleConfirmSeed}
            placeholder="Type the seed phrase exactly as shown above..."
          />
        </Box>
        <Newline />
        {isSubmitting && <Text color="yellow">⏳ Setting up wallet...</Text>}
        <Text dimColor>Press ESC to go back</Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column">
      <Text color="cyan" bold>
        🔐 Wallet Setup ({network.name})
      </Text>
      <Newline />
      <Text>
        {mode === 'mnemonic' 
          ? 'Enter your existing 12/24 word seed phrase:' 
          : 'Enter your private key (WIF format):'}
      </Text>
      <Newline />
      <Box>
        <Text color="green">{'> '}</Text>
        <TextInput
          value={input}
          onChange={setInput}
          onSubmit={handleSubmit}
          placeholder={mode === 'mnemonic' ? 'word1 word2 word3...' : '5K...'}
          {...(mode === 'privatekey' && { mask: '*' })}
        />
      </Box>
      <Newline />
      {isSubmitting && <Text color="yellow">⏳ Setting up wallet...</Text>}
      <Text dimColor>Press ESC to go back • Enter to submit</Text>
    </Box>
  );
}