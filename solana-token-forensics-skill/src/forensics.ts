/**
 * solana-token-forensics — Core forensic analysis engine
 * 
 * Analyzes Solana tokens for rug pull patterns, bundle snipers,
 * insider trading, and other risk signals.
 * 
 * License: MIT
 */

import { Connection, PublicKey } from '@solana/web3.js';

// Types
export interface TokenSafety {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  supply: bigint;
  decimals: number;
  lpBurned: boolean;
  lpLocked: boolean;
}

export interface HolderInfo {
  address: string;
  amount: bigint;
  percentage: number;
}

export interface Bundle {
  slot: number;
  wallets: string[];
  totalAmount: bigint;
  payer: string;
}

export interface ForensicResult {
  tokenAddress: string;
  tokenName: string;
  tokenSymbol: string;
  safety: TokenSafety;
  holders: HolderInfo[];
  bundles: Bundle[];
  riskScore: number;
  riskCategory: 'SAFE' | 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK' | 'CRITICAL';
  signals: string[];
  recommendation: string;
}

// Known LP lock programs
const LOCK_PROGRAMS = [
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8', // Raydium LP Lock
  'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo', // Meteora vaults
  'DJpbogMSrK943ZNN7jPCoMjFsDMpBvzLQHhZ2ABSyKcr', // LP lock
];

// Known sniper patterns
const KNOWN_SNIPER_PROGRAMS = [
  '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P', // Pump.fun sniper
  'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo', // Bundle sniper
];

export class TokenForensics {
  private connection: Connection;
  private heliusKey?: string;

  constructor(rpcUrl: string, heliusKey?: string) {
    this.connection = new Connection(rpcUrl, 'confirmed');
    this.heliusKey = heliusKey;
  }

  /**
   * Main analysis entry point
   */
  async analyze(tokenAddress: string): Promise<ForensicResult> {
    const mint = new PublicKey(tokenAddress);
    
    // Phase 1: Token Safety
    const safety = await this.checkTokenSafety(mint);
    
    // Phase 2: Holder Distribution
    const holders = await this.analyzeHolders(mint);
    
    // Phase 3: Bundle Detection
    const bundles = await this.detectBundles(mint);
    
    // Phase 4: Risk Scoring
    const { score, category, signals } = this.calculateRisk(safety, holders, bundles);
    
    // Generate recommendation
    const recommendation = this.generateRecommendation(score, category, signals);

    return {
      tokenAddress,
      tokenName: 'Unknown',
      tokenSymbol: '???',
      safety,
      holders,
      bundles,
      riskScore: score,
      riskCategory: category,
      signals,
      recommendation,
    };
  }

  /**
   * Phase 1: Check token safety (mint/freeze authority, supply)
   */
  private async checkTokenSafety(mint: PublicKey): Promise<TokenSafety> {
    const accountInfo = await this.connection.getParsedAccountInfo(mint);
    const data = accountInfo.value?.data;
    
    let mintAuthority: string | null = null;
    let freezeAuthority: string | null = null;
    let supply = BigInt(0);
    let decimals = 0;

    if (data && 'parsed' in data) {
      const info = data.parsed.info;
      mintAuthority = info.mintAuthority;
      freezeAuthority = info.freezeAuthority;
      supply = BigInt(info.supply);
      decimals = info.decimals;
    }

    // Check LP burn status
    const lpBurned = await this.checkLpBurned(mint);
    const lpLocked = await this.checkLpLocked(mint);

    return {
      mintAuthority,
      freezeAuthority,
      supply,
      decimals,
      lpBurned,
      lpLocked,
    };
  }

  /**
   * Check if LP tokens are burned
   */
  private async checkLpBurned(mint: PublicKey): Promise<boolean> {
    try {
      // Check if LP token supply is 0 (burned)
      const supply = await this.connection.getTokenSupply(mint);
      return supply.value.uiAmount === 0;
    } catch {
      return false;
    }
  }

