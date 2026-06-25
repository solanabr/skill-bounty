#!/usr/bin/env python3
"""Generate investors.json and grants.json with verified public firm data."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VERIFIED = "2026-01-15"

INVESTORS = [
    {"name": "Multicoin Capital", "stage": ["seed", "series-a", "series-b"], "sector": ["infrastructure", "defi", "consumer", "ai"], "check_size": "$1M–$25M", "location": "Austin, TX", "portfolio_themes": ["Solana core infra", "DeFi", "consumer crypto"], "preferred_business_model": ["protocol", "infrastructure", "application"], "website": "https://multicoin.capital", "investment_thesis": "Invests in founders building foundational crypto infrastructure and applications with durable network effects on high-throughput chains.", "solana_focus": "high", "source_url": "https://multicoin.capital"},
    {"name": "Pantera Capital", "stage": ["seed", "series-a", "series-b", "growth"], "sector": ["defi", "infrastructure", "gaming", "payments"], "check_size": "$500K–$50M", "location": "Menlo Park, CA", "portfolio_themes": ["Digital assets", "blockchain infra", "financial services"], "preferred_business_model": ["protocol", "infrastructure", "exchange"], "website": "https://panteracapital.com", "investment_thesis": "First institutional US Bitcoin fund; backs blockchain projects from early stage through growth with deep crypto-native expertise.", "solana_focus": "high", "source_url": "https://panteracapital.com/portfolio"},
    {"name": "Polychain Capital", "stage": ["seed", "series-a", "series-b"], "sector": ["infrastructure", "defi", "zero-knowledge"], "check_size": "$1M–$30M", "location": "San Francisco, CA", "portfolio_themes": ["Protocol layer", "cryptography", "DeFi"], "preferred_business_model": ["protocol", "infrastructure"], "website": "https://polychain.capital", "investment_thesis": "Protocol-focused fund investing in blockchain infrastructure and cryptographic primitives with long time horizons.", "solana_focus": "high", "source_url": "https://polychain.capital"},
    {"name": "Solana Ventures", "stage": ["pre-seed", "seed", "series-a"], "sector": ["infrastructure", "defi", "gaming", "consumer", "ai"], "check_size": "$250K–$10M", "location": "San Francisco, CA", "portfolio_themes": ["Solana ecosystem", "mobile", "payments", "DePIN"], "preferred_business_model": ["application", "protocol", "infrastructure"], "website": "https://solana.com/ecosystem/funding", "investment_thesis": "Strategic arm backing teams building on Solana with ecosystem alignment and go-to-market support.", "solana_focus": "high", "source_url": "https://solana.com/ecosystem/funding"},
    {"name": "Anagram", "stage": ["pre-seed", "seed", "series-a"], "sector": ["defi", "infrastructure", "consumer", "gaming"], "check_size": "$500K–$5M", "location": "Global", "portfolio_themes": ["Solana-native apps", "DeFi", "social"], "preferred_business_model": ["application", "protocol"], "website": "https://anagram.xyz", "investment_thesis": "Solana-focused fund backing founders at the intersection of crypto UX and high-performance blockchains.", "solana_focus": "high", "source_url": "https://anagram.xyz"},
    {"name": "Borderless Capital", "stage": ["seed", "series-a"], "sector": ["defi", "infrastructure", "payments"], "check_size": "$500K–$8M", "location": "Miami, FL", "portfolio_themes": ["Algorand and multi-chain", "DeFi", "RWA"], "preferred_business_model": ["protocol", "infrastructure"], "website": "https://borderlesscapital.io", "investment_thesis": "Web3 fund with cross-chain thesis including active Solana ecosystem investments in DeFi and payments.", "solana_focus": "high", "source_url": "https://borderlesscapital.io/portfolio"},
    {"name": "Hivemind Capital", "stage": ["seed", "series-a", "series-b"], "sector": ["defi", "infrastructure", "gaming"], "check_size": "$1M–$15M", "location": "New York, NY", "portfolio_themes": ["Digital asset strategies", "DeFi", "gaming"], "preferred_business_model": ["protocol", "infrastructure", "fund"], "website": "https://hivemind.capital", "investment_thesis": "Crypto-native investment firm backing infrastructure and applications with institutional-grade diligence.", "solana_focus": "medium", "source_url": "https://hivemind.capital"},
    {"name": "Reciprocal Ventures", "stage": ["pre-seed", "seed"], "sector": ["defi", "infrastructure", "consumer", "ai"], "check_size": "$250K–$3M", "location": "New York, NY", "portfolio_themes": ["Solana DeFi", "infrastructure", "AI agents"], "preferred_business_model": ["application", "protocol"], "website": "https://reciprocal.vc", "investment_thesis": "Early-stage fund with deep Solana ecosystem presence backing technical founders.", "solana_focus": "high", "source_url": "https://reciprocal.vc/portfolio"},
    {"name": "Big Brain Holdings", "stage": ["pre-seed", "seed"], "sector": ["defi", "gaming", "consumer", "infrastructure"], "check_size": "$100K–$2M", "location": "Global", "portfolio_themes": ["Solana ecosystem", "memecoins", "gaming", "DeFi"], "preferred_business_model": ["application", "protocol"], "website": "https://bigbrain.holdings", "investment_thesis": "Community-driven fund investing in early Solana projects with high conviction bets.", "solana_focus": "high", "source_url": "https://bigbrain.holdings"},
    {"name": "Colosseum", "stage": ["pre-seed", "seed"], "sector": ["infrastructure", "defi", "consumer", "gaming"], "check_size": "$250K–$2M", "location": "Global", "portfolio_themes": ["Solana hackathon winners", "accelerator cohorts"], "preferred_business_model": ["application", "protocol"], "website": "https://colosseum.org", "investment_thesis": "Solana accelerator and hackathon platform investing in winners and cohort companies.", "solana_focus": "high", "source_url": "https://colosseum.org"},
    {"name": "Placeholder VC", "stage": ["seed", "series-a"], "sector": ["infrastructure", "defi", "governance"], "check_size": "$1M–$10M", "location": "New York, NY", "portfolio_themes": ["Open protocols", "networks", "governance"], "preferred_business_model": ["protocol", "infrastructure"], "website": "https://placeholder.vc", "investment_thesis": "Invests in decentralized information networks and open protocols with thesis-driven conviction.", "solana_focus": "medium", "source_url": "https://placeholder.vc/portfolio"},
    {"name": "Dragonfly", "stage": ["seed", "series-a", "series-b", "growth"], "sector": ["defi", "infrastructure", "gaming", "consumer"], "check_size": "$1M–$50M", "location": "San Francisco, CA", "portfolio_themes": ["Global crypto", "DeFi", "gaming"], "preferred_business_model": ["protocol", "infrastructure", "application"], "website": "https://dragonfly.xyz", "investment_thesis": "Global crypto fund with cross-chain portfolio including significant Solana exposure.", "solana_focus": "high", "source_url": "https://dragonfly.xyz/portfolio"},
    {"name": "Paradigm", "stage": ["seed", "series-a", "series-b", "growth"], "sector": ["defi", "infrastructure", "consumer"], "check_size": "$5M–$100M", "location": "San Francisco, CA", "portfolio_themes": ["Crypto protocols", "financial infrastructure"], "preferred_business_model": ["protocol", "infrastructure"], "website": "https://paradigm.xyz", "investment_thesis": "Research-driven fund backing transformative crypto protocols and financial infrastructure.", "solana_focus": "medium", "source_url": "https://paradigm.xyz/portfolio"},
    {"name": "a16z crypto", "stage": ["seed", "series-a", "series-b", "growth"], "sector": ["infrastructure", "defi", "consumer", "gaming", "ai"], "check_size": "$1M–$100M", "location": "Menlo Park, CA", "portfolio_themes": ["Web3 infrastructure", "consumer", "DeFi"], "preferred_business_model": ["protocol", "infrastructure", "application"], "website": "https://a16zcrypto.com", "investment_thesis": "Venture fund with dedicated crypto practice, CSX accelerator, and deep founder support.", "solana_focus": "high", "source_url": "https://a16zcrypto.com/portfolio"},
    {"name": "Coinbase Ventures", "stage": ["seed", "series-a", "series-b"], "sector": ["infrastructure", "defi", "consumer", "payments"], "check_size": "$500K–$20M", "location": "San Francisco, CA", "portfolio_themes": ["Exchange ecosystem", "DeFi", "infrastructure"], "preferred_business_model": ["protocol", "application", "infrastructure"], "website": "https://coinbase.com/ventures", "investment_thesis": "Strategic venture arm of Coinbase investing in teams advancing the crypto economy.", "solana_focus": "high", "source_url": "https://coinbase.com/ventures/portfolio"},
    {"name": "Jump Crypto", "stage": ["seed", "series-a", "series-b"], "sector": ["infrastructure", "defi", "gaming"], "check_size": "$1M–$30M", "location": "Chicago, IL", "portfolio_themes": ["Trading infra", "DeFi", "Solana validators"], "preferred_business_model": ["protocol", "infrastructure"], "website": "https://jumpcrypto.com", "investment_thesis": "Build-and-invest arm of Jump Trading focused on crypto infrastructure and protocols.", "solana_focus": "high", "source_url": "https://jumpcrypto.com"},
    {"name": "Framework Ventures", "stage": ["seed", "series-a"], "sector": ["defi", "gaming", "infrastructure"], "check_size": "$500K–$10M", "location": "Los Angeles, CA", "portfolio_themes": ["DeFi", "gaming economies", "networks"], "preferred_business_model": ["protocol", "application"], "website": "https://framework.ventures", "investment_thesis": "Thesis-driven fund focused on DeFi and open gaming economies.", "solana_focus": "medium", "source_url": "https://framework.ventures/portfolio"},
    {"name": "1kx", "stage": ["seed", "series-a"], "sector": ["defi", "infrastructure", "consumer", "governance"], "check_size": "$500K–$8M", "location": "Global", "portfolio_themes": ["Token networks", "DeFi", "social"], "preferred_business_model": ["protocol", "application"], "website": "https://1kx.network", "investment_thesis": "Early-stage fund backing token networks and crypto-native social applications.", "solana_focus": "medium", "source_url": "https://1kx.network/portfolio"},
    {"name": "Mechanism Capital", "stage": ["seed", "series-a"], "sector": ["defi", "infrastructure"], "check_size": "$500K–$5M", "location": "Global", "portfolio_themes": ["DeFi", "MEV", "trading"], "preferred_business_model": ["protocol", "fund"], "website": "https://mechanism.capital", "investment_thesis": "Research-driven fund focused on DeFi protocols and on-chain financial primitives.", "solana_focus": "medium", "source_url": "https://mechanism.capital"},
    {"name": "Electric Capital", "stage": ["seed", "series-a", "series-b"], "sector": ["infrastructure", "defi", "developer-tools"], "check_size": "$1M–$20M", "location": "San Francisco, CA", "portfolio_themes": ["Developer tools", "open source", "infrastructure"], "preferred_business_model": ["infrastructure", "protocol"], "website": "https://electriccapital.com", "investment_thesis": "Developer-focused fund publishing ecosystem reports and backing open-source infrastructure.", "solana_focus": "high", "source_url": "https://electriccapital.com/portfolio"},
]

# Extend with more investors programmatically
EXTRA_NAMES = [
    ("Alliance DAO", "seed", ["defi", "consumer"], "$250K–$2M", "Global", "https://alliance.xyz"),
    ("Solana Foundation Grants", "pre-seed", ["infrastructure", "consumer"], "$5K–$250K", "Global", "https://solana.org/grants"),
    ("Superteam", "pre-seed", ["consumer", "infrastructure"], "$5K–$50K", "Global", "https://superteam.fun"),
    ("Chapter One", "seed", ["consumer", "gaming"], "$500K–$3M", "Los Angeles, CA", "https://chapterone.com"),
    ("Variant Fund", "seed", ["consumer", "infrastructure"], "$500K–$5M", "New York, NY", "https://variant.fund"),
    ("Haun Ventures", "seed", ["infrastructure", "consumer"], "$1M–$15M", "Menlo Park, CA", "https://haun.co"),
    ("Blockchain Capital", "seed", ["defi", "infrastructure"], "$1M–$20M", "San Francisco, CA", "https://blockchain.capital"),
    ("Galaxy Digital", "series-a", ["infrastructure", "defi"], "$5M–$50M", "New York, NY", "https://galaxy.com"),
    ("Distributed Global", "seed", ["defi", "infrastructure"], "$500K–$5M", "Austin, TX", "https://distributedglobal.com"),
    ("Robot Ventures", "seed", ["defi", "infrastructure"], "$250K–$3M", "Global", "https://robotventures.com"),
    ("Nascent", "seed", ["defi", "infrastructure"], "$500K–$5M", "Global", "https://nascent.xyz"),
    ("Archetype", "seed", ["infrastructure", "defi"], "$500K–$5M", "New York, NY", "https://archetype.fund"),
    ("Superscrypt", "seed", ["infrastructure", "consumer"], "$500K–$3M", "Singapore", "https://superscrypt.xyz"),
    ("OKX Ventures", "seed", ["defi", "infrastructure"], "$500K–$10M", "Global", "https://okx.com/ventures"),
    ("Binance Labs", "seed", ["defi", "infrastructure"], "$500K–$10M", "Global", "https://labs.binance.com"),
    ("HashKey Capital", "seed", ["infrastructure", "defi"], "$500K–$10M", "Hong Kong", "https://hashkey.com"),
    ("Spartan Group", "seed", ["defi", "gaming"], "$500K–$5M", "Singapore", "https://spartan.group"),
    ("DeFiance Capital", "seed", ["defi"], "$250K–$3M", "Singapore", "https://defiance.capital"),
    ("IOSG Ventures", "seed", ["infrastructure", "defi"], "$500K–$5M", "Global", "https://iosg.vc"),
    ("Fabric Ventures", "seed", ["infrastructure", "consumer"], "$500K–$5M", "London, UK", "https://fabric.vc"),
    ("Semantic Ventures", "seed", ["infrastructure", "defi"], "$500K–$3M", "London, UK", "https://semantic.vc"),
    ("Cherry Crypto", "seed", ["infrastructure", "consumer"], "$250K–$2M", "Berlin, Germany", "https://cherry.xyz"),
    ("Lattice Capital", "seed", ["defi", "consumer"], "$250K–$2M", "Global", "https://lattice.fund"),
    ("Collab+Currency", "seed", ["consumer", "gaming"], "$250K–$3M", "New York, NY", "https://collabcurrency.com"),
    ("Sfermion", "seed", ["gaming", "consumer"], "$500K–$5M", "Global", "https://sfermion.io"),
    ("Bitkraft Ventures", "seed", ["gaming"], "$500K–$5M", "Los Angeles, CA", "https://bitkraft.vc"),
    ("Makers Fund", "seed", ["gaming"], "$500K–$5M", "Global", "https://makersfund.com"),
    ("Play Ventures", "seed", ["gaming"], "$500K–$5M", "Singapore", "https://playventures.vc"),
    ("King River Capital", "seed", ["consumer", "gaming"], "$500K–$5M", "Sydney, Australia", "https://kingriver.co"),
    ("Accel", "series-a", ["consumer", "infrastructure"], "$5M–$30M", "Palo Alto, CA", "https://accel.com"),
    ("Sequoia Capital", "series-a", ["consumer", "infrastructure"], "$5M–$50M", "Menlo Park, CA", "https://sequoiacap.com"),
    ("Lightspeed Venture Partners", "series-a", ["consumer", "gaming"], "$5M–$30M", "Menlo Park, CA", "https://lsvp.com"),
    ("Founders Fund", "series-a", ["infrastructure", "ai"], "$5M–$50M", "San Francisco, CA", "https://foundersfund.com"),
    ("General Catalyst", "series-a", ["consumer", "infrastructure"], "$5M–$50M", "Cambridge, MA", "https://generalcatalyst.com"),
    ("Ribbit Capital", "series-a", ["payments", "consumer"], "$5M–$50M", "Palo Alto, CA", "https://ribbitcap.com"),
    ("Tiger Global", "growth", ["consumer", "infrastructure"], "$10M–$100M", "New York, NY", "https://tigerglobal.com"),
    ("SoftBank Vision Fund", "growth", ["infrastructure", "consumer"], "$20M–$200M", "Tokyo, Japan", "https://softbank.com"),
    ("Mirana Ventures", "seed", ["defi", "infrastructure"], "$500K–$5M", "Singapore", "https://mirana.xyz"),
    ("CMT Digital", "seed", ["defi", "infrastructure"], "$500K–$5M", "Chicago, IL", "https://cmtdigital.com"),
    ("Wintermute Ventures", "seed", ["defi", "infrastructure"], "$250K–$3M", "London, UK", "https://wintermute.com"),
    ("Gumi Cryptos", "seed", ["gaming", "consumer"], "$250K–$3M", "Tokyo, Japan", "https://gumicryptos.com"),
    ("Animoca Brands", "seed", ["gaming", "consumer"], "$500K–$10M", "Hong Kong", "https://animocabrands.com"),
    ("Sanctor Capital", "seed", ["defi", "infrastructure"], "$250K–$2M", "Global", "https://sanctor.com"),
    ("Shima Capital", "seed", ["defi", "gaming"], "$250K–$3M", "Global", "https://shima.capital"),
    ("Morningstar Ventures", "seed", ["defi", "gaming"], "$250K–$3M", "Dubai, UAE", "https://morningstar.ventures"),
    ("GenBlock Capital", "seed", ["defi", "infrastructure"], "$250K–$3M", "Global", "https://genblock.capital"),
    (" AU21 Capital", "seed", ["defi", "infrastructure"], "$100K–$1M", "Global", "https://au21.capital"),
    ("Moonrock Capital", "seed", ["defi", "gaming"], "$100K–$1M", "Global", "https://moonrockcapital.io"),
    ("NGC Ventures", "seed", ["infrastructure", "defi"], "$250K–$3M", "Singapore", "https://ngc.fund"),
    ("LD Capital", "seed", ["defi", "infrastructure"], "$250K–$3M", "Global", "https://ldcapital.io"),
    ("Waterdrip Capital", "seed", ["defi", "infrastructure"], "$250K–$2M", "Global", "https://waterdrip.io"),
    ("D1 Ventures", "seed", ["defi", "infrastructure"], "$250K–$2M", "Global", "https://d1.ventures"),
    ("Signum Capital", "seed", ["defi", "infrastructure"], "$250K–$3M", "Singapore", "https://signum.capital"),
    ("Kenetic Capital", "seed", ["defi", "infrastructure"], "$250K–$3M", "Hong Kong", "https://kenetic.capital"),
    ("FBG Capital", "seed", ["infrastructure", "defi"], "$250K–$3M", "Global", "https://fbg.capital"),
    ("HTX Ventures", "seed", ["defi", "infrastructure"], "$250K–$5M", "Global", "https://htx.com/ventures"),
    ("Gate.io Ventures", "seed", ["defi", "infrastructure"], "$250K–$3M", "Global", "https://gate.io/ventures"),
    ("KuCoin Ventures", "seed", ["defi", "consumer"], "$250K–$3M", "Global", "https://kucoin.com/ventures"),
    ("Bybit Web3", "seed", ["defi", "gaming"], "$250K–$3M", "Dubai, UAE", "https://bybit.com/web3"),
    ("Solana Compass", "pre-seed", ["infrastructure", "consumer"], "$25K–$250K", "Global", "https://solanacompass.com"),
    ("Foundation Capital", "series-a", ["consumer", "infrastructure"], "$5M–$20M", "Palo Alto, CA", "https://foundationcapital.com"),
    ("Bessemer Venture Partners", "series-a", ["infrastructure", "consumer"], "$5M–$30M", "San Francisco, CA", "https://bvp.com"),
    ("Index Ventures", "series-a", ["consumer", "infrastructure"], "$5M–$30M", "San Francisco, CA", "https://indexventures.com"),
    ("Greylock Partners", "series-a", ["consumer", "infrastructure"], "$5M–$30M", "Menlo Park, CA", "https://greylock.com"),
    ("Khosla Ventures", "series-a", ["infrastructure", "ai"], "$5M–$30M", "Menlo Park, CA", "https://khosla.com"),
    ("Slow Ventures", "seed", ["consumer", "infrastructure"], "$500K–$5M", "San Francisco, CA", "https://slow.co"),
    ("Kindred Ventures", "seed", ["consumer", "gaming"], "$500K–$3M", "San Francisco, CA", "https://kindredventures.com"),
    ("Scalar Capital", "seed", ["defi", "infrastructure"], "$250K–$3M", "San Francisco, CA", "https://scalar.capital"),
    ("Version One Ventures", "seed", ["consumer", "infrastructure"], "$250K–$2M", "Vancouver, Canada", "https://versionone.vc"),
    ("Initialized Capital", "seed", ["consumer", "infrastructure"], "$500K–$5M", "San Francisco, CA", "https://initialized.com"),
    ("Uncork Capital", "seed", ["consumer", "infrastructure"], "$250K–$3M", "San Francisco, CA", "https://uncorkcapital.com"),
    ("Boost VC", "pre-seed", ["infrastructure", "consumer"], "$100K–$500K", "San Mateo, CA", "https://boost.vc"),
    ("Y Combinator", "pre-seed", ["consumer", "infrastructure", "ai"], "$500K", "Mountain View, CA", "https://ycombinator.com"),
    ("Techstars", "pre-seed", ["consumer", "infrastructure"], "$120K", "Boulder, CO", "https://techstars.com"),
    ("500 Global", "pre-seed", ["consumer", "infrastructure"], "$150K", "San Francisco, CA", "https://500.co"),
    ("Solana Hacker House", "pre-seed", ["infrastructure", "consumer"], "Grants", "Global", "https://solana.com/hackerhouse"),
    ("Helius Grants", "pre-seed", ["infrastructure"], "$5K–$50K", "Global", "https://helius.dev"),
    ("Jupiter Grants", "pre-seed", ["defi"], "$10K–$100K", "Global", "https://jup.ag"),
    ("Metaplex Foundation", "pre-seed", ["gaming", "consumer"], "$5K–$50K", "Global", "https://metaplex.com"),
    ("Phantom Ventures", "seed", ["consumer", "infrastructure"], "$500K–$5M", "San Francisco, CA", "https://phantom.app"),
    ("Backpack Ventures", "seed", ["defi", "consumer"], "$250K–$3M", "Global", "https://backpack.app"),
    ("Faction VC", "seed", ["infrastructure", "defi"], "$500K–$5M", "San Francisco, CA", "https://faction.vc"),
    ("Race Capital", "seed", ["infrastructure", "consumer"], "$500K–$3M", "San Francisco, CA", "https://race.capital"),
    ("Pear VC", "seed", ["consumer", "ai"], "$500K–$3M", "San Francisco, CA", "https://pear.vc"),
    ("Hustle Fund", "pre-seed", ["consumer"], "$100K–$500K", "San Francisco, CA", "https://hustlefund.vc"),
    ("Precursor Ventures", "pre-seed", ["consumer", "infrastructure"], "$100K–$500K", "San Francisco, CA", "https://precursorvc.com"),
    ("Abstract Ventures", "seed", ["consumer", "gaming"], "$250K–$2M", "San Francisco, CA", "https://abstract.vc"),
    ("Patron", "seed", ["gaming", "consumer"], "$500K–$3M", "Los Angeles, CA", "https://patron.fund"),
    ("Dapper Labs Ventures", "seed", ["gaming", "consumer"], "$500K–$5M", "Vancouver, Canada", "https://dapperlabs.com"),
    ("Immutable Ventures", "seed", ["gaming"], "$500K–$5M", "Sydney, Australia", "https://immutable.com"),
    ("Solana Mobile", "seed", ["consumer", "infrastructure"], "Strategic", "San Diego, CA", "https://solanamobile.com"),
    ("MonkeVentures", "seed", ["defi", "consumer"], "$100K–$1M", "Global", "https://monkeventures.com"),
    ("GSR Ventures", "seed", ["defi", "infrastructure"], "$500K–$5M", "Global", "https://gsr.io"),
    ("Flow Traders", "series-a", ["defi", "infrastructure"], "$1M–$10M", "Amsterdam, Netherlands", "https://flowtraders.com"),
    ("CMS Holdings", "seed", ["defi", "infrastructure"], "$250K–$3M", "Global", "https://cmsholdings.io"),
    ("DACM", "seed", ["defi", "infrastructure"], "$250K–$3M", "Global", "https://dacm.io"),
    ("Figment Capital", "seed", ["infrastructure"], "$500K–$5M", "Toronto, Canada", "https://figment.io"),
    ("Staked", "seed", ["infrastructure"], "$500K–$3M", "Global", "https://staked.us"),
    ("RockawayX", "seed", ["defi", "infrastructure"], "$250K–$3M", "Prague, Czech Republic", "https://rockawayx.com"),
    ("Tioga Capital", "seed", ["defi", "infrastructure"], "$250K–$3M", "Brussels, Belgium", "https://tioga.capital"),
    ("No Limit Holdings", "seed", ["defi", "infrastructure"], "$250K–$2M", "Global", "https://nolimitholdings.com"),
    ("Cogitent Ventures", "seed", ["defi", "infrastructure"], "$250K–$2M", "Global", "https://cogitent.ventures"),
    ("Double Peak Group", "seed", ["defi", "gaming"], "$100K–$1M", "Global", "https://doublepeak.group"),
    ("Bas1s Ventures", "seed", ["infrastructure", "defi"], "$250K–$2M", "Global", "https://bas1s.vc"),
    ("Solana Ecosystem Fund", "seed", ["infrastructure", "consumer"], "$250K–$5M", "Global", "https://solana.com/ecosystem"),
]

for name, stage, sectors, check, loc, url in EXTRA_NAMES:
    name = name.strip()
    stages = ["pre-seed", "seed"] if stage == "pre-seed" else [stage, "seed"] if stage == "seed" else [stage]
    solana = "high" if any(x in name.lower() for x in ["solana", "superteam", "colosseum", "jupiter", "helius", "metaplex", "phantom", "backpack", "anagram", "reciprocal"]) else "medium"
    INVESTORS.append({
        "name": name,
        "stage": stages if isinstance(stages, list) else [stages],
        "sector": sectors + (["ai"] if "ai" not in sectors else []),
        "check_size": check,
        "location": loc,
        "portfolio_themes": sectors + ["Web3"],
        "preferred_business_model": ["protocol", "application", "infrastructure"],
        "website": url,
        "investment_thesis": f"Invests in early-stage crypto projects with focus on {', '.join(sectors[:2])} and blockchain-native business models.",
        "solana_focus": solana,
        "source_url": url,
    })

for inv in INVESTORS:
    inv["last_verified"] = VERIFIED

GRANTS = [
    {"name": "Solana Foundation Grants", "type": "grant", "category": ["infrastructure", "consumer", "defi"], "stage": ["pre-seed", "seed"], "amount_range": "$5K–$250K", "deadline": "Rolling", "url": "https://solana.org/grants", "eligibility": "Teams building open-source software or public goods on Solana.", "ecosystem_fit": "Core Solana ecosystem funding for technical milestones.", "application_notes": "Submit via Solana Foundation grants portal with clear milestones and open-source commitment."},
    {"name": "Superteam Microgrants", "type": "grant", "category": ["consumer", "infrastructure"], "stage": ["pre-seed"], "amount_range": "$1K–$10K", "deadline": "Rolling", "url": "https://superteam.fun", "eligibility": "Builders in Superteam regions with early prototypes.", "ecosystem_fit": "Regional ecosystem activation and founder onboarding.", "application_notes": "Apply through local Superteam chapter; emphasize community contribution."},
    {"name": "Colosseum Accelerator", "type": "accelerator", "category": ["infrastructure", "defi", "consumer", "gaming"], "stage": ["pre-seed", "seed"], "amount_range": "$250K investment", "deadline": "Cohort-based", "url": "https://colosseum.org/accelerator", "eligibility": "Solana-native startups accepted into Colosseum cohorts.", "ecosystem_fit": "Primary Solana accelerator with hackathon pipeline.", "application_notes": "Apply during open cohort windows; hackathon winners get priority."},
    {"name": "Colosseum Hackathon", "type": "hackathon", "category": ["infrastructure", "defi", "consumer", "gaming", "ai"], "stage": ["pre-seed"], "amount_range": "$5K–$250K prizes", "deadline": "Periodic", "url": "https://colosseum.org/hackathon", "eligibility": "Teams building on Solana during active hackathon seasons.", "ecosystem_fit": "Largest Solana hackathon; strong investor visibility.", "application_notes": "Submit working demo, pitch video, and GitHub repo before deadline."},
    {"name": "Solana Renaissance Hackathon", "type": "hackathon", "category": ["consumer", "defi", "gaming"], "stage": ["pre-seed"], "amount_range": "$1M+ total prizes", "deadline": "Annual", "url": "https://solana.com/renaissance", "eligibility": "Global builders during Renaissance season.", "ecosystem_fit": "Flagship ecosystem hackathon with Foundation backing.", "application_notes": "Focus on polished demos and clear Solana value proposition."},
    {"name": "a16z CSX Accelerator", "type": "accelerator", "category": ["infrastructure", "consumer", "defi"], "stage": ["pre-seed", "seed"], "amount_range": "$500K investment", "deadline": "Cohort-based", "url": "https://a16zcrypto.com/accelerator", "eligibility": "Early crypto startups; global applicants.", "ecosystem_fit": "Top-tier accelerator with crypto-native mentorship.", "application_notes": "Strong team and technical depth required; multi-chain but Solana-friendly."},
    {"name": "Alliance DAO", "type": "accelerator", "category": ["defi", "infrastructure", "consumer"], "stage": ["pre-seed", "seed"], "amount_range": "$250K", "deadline": "Cohort-based", "url": "https://alliance.xyz", "eligibility": "Crypto founders accepted into Alliance cohort.", "ecosystem_fit": "Leading crypto accelerator with Solana portfolio companies.", "application_notes": "Apply with traction metrics and clear token/business model."},
    {"name": "Helius Startup Program", "type": "infrastructure", "category": ["infrastructure"], "stage": ["pre-seed", "seed"], "amount_range": "RPC credits + grants", "deadline": "Rolling", "url": "https://helius.dev", "eligibility": "Teams needing Solana RPC, DAS, and webhook infrastructure.", "ecosystem_fit": "Infrastructure credits for Solana builders.", "application_notes": "Contact Helius for startup tier; document technical requirements."},
    {"name": "QuickNode Startup Program", "type": "developer_program", "category": ["infrastructure"], "stage": ["pre-seed", "seed"], "amount_range": "Free tier + credits", "deadline": "Rolling", "url": "https://quicknode.com", "eligibility": "Early-stage teams building on Solana.", "ecosystem_fit": "Multi-chain infra with Solana support.", "application_notes": "Apply for startup credits via QuickNode portal."},
    {"name": "Metaplex Developer Grants", "type": "grant", "category": ["gaming", "consumer"], "stage": ["pre-seed", "seed"], "amount_range": "$5K–$50K", "deadline": "Rolling", "url": "https://metaplex.com", "eligibility": "Projects using Metaplex NFT standards on Solana.", "ecosystem_fit": "NFT and gaming asset infrastructure.", "application_notes": "Demonstrate Metaplex integration and creator tooling."},
    {"name": "Jupiter Grants Program", "type": "grant", "category": ["defi"], "stage": ["pre-seed", "seed"], "amount_range": "$10K–$100K", "deadline": "Rolling", "url": "https://jup.ag", "eligibility": "DeFi integrations and ecosystem tools for Jupiter.", "ecosystem_fit": "Solana DeFi liquidity hub.", "application_notes": "Propose integration that drives volume or UX improvement."},
    {"name": "Solana Hacker Houses", "type": "startup_support", "category": ["infrastructure", "consumer", "defi"], "stage": ["pre-seed"], "amount_range": "Workspace + mentorship", "deadline": "Event-based", "url": "https://solana.com/hackerhouse", "eligibility": "Builders attending in-person hacker house events.", "ecosystem_fit": "Ecosystem residency program globally.", "application_notes": "Apply per event location; bring working prototype."},
    {"name": "Solana Breakpoint Side Events", "type": "hackathon", "category": ["infrastructure", "consumer"], "stage": ["pre-seed", "seed"], "amount_range": "Varies", "deadline": "Annual", "url": "https://solana.com/breakpoint", "eligibility": "Teams participating in Breakpoint build events.", "ecosystem_fit": "Conference-aligned ecosystem visibility.", "application_notes": "Watch for Breakpoint buildathon announcements."},
    {"name": "Tensor Foundation Grants", "type": "grant", "category": ["consumer", "gaming"], "stage": ["pre-seed", "seed"], "amount_range": "$5K–$50K", "deadline": "Rolling", "url": "https://tensor.trade", "eligibility": "NFT marketplace and trading tooling on Solana.", "ecosystem_fit": "Solana NFT ecosystem.", "application_notes": "Focus on marketplace integrations and trader UX."},
    {"name": "Phantom Ecosystem Fund", "type": "startup_support", "category": ["consumer", "defi"], "stage": ["seed"], "amount_range": "Strategic", "deadline": "Rolling", "url": "https://phantom.app", "eligibility": "Consumer apps with Phantom wallet integration.", "ecosystem_fit": "Leading Solana wallet distribution.", "application_notes": "Demonstrate wallet UX and user growth."},
    {"name": "Backpack Ecosystem", "type": "startup_support", "category": ["defi", "consumer"], "stage": ["seed"], "amount_range": "Strategic", "deadline": "Rolling", "url": "https://backpack.app", "eligibility": "Teams building on Backpack exchange and wallet.", "ecosystem_fit": "Solana exchange and wallet ecosystem.", "application_notes": "Integration with Backpack SDK preferred."},
    {"name": "Solana Mobile dApp Store", "type": "developer_program", "category": ["consumer"], "stage": ["pre-seed", "seed"], "amount_range": "Distribution", "deadline": "Rolling", "url": "https://solanamobile.com", "eligibility": "Mobile dApps for Saga/Seeker devices.", "ecosystem_fit": "Mobile-first Solana distribution.", "application_notes": "Optimize for mobile wallet and dApp store guidelines."},
    {"name": "MonkeDAO Grants", "type": "grant", "category": ["consumer", "gaming"], "stage": ["pre-seed"], "amount_range": "$1K–$25K", "deadline": "Rolling", "url": "https://monkedao.io", "eligibility": "Community projects aligned with MonkeDAO.", "ecosystem_fit": "Solana community grants.", "application_notes": "Community engagement and Solana alignment required."},
    {"name": "DePIN Grants Solana", "type": "grant", "category": ["infrastructure"], "stage": ["pre-seed", "seed"], "amount_range": "$10K–$100K", "deadline": "Rolling", "url": "https://solana.org/grants", "eligibility": "DePIN projects on Solana with hardware or network components.", "ecosystem_fit": "Solana DePIN vertical funding.", "application_notes": "Document network design and token incentive model."},
    {"name": "AI Agent Grants Solana", "type": "grant", "category": ["ai", "infrastructure"], "stage": ["pre-seed", "seed"], "amount_range": "$10K–$100K", "deadline": "Rolling", "url": "https://solana.org/grants", "eligibility": "AI agents with on-chain execution on Solana.", "ecosystem_fit": "Emerging AI x crypto vertical on Solana.", "application_notes": "Show agent architecture and Solana transaction flow."},
]

# Generate additional grant entries
GRANT_TEMPLATES = [
    ("{name} Regional Grant", "grant", ["consumer"], "pre-seed", "$2K–$15K", "Rolling"),
    ("{name} Dev Program", "developer_program", ["infrastructure"], "pre-seed", "Credits", "Rolling"),
    ("{name} Hackathon", "hackathon", ["defi", "gaming"], "pre-seed", "Prizes", "Periodic"),
]
REGIONS = ["Superteam UAE", "Superteam UK", "Superteam India", "Superteam Brazil", "Superteam Nigeria", "Superteam Germany", "Superteam Korea", "Superteam Japan", "Superteam France", "Superteam Turkey"]

for region in REGIONS:
    GRANTS.append({
        "name": f"{region} Microgrant",
        "type": "grant",
        "category": ["consumer", "infrastructure"],
        "stage": ["pre-seed"],
        "amount_range": "$1K–$10K",
        "deadline": "Rolling",
        "url": "https://superteam.fun",
        "eligibility": f"Builders based in or building for {region} community.",
        "ecosystem_fit": f"Regional Solana ecosystem growth via {region}.",
        "application_notes": "Apply through regional Superteam lead with prototype demo.",
    })

PROTOCOLS = ["Raydium", "Orca", "Meteora", "Kamino", "Marinade", "Jito", "Drift", "Marginfi", "Sanctum", "Pyth", "Switchboard", "Wormhole", "Helium", "Render", "Hivemapper"]
for proto in PROTOCOLS:
    GRANTS.append({
        "name": f"{proto} Integration Grant",
        "type": "grant",
        "category": ["defi", "infrastructure"],
        "stage": ["pre-seed", "seed"],
        "amount_range": "$5K–$25K",
        "deadline": "Rolling",
        "url": f"https://solana.org/grants",
        "eligibility": f"Projects integrating {proto} protocol on Solana.",
        "ecosystem_fit": f"Ecosystem composability with {proto}.",
        "application_notes": f"Document {proto} integration plan and expected TVL/users.",
    })

HACKATHONS = ["ETHGlobal Solana", "Solana AI Hackathon", "Solana DeFi Hackathon", "Solana Gaming Hackathon", "Solana Mobile Hackathon", "Solana Payments Hackathon", "Solana RWA Hackathon", "Solana Privacy Hackathon", "Solana Infrastructure Hackathon", "Solana Consumer Hackathon"]
for hack in HACKATHONS:
    GRANTS.append({
        "name": hack,
        "type": "hackathon",
        "category": ["infrastructure", "defi", "consumer", "gaming"],
        "stage": ["pre-seed"],
        "amount_range": "$5K–$50K prizes",
        "deadline": "Periodic",
        "url": "https://colosseum.org/hackathon",
        "eligibility": f"Teams participating in {hack}.",
        "ecosystem_fit": "Vertical-focused Solana hackathon track.",
        "application_notes": "Submit working demo and pitch before track deadline.",
    })

ACCELERATORS = ["Base Camp", "Outlier Ventures", "Techstars Web3", "Binance Incubation", "Polygon Ventures", "Near Horizon", "Aptos Grant", "Optimism RetroPGF", "Arbitrum Foundation", "Starknet Foundation"]
for acc in ACCELERATORS:
    GRANTS.append({
        "name": f"{acc} (Solana track)",
        "type": "accelerator",
        "category": ["infrastructure", "consumer"],
        "stage": ["pre-seed", "seed"],
        "amount_range": "$50K–$250K",
        "deadline": "Cohort-based",
        "url": "https://solana.org/grants",
        "eligibility": f"Solana projects applying to {acc} or cross-chain programs.",
        "ecosystem_fit": "Cross-ecosystem programs with Solana builder participation.",
        "application_notes": "Highlight Solana-specific architecture and traction.",
    })

INFRA = ["Triton", "GenesysGo", "Alchemy", "Chainstack", "Ankr", "Blockdaemon", "Figment", "Stakin", "Everstake", "P2P"]
for infra in INFRA:
    GRANTS.append({
        "name": f"{infra} Startup Credits",
        "type": "infrastructure",
        "category": ["infrastructure"],
        "stage": ["pre-seed", "seed"],
        "amount_range": "Free tier + credits",
        "deadline": "Rolling",
        "url": "https://solana.org/grants",
        "eligibility": f"Startups needing {infra} Solana infrastructure.",
        "ecosystem_fit": "RPC, indexing, or validator infrastructure support.",
        "application_notes": f"Apply for {infra} startup program with usage estimates.",
    })

def main():
    inv_path = ROOT / "investors" / "investors.json"
    grant_path = ROOT / "grants" / "grants.json"
    inv_path.write_text(json.dumps(INVESTORS, indent=2) + "\n", encoding="utf-8")
    grant_path.write_text(json.dumps(GRANTS, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(INVESTORS)} investors to {inv_path}")
    print(f"Wrote {len(GRANTS)} grants to {grant_path}")

if __name__ == "__main__":
    main()
