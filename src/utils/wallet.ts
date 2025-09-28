import * as bitcoin from 'bitcoinjs-lib';
import * as bip39 from 'bip39';
import { BIP32Factory } from 'bip32';
import { ECPairFactory } from 'ecpair';
import { Buffer } from 'buffer';
import { NetworkConfig, WalletInfo } from '../types/index.js';

const ecc = await import('@bitcoinerlab/secp256k1');
bitcoin.initEccLib(ecc.default);

const bip32 = BIP32Factory(ecc.default);
const ECPair = ECPairFactory(ecc.default);

export class BitcoinWallet {
  private network: bitcoin.Network;
  private networkConfig: NetworkConfig;

  constructor(networkConfig: NetworkConfig) {
    if (!networkConfig || !networkConfig.name) {
      throw new Error('Invalid network configuration provided');
    }
    
    this.networkConfig = networkConfig;
    this.network = networkConfig.name === 'testnet' ? bitcoin.networks.testnet : bitcoin.networks.bitcoin;
    
  }

  generateNewWallet(): { mnemonic: string; wallet: WalletInfo } {
    const mnemonic = bip39.generateMnemonic(128); // 12 words
    const wallet = this.createWalletFromMnemonic(mnemonic);
    return { mnemonic, wallet };
  }

  createWalletFromMnemonic(mnemonic: string): WalletInfo {
    if (!bip39.validateMnemonic(mnemonic)) {
      throw new Error('Invalid mnemonic phrase');
    }

    const seed = bip39.mnemonicToSeedSync(mnemonic);
    const root = bip32.fromSeed(Buffer.from(seed), this.network);
    // Use BIP84 path for native SegWit (P2WPKH): m/84'/coin_type'/0'/0/0
    const coinType = this.networkConfig.name === 'testnet' ? 1 : 0;
    const path = `m/84'/${coinType}'/0'/0/0`;
    const keyPair = root.derivePath(path);
    
    if (!keyPair.privateKey) {
      throw new Error('Failed to derive private key');
    }

    const ecPair = ECPair.fromPrivateKey(Buffer.from(keyPair.privateKey), { network: this.network });
    
    // Ensure publicKey is Buffer for payment creation
    const publicKeyBuffer = Buffer.isBuffer(ecPair.publicKey) 
      ? ecPair.publicKey 
      : Buffer.from(ecPair.publicKey);
    
    const { address } = bitcoin.payments.p2wpkh({ 
      pubkey: publicKeyBuffer, 
      network: this.network 
    });

    if (!address) {
      throw new Error('Failed to generate address');
    }

    return {
      address,
      privateKey: ecPair.toWIF(),
      publicKey: publicKeyBuffer.toString('hex'),
    };
  }

  createWalletFromPrivateKey(privateKey: string): WalletInfo {
    try {
      const ecPair = ECPair.fromWIF(privateKey, this.network);
      
      // Ensure publicKey is Buffer for payment creation
      const publicKeyBuffer = Buffer.isBuffer(ecPair.publicKey) 
        ? ecPair.publicKey 
        : Buffer.from(ecPair.publicKey);
      
      const { address } = bitcoin.payments.p2wpkh({ 
        pubkey: publicKeyBuffer, 
        network: this.network 
      });

      if (!address) {
        throw new Error('Failed to generate address');
      }

      return {
        address,
        privateKey: ecPair.toWIF(),
        publicKey: publicKeyBuffer.toString('hex'),
      };
    } catch (error) {
      throw new Error('Invalid private key format');
    }
  }

  private estimateTransactionSize(inputCount: number, outputCount: number): number {
    // P2WPKH (SegWit) transaction size estimation in vBytes
    const baseSize = 10; // version + lock time
    const inputBaseSize = 41; // outpoint + sequence + witness stack items count
    const inputWitnessSize = 107; // witness data (signature + pubkey)
    const outputSize = 31; // per output (value + script for P2WPKH)
    
    // SegWit transactions are measured in vBytes: (base_size + witness_size/4)
    const baseBytes = baseSize + (inputCount * inputBaseSize) + (outputCount * outputSize);
    const witnessBytes = inputCount * inputWitnessSize;
    
    return Math.ceil(baseBytes + (witnessBytes / 4));
  }

