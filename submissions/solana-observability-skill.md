# solana-observability-skill

**Author:** SBALAVIGNESH123
**Repo:** https://github.com/SBALAVIGNESH123/solana-observability-skill
**Version:** 2.0.0
**License:** MIT

## What it does

Production-grade observability skill for the Solana AI Kit. Covers:

- RPC health monitoring with circuit breakers and weighted failover
- Geyser gRPC streaming with backpressure handling and multi-stream failover
- Transaction metrics: landing rate, Jito/MEV, error classification
- Validator monitoring: vote latency, skip rate, delinquency
- Security monitoring: authority changes, drain detection, flash loans
- SLO burn rates with multi-window alerting (Google SRE methodology)
- Cost optimization: CU profiling, dynamic priority fees
- Chaos testing: fault injection framework with CI/CD integration
- Distributed tracing: full OpenTelemetry pipeline
- Grafana dashboards with Terraform provisioning

## Structure

- 12 progressive skill files
- 3 specialized agents (Architect, Incident Responder, Metrics Engineer)
- 3 workflow commands (/obs-health-check, /obs-dashboard-gen, /obs-alert-audit)
- 2 enforced rule sets
- install.sh with auto-update support

## Problem it solves

Every Solana builder hits the same questions: Why did my transaction fail? Why is latency spiking? Is my program being exploited? Right now, teams cobble together monitoring from scratch each time. This skill gives AI agents the full knowledge to build and deploy production monitoring systems for any Solana program -- DeFi, NFT, gaming, payments, or validator infrastructure.

## Install

```bash
curl -fsSL https://raw.githubusercontent.com/SBALAVIGNESH123/solana-observability-skill/main/install.sh | bash
```
