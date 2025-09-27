import { NetworkConfig } from '../types/index.js';

export const MAINNET: NetworkConfig = {
  name: 'mainnet',
};

export const TESTNET: NetworkConfig = {
  name: 'testnet',
};

export function getNetwork(isTestnet: boolean): NetworkConfig {
  return isTestnet ? TESTNET : MAINNET;
}