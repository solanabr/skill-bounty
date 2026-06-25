Questionnaire answers
What skill did you build?

pipeit-skill — a Claude Code skill for @pipeit/core, a type-safe Solana transaction builder on @solana/kit. Covers TransactionBuilder, createFlow, executePlan, Jito bundles, parallel RPC, TPU submission, Next.js server handler, and error handling.

What real problem does it solve?

@pipeit/core has a wide API surface that agents consistently get wrong without dedicated context — wrong method calls before executing, missing compute budget on DeFi instructions, unhandled blockhash expiry, mixing up which of the three APIs to reach for, and server/client import confusion. This skill eliminates all of those with a progressive, token-efficient routing structure grounded in the actual published type definitions.

Why is this novel / filling a gap?

No existing skill in the kit covers @pipeit/core. The closest skills (sendaifun, jup-ag) are Jupiter-centric and don't cover pipeit's builder patterns, flow orchestration, or execution strategies. Pipeit is a foundational library for any Solana app using @solana/kit — it deserves a dedicated skill.

How is it production-grade?

All content is derived from the v0.2.7 published npm package type definitions — not hallucinated from training data. Includes enforced coding rules (rules/pipeit-rules.md), decision trees for API selection, correct TypeScript patterns with no any, and a changelog tied to specific versions.

How does it fit the kit structure?

Follows solana-game-skill exactly: skill/ folder with a SKILL.md entry point that routes to focused .md files, agents/, commands/, rules/, installer scripts, and a clear README. Progressive loading — agents only load the sub-skill they need, not all files at once.