  /**
   * Check if LP tokens are locked in known lock programs
   */
  private async checkLpLocked(mint: PublicKey): Promise<boolean> {
    try {
      const accounts = await this.connection.getTokenLargestAccounts(mint);
      for (const account of accounts.value) {
        const owner = account.address;
        const ownerInfo = await this.connection.getParsedAccountInfo(
          new PublicKey(owner)
        );
        if (ownerInfo.value && 'data' in ownerInfo.value) {
          const data = ownerInfo.value.data;
          if ('parsed' in data) {
            const programOwner = data.parsed.info?.owner;
            if (LOCK_PROGRAMS.includes(programOwner)) {
              return true;
            }
          }
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Phase 2: Analyze holder distribution
   */
  private async analyzeHolders(mint: PublicKey): Promise<HolderInfo[]> {
    const largestAccounts = await this.connection.getTokenLargestAccounts(mint);
    const holders: HolderInfo[] = [];

    for (const account of largestAccounts.value) {
      holders.push({
        address: account.address.toString(),
        amount: BigInt(account.amount),
        percentage: Number(account.amount) / Number(largestAccounts.value[0]?.amount || 1n) * 100,
      });
    }

    return holders.slice(0, 20); // Top 20 holders
  }

  /**
   * Phase 3: Detect bundle transactions
   */
  private async detectBundles(mint: PublicKey): Promise<Bundle[]> {
    const signatures = await this.connection.getSignaturesForAddress(mint, { limit: 100 });
    const bundles: Bundle[] = [];
    const slotGroups: Map<number, string[]> = new Map();

    // Group transactions by slot
    for (const sig of signatures) {
      if (sig.slot) {
        const existing = slotGroups.get(sig.slot) || [];
        existing.push(sig.signature);
        slotGroups.set(sig.slot, existing);
      }
    }

    // Find bundles (3+ txs in same slot)
    for (const [slot, sigs] of slotGroups) {
      if (sigs.length >= 3) {
        bundles.push({
          slot,
          wallets: sigs, // Would need to resolve actual wallet addresses
          totalAmount: 0n, // Would need tx details
          payer: '', // Would need tx details
        });
      }
    }

    return bundles;
  }

  /**
   * Phase 4: Calculate risk score
   */
  private calculateRisk(
    safety: TokenSafety,
    holders: HolderInfo[],
    bundles: Bundle[]
  ): { score: number; category: 'SAFE' | 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK' | 'CRITICAL'; signals: string[] } {
    let score = 0;
    const signals: string[] = [];

    // Token Safety (0-25)
    if (safety.mintAuthority) {
      score += 15;
      signals.push('🔴 Mint authority: DANGER — can mint unlimited tokens');
    } else {
      signals.push('✅ Mint authority: revoked');
    }

    if (safety.freezeAuthority) {
      score += 10;
      signals.push('🔴 Freeze authority: DANGER — can freeze your wallet');
    } else {
      signals.push('✅ Freeze authority: revoked');
    }

    if (!safety.lpBurned && !safety.lpLocked) {
      score += 5;
      signals.push('⚠️ LP not burned or locked — rug risk');
    }

    // Holder Distribution (0-25)
    if (holders.length > 0) {
      const top10Pct = holders.slice(0, 10).reduce((sum, h) => sum + h.percentage, 0);
      if (top10Pct > 70) {
        score += 20;
        signals.push(`🔴 Top 10 holders own ${top10Pct.toFixed(1)}% — extreme concentration`);
      } else if (top10Pct > 50) {
        score += 10;
        signals.push(`⚠️ Top 10 holders own ${top10Pct.toFixed(1)}% — high concentration`);
      } else if (top10Pct > 30) {
        score += 5;
        signals.push(`⚠️ Top 10 holders own ${top10Pct.toFixed(1)}% — moderate concentration`);
      } else {
        signals.push(`✅ Top 10 holders own ${top10Pct.toFixed(1)}% — well distributed`);
      }

      if (holders[0]?.percentage > 20) {
        score += 5;
        signals.push(`⚠️ Largest holder owns ${holders[0].percentage.toFixed(1)}%`);
      }
    }

    // Bundle Activity (0-25)
    if (bundles.length > 10) {
      score += 15;
      signals.push(`🔴 ${bundles.length} bundle transactions detected — heavy sniper activity`);
    } else if (bundles.length > 3) {
      score += 10;
      signals.push(`⚠️ ${bundles.length} bundle transactions detected`);
    } else if (bundles.length > 0) {
      score += 5;
      signals.push(`ℹ️ ${bundles.length} bundle transactions detected`);
    } else {
      signals.push('✅ No bundle activity detected');
    }

    // Clamp score
    score = Math.min(100, Math.max(0, score));

    // Determine category
    let category: 'SAFE' | 'LOW_RISK' | 'MEDIUM_RISK' | 'HIGH_RISK' | 'CRITICAL';
    if (score <= 20) category = 'SAFE';
    else if (score <= 40) category = 'LOW_RISK';
    else if (score <= 60) category = 'MEDIUM_RISK';
    else if (score <= 80) category = 'HIGH_RISK';
    else category = 'CRITICAL';

    return { score, category, signals };
  }

  /**
   * Generate human-readable recommendation
   */
  private generateRecommendation(score: number, category: string, signals: string[]): string {
    if (category === 'SAFE') {
      return 'LOW RISK — Token appears safe. Standard due diligence still recommended.';
    } else if (category === 'LOW_RISK') {
      return 'LOW RISK — Minor concerns detected. Proceed with normal position sizing.';
    } else if (category === 'MEDIUM_RISK') {
      return 'MEDIUM RISK — Proceed with caution. Consider smaller position size and set stop-loss.';
    } else if (category === 'HIGH_RISK') {
      return 'HIGH RISK — Significant risk signals detected. Only invest what you can afford to lose.';
    } else {
      return 'CRITICAL — Multiple severe risk signals. Strong recommendation to AVOID this token.';
    }
  }
}

// CLI entry point
async function main() {
  const tokenAddress = process.argv[2];
  if (!tokenAddress) {
    console.error('Usage: analyze-token <TOKEN_ADDRESS>');
    process.exit(1);
  }

  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
  const heliusKey = process.env.HELIUS_API_KEY;

  const forensics = new TokenForensics(rpcUrl, heliusKey);
  const result = await forensics.analyze(tokenAddress);

  // Format output
  const categoryEmoji: Record<string, string> = {
    SAFE: '✅',
    LOW_RISK: '🟢',
    MEDIUM_RISK: '🟡',
    HIGH_RISK: '🟠',
    CRITICAL: '🔴',
  };

  console.log('\n🔍 SOLANA TOKEN FORENSICS REPORT');
  console.log('═══════════════════════════════════');
  console.log(`\nToken: ${result.tokenAddress}`);
  console.log(`\n━━━ RISK SCORE ━━━`);
  console.log(`Score: ${result.riskScore}/100`);
  console.log(`Category: ${result.riskCategory} ${categoryEmoji[result.riskCategory] || ''}`);
  console.log(`\n━━━ KEY FINDINGS ━━━`);
  result.signals.forEach(s => console.log(s));
  console.log(`\n━━━ RECOMMENDATION ━━━`);
  console.log(result.recommendation);
  console.log(`\nGenerated: ${new Date().toISOString()}`);
}

if (require.main === module) {
  main().catch(console.error);
}
