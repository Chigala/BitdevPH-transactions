# BitDev Transactions

A clean, secure Bitcoin CLI tool for sending and receiving Bitcoin transactions. Built with TypeScript, pnpm, and Ink for a beautiful terminal interface.

## Features

- 🎲 **Generate new wallets** with secure 12-word seed phrases
- 🔐 **Import existing wallets** via seed phrase or private key
- 🌐 **Dual network support** for both Mainnet and Testnet
- 💰 **Real-time balance checking** with auto-refresh
- 📤 **Smart Bitcoin transactions** with automatic UTXO & change handling
- ⌨️ **Intuitive navigation** with arrow keys and visual highlighting
- 🎨 **Beautiful terminal UI** built with Ink and React
- 🛡️ **Enterprise-grade security** with proper key handling
- 🔄 **Robust error handling** with retry logic and user-friendly messages

## Installation

```bash
# Clone and install
git clone <your-repo>
cd bitdev-transactions
pnpm install

# Build the project
pnpm build

# Install globally (optional)
pnpm link --global
```

## Usage

### Development

```bash
# Run in development mode
pnpm dev

# Watch mode
pnpm watch
```

### Production

```bash
# Run built version
pnpm start

# Or use the CLI directly
./bin/bitdev
```

## CLI Commands & Navigation

### **Arrow Key Navigation** 🎯

- Use **↑↓ arrow keys** to navigate menu options
- Press **Enter** to select highlighted option
- Or use **number keys** (1, 2, 3) for quick selection
- Press **ESC** to go back to previous screen

### **Main Flow**

1. **Network Selection**: Choose between Mainnet (real Bitcoin) or Testnet
2. **Wallet Setup**: Three options available:
   - 🎲 **Generate new wallet** (creates fresh 12-word seed phrase)
   - 📥 **Import seed phrase** (12/24 word mnemonic)
   - 🔑 **Import private key** (WIF format)
3. **Dashboard Actions**:
   - `s` - Send Bitcoin
   - `r` - Refresh balance
   - `q` - Logout

## Security Notes

⚠️ **IMPORTANT**: This tool handles private keys and real Bitcoin. Always:

- Use testnet first to familiarize yourself
- Never share your private keys or seed phrases
- Test with small amounts on mainnet
- Keep your seed phrase backed up securely

## Technical Stack

- **TypeScript** - Type-safe Bitcoin operations
- **bitcoinjs-lib** - Bitcoin protocol implementation
- **Ink** - React-based terminal UI framework
- **pnpm** - Fast, efficient package manager
- **Blockstream API** - For UTXO and balance queries

## Project Structure

```
src/
├── components/         # Ink UI components
│   ├── App.tsx        # Main application
│   ├── NetworkSelector.tsx
│   ├── WalletSetup.tsx
│   └── WalletDashboard.tsx
├── utils/             # Bitcoin utilities
│   ├── wallet.ts      # Wallet operations
│   └── networks.ts    # Network configurations
├── types/             # TypeScript definitions
└── index.tsx          # Entry point
```

## License

MIT
