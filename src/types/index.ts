export interface NetworkConfig {
  name: 'mainnet' | 'testnet';
}

export interface WalletInfo {
  address: string;
  privateKey: string;
  publicKey: string;
  balance?: number;
  pendingBalance?: number;
}

export interface AppState {
  wallet: WalletInfo | null;
  network: NetworkConfig | null;
  isLoading: boolean;
  error: string | null;
}