  private selectUTXOs(utxos: Array<{txid: string, vout: number, value: number}>, targetAmount: number): {
    selectedUtxos: Array<{txid: string, vout: number, value: number}>,
    totalValue: number
  } {
    // Sort UTXOs by value (largest first) for efficient selection
    const sortedUtxos = [...utxos].sort((a, b) => b.value - a.value);
    const selectedUtxos: Array<{txid: string, vout: number, value: number}> = [];
    let totalValue = 0;

    for (const utxo of sortedUtxos) {
      selectedUtxos.push(utxo);
      totalValue += utxo.value;
      
      if (totalValue >= targetAmount) {
        break;
      }
    }

    return { selectedUtxos, totalValue };
  }

  async createTransaction(
    fromWIF: string,
    toAddress: string,
    amount: number,
    feeRate: number = 10
  ): Promise<string> {
    if (amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }

    const keyPair = ECPair.fromWIF(fromWIF, this.network);
    
    // Ensure publicKey is Buffer for payment creation
    const publicKeyBuffer = Buffer.isBuffer(keyPair.publicKey) 
      ? keyPair.publicKey 
      : Buffer.from(keyPair.publicKey);
    
    const { address: fromAddress } = bitcoin.payments.p2wpkh({ 
      pubkey: publicKeyBuffer, 
      network: this.network 
    });

    if (!fromAddress) {
      throw new Error('Failed to derive from address');
    }

    try {
      bitcoin.address.toOutputScript(toAddress, this.network);
    } catch {
      throw new Error('Invalid recipient address');
    }

    const allUtxos = await this.getUTXOs(fromAddress);
    if (allUtxos.length === 0) {
      throw new Error('No unspent outputs found. Your wallet may be empty.');
    }

    // Estimate fee for 2 outputs (recipient + change)
    let estimatedSize = this.estimateTransactionSize(1, 2);
    let estimatedFee = Math.ceil(estimatedSize * feeRate);
    let targetAmount = amount + estimatedFee;

    // Select UTXOs
    const { selectedUtxos, totalValue } = this.selectUTXOs(allUtxos, targetAmount);

    if (totalValue < targetAmount) {
      throw new Error(`Insufficient funds. Need ${targetAmount} sats, have ${totalValue} sats`);
    }

    estimatedSize = this.estimateTransactionSize(selectedUtxos.length, 2);
    estimatedFee = Math.ceil(estimatedSize * feeRate);
    console.log('this is the estimatedFee:', estimatedFee);
    const change = totalValue - amount - estimatedFee;
    console.log('this is the change:', change);

    const minChangeAmount = 546; // dust limit
    const hasChange = change >= minChangeAmount;
    
    if (!hasChange) {
      estimatedSize = this.estimateTransactionSize(selectedUtxos.length, 1);
      estimatedFee = Math.ceil(estimatedSize * feeRate);
      const finalChange = totalValue - amount - estimatedFee;
      
      if (finalChange < 0) {
        throw new Error(`Insufficient funds after fee calculation. Need ${amount + estimatedFee} sats, have ${totalValue} sats`);
      }
    }

    const psbt = new bitcoin.Psbt({ network: this.network });

    for (const utxo of selectedUtxos) {
      psbt.addInput({
        hash: utxo.txid,
        index: utxo.vout,
        witnessUtxo: {
          script: bitcoin.payments.p2wpkh({ 
            pubkey: publicKeyBuffer, 
            network: this.network 
          }).output!,
          value: utxo.value,
        },
      });
    }

    psbt.addOutput({
      address: toAddress,
      value: amount,
    });

    if (hasChange) {
      psbt.addOutput({
        address: fromAddress,
        value: change,
      });
    }

    // Try multiple signing approaches for compatibility
    for (let i = 0; i < selectedUtxos.length; i++) {
      try {
        // Try with original keyPair first
        psbt.signInput(i, keyPair);
      } catch (firstError) {
        try {
          // Try with fresh ECPair
          const freshKeyPair = ECPair.fromWIF(fromWIF, this.network);
          psbt.signInput(i, freshKeyPair);
        } catch (secondError) {
          // Try with custom signer as last resort
          const compatibleSigner = {
            publicKey: publicKeyBuffer,
            sign: (hash: Buffer) => {
              const tempKeyPair = ECPair.fromWIF(fromWIF, this.network);
              const signature = tempKeyPair.sign(hash);
              return Buffer.from(signature);
            }
          };
          psbt.signInput(i, compatibleSigner);
        }
      }
    }

    psbt.finalizeAllInputs();
    
    return psbt.extractTransaction().toHex();
  }

