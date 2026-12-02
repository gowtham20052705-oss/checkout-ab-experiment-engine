# Checkout Funnel Root-Cause & A/B Experimentation Engine

End-to-end Fintech Product & Revenue Analytics system diagnosing a post-release checkout conversion drop across **100,000 sessions** and evaluating a **60,000-user randomized A/B experiment** (`One_Tap_UPI_Intent` vs. `Standard_Checkout`).

## Key Findings
- **Root-Cause Isolation (Kitagawa-Oaxaca Decomposition):** Disproved the surface-level Tier-3 traffic mix-shift hypothesis. Over **80%** of the `-2.24 pp` conversion drop (`19.03% -> 16.79%`) was a **Pure Rate Effect** driven by Android SDK v4.14 `UPI_Collect` latency spiking from `2.9s` to `8.6s`.
- **A/B Experiment Verdict:** Verified randomization integrity via Chi-Square SRM (`p > 0.05`) and confirmed a statistically significant **`+1.79 pp` conversion lift** (`p < 0.0001`) with all 4 guardrail metrics (payment failure rate, P95 latency, 7-day refunds, chargebacks) passing.
- **Strategic Decision:** Rollback Android SDK v4.14 `UPI_Collect` to v4.13 and ship One-Tap UPI Intent to mobile (`Android + iOS`) first to capture ~₹4.1 Cr annualized incremental net take-rate profit.

## Tech Stack
- **Data & Statistical Engine:** Python (`pandas`, `numpy`, `duckdb`) — synthetic data generation, Chi-Square SRM, Two-Proportion Z-Test, 95% confidence intervals, and Kitagawa decomposition.
- **SQL Analytics Warehouse:** 8 production DuckDB queries (`CTEs`, `WINDOW` functions, `NTILE` Pareto deciles, `PERCENTILE_CONT`).
- **Interactive BI App:** React 18, Vite, Recharts, Lucide Icons (6-tab executive & experimentation workbench).
