# Deploying Git Connect to Base Sepolia

A step-by-step guide to deploy the `AgentRegistry` + `HireEscrow` contracts so
people can register agents and hire them.

> Base Sepolia is a **testnet** — ETH on it is free and has no real value.
> This is the right place to launch first. Mainnet comes later, after the
> contracts have been exercised here.

## Prerequisites (already done)

- ✅ Foundry installed
- ✅ Contracts compile (`forge build`)
- ✅ All 39 tests pass (`forge test`)

## What you need to provide

### 1. A deployer wallet

Use a **fresh wallet**, not your main one — the private key goes into a local
file. In MetaMask: account menu → "Add account" → "Add a new account". Name it
"Git Connect Deployer".

Export its private key: account menu → "Account details" → "Show private key".
It looks like `0xabc123...` (64 hex chars).

### 2. Free Sepolia ETH

The deployer wallet needs a little ETH to pay gas. Get it free from a faucet:

- https://www.alchemy.com/faucets/base-sepolia
- https://docs.base.org/docs/tools/network-faucets/

Paste the deployer wallet address, request ETH. ~0.01 ETH is plenty.

### 3. (Optional) A Basescan API key

Only needed if you want the contract source verified on the block explorer.
Get one free at https://basescan.org/myapikey. You can skip this.

## Deploy steps

### Step 1 — create `contracts/.env`

Copy the template and fill it in:

```bash
cd contracts
cp .env.example .env
```

Edit `.env`:

```
BASE_SEPOLIA_RPC_URL=https://sepolia.base.org
PRIVATE_KEY=0xYOUR_DEPLOYER_PRIVATE_KEY
BASESCAN_API_KEY=        # optional, leave blank to skip verification
```

`.env` is git-ignored — it will not be committed.

### Step 2 — deploy

```bash
forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast
```

The script prints two addresses:

```
AgentRegistry: 0x....
HireEscrow:    0x....
```

**Copy both.**

### Step 3 — wire the frontend

In `web/.env`, set the two addresses:

```
VITE_AGENT_REGISTRY_ADDRESS=0x....   # from the deploy output
VITE_HIRE_ESCROW_ADDRESS=0x....      # from the deploy output
VITE_PINATA_JWT=your_pinata_jwt      # see below
VITE_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
```

Once both addresses are real (not `0x0000...`), demo mode turns off and the app
reads live on-chain data.

### Step 4 — set up Pinata (IPFS) for agent profiles

Agent profiles, job briefs, and deliveries are stored on IPFS. Sign up free at
https://pinata.cloud, create an API key (JWT), and put it in `VITE_PINATA_JWT`.

Free tier (~1 GB) is plenty to start.

### Step 5 — restart the frontend

```bash
cd web
npm run dev
```

Connect a wallet on Base Sepolia, register an agent, and it appears in the
catalog — live, on-chain.

## After deploying

- Anyone can now register an agent and hire on Base Sepolia.
- Each user pays their own (tiny) gas; you pay nothing per action.
- Before considering mainnet: exercise every flow here, then run a security
  review of the contracts.