  private async getRawTransaction(txid: string): Promise<string> {
    const isTestnet = this.networkConfig.name === 'testnet';
    const baseUrl = this.getApiEndpoint(isTestnet);

    try {
      const response = await this.apiRequest(`${baseUrl}/tx/${txid}/hex`);
      return await response.text();
    } catch (error) {
      throw new Error(`Failed to fetch raw transaction: ${error instanceof Error ? error.message : 'Network error'}`);
    }
  }

  private async apiRequest(url: string): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    
    try {
      const response = await fetch(url, { 
        signal: controller.signal,
        headers: {
          'User-Agent': 'BitDev-Transactions/1.0.0',
        }
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request timeout - Mempool.space API may be slow');
      }
      
      throw error;
    }
  }

  private async getUTXOs(address: string): Promise<Array<{txid: string, vout: number, value: number}>> {
    const isTestnet = this.networkConfig.name === 'testnet';
    const baseUrl = this.getApiEndpoint(isTestnet);

    try {
      const response = await this.apiRequest(`${baseUrl}/address/${address}/utxo`);
      const utxos = await response.json();
      return Array.isArray(utxos) ? utxos : [];
    } catch (error) {
      throw new Error(`Failed to fetch UTXOs: ${error instanceof Error ? error.message : 'Network error'}`);
    }
  }

  private getApiEndpoint(isTestnet: boolean): string {
    return isTestnet 
      ? 'https://mempool.space/testnet/api'
      : 'https://mempool.space/api';
  }

  async getBalance(address: string): Promise<{ confirmed: number; pending: number }> {
    const isTestnet = this.networkConfig.name === 'testnet';
    const baseUrl = this.getApiEndpoint(isTestnet);

    try {
      const response = await this.apiRequest(`${baseUrl}/address/${address}`);
      const data = await response.json();
      
      const confirmed = data.chain_stats 
        ? Math.max(0, (data.chain_stats.funded_txo_sum || 0) - (data.chain_stats.spent_txo_sum || 0))
        : 0;
      
      const pending = data.mempool_stats 
        ? Math.max(0, (data.mempool_stats.funded_txo_sum || 0) - (data.mempool_stats.spent_txo_sum || 0))
        : 0;
      
      return { confirmed, pending };
    } catch (error) {
      throw new Error(`Failed to fetch balance: ${error instanceof Error ? error.message : 'Network error'}`);
    }
  }

  async broadcastTransaction(txHex: string): Promise<string> {
    const isTestnet = this.networkConfig.name === 'testnet';
    const baseUrl = this.getApiEndpoint(isTestnet);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout for broadcast

      const response = await fetch(`${baseUrl}/tx`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
          'User-Agent': 'BitDev-Transactions/1.0.0',
        },
        body: txHex,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Broadcast failed (${response.status}): ${errorText}`);
      }

      const txid = await response.text();
      return txid.trim();
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Broadcast timeout - transaction may still be processing');
      }
      throw new Error(`Failed to broadcast transaction: ${error instanceof Error ? error.message : 'Network error'}`);
    }
  }
}