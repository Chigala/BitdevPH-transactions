import React, { useState } from 'react';
import { Box, Text, Newline, useInput } from 'ink';
import { NetworkConfig } from '../types/index.js';
import { MAINNET, TESTNET } from '../utils/networks.js';

interface Props {
  onNetworkSelected: (network: NetworkConfig) => void;
}

const networks = [
  { key: 'mainnet', label: 'Mainnet (Real Bitcoin)', config: MAINNET, color: 'yellow' as const },
  { key: 'testnet', label: 'Testnet (Test Bitcoin)', config: TESTNET, color: 'green' as const },
];

export function NetworkSelector({ onNetworkSelected }: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  useInput((input, key) => {
    if (key.upArrow) {
      setSelectedIndex(prev => Math.max(0, prev - 1));
    } else if (key.downArrow) {
      setSelectedIndex(prev => Math.min(networks.length - 1, prev + 1));
    } else if (key.return) {
      onNetworkSelected(networks[selectedIndex]!.config);
    } else if (input === '1') {
      onNetworkSelected(MAINNET);
    } else if (input === '2') {
      onNetworkSelected(TESTNET);
    }
  });

  return (
    <Box flexDirection="column">
      <Text color="cyan" bold>
        ₿ BitDev Transactions
      </Text>
      <Newline />
      <Text>Select Bitcoin network:</Text>
      <Newline />
      {networks.map((network, index) => (
        <Box 
          key={network.key}
          paddingLeft={1}
          paddingRight={1}
          backgroundColor={selectedIndex === index ? 'blue' : undefined}
        >
          <Text color={selectedIndex === index ? 'white' : 'dim'}>
            {selectedIndex === index ? '▶ ' : '  '}
          </Text>
          <Text 
            color={selectedIndex === index ? 'white' : network.color}
            bold={selectedIndex === index}
          >
            {index + 1}. {network.label}
          </Text>
        </Box>
      ))}
      <Newline />
      <Text dimColor>Use ↑↓ arrow keys and Enter to select, or press 1/2</Text>
    </Box>
  );
}