import pandas as pd
import numpy as np
import os, math, random, datetime

RNG = np.random.default_rng(42)
random.seed(42)
os.makedirs("data", exist_ok=True)

# 1. MERCHANTS (8 rows)
merchants = pd.DataFrame({
    "merchant_id":          [f"M{str(i).zfill(3)}" for i in range(1, 9)],
    "merchant_name":        ["FlipMart","QuickKart","BazaarX","ZoomPay","UrbanBuy","DealZone","ShopRocket","PayEasy"],
    "segment":              ["Enterprise","Enterprise","Mid-Market","Mid-Market","SMB","SMB","SMB","Mid-Market"],
    "mdr_rate_pct":         [2.20, 2.10, 1.90, 1.80, 1.60, 1.50, 1.40, 1.75],
    "gateway_cost_pct":     [1.10, 1.05, 0.95, 0.90, 0.75, 0.70, 0.60, 0.85],
    "monthly_platform_fee": [150000, 120000, 60000, 55000, 15000, 12000, 10000, 48000],
})
merchants.to_csv("data/merchants.csv", index=False)

# 2. CHECKOUT SESSIONS (100,000 rows across 60 days)
N = 100_000
merchant_ids    = merchants["merchant_id"].tolist()
platforms       = ["Android", "iOS", "Web"]
city_tiers      = ["Tier-1", "Tier-2", "Tier-3"]
payment_methods = ["UPI_Intent", "UPI_Collect", "Card", "BNPL", "NetBanking"]
failure_reasons = ["UPI_Collect_Timeout", "Bank_Decline", "OTP_Drop", "Insufficient_Funds"]

base_date = datetime.date(2024, 3, 1)
day_offsets = RNG.integers(0, 60, size=N)
session_dates = [base_date + datetime.timedelta(days=int(d)) for d in day_offsets]
periods = np.where(day_offsets < 30, "Pre-Release", "Post-Release")

platform_arr = RNG.choice(platforms, size=N, p=[0.50, 0.25, 0.25])
city_tier_arr = np.where(
    periods == "Pre-Release",
    RNG.choice(city_tiers, size=N, p=[0.40, 0.32, 0.28]),
    RNG.choice(city_tiers, size=N, p=[0.33, 0.30, 0.37]),
)
pm_arr = RNG.choice(payment_methods, size=N, p=[0.40, 0.25, 0.20, 0.08, 0.07])
mid_arr = RNG.choice(merchant_ids, size=N)

base_conv = np.where(platform_arr == "Android", 0.195, np.where(platform_arr == "iOS", 0.210, 0.185))
tier_adj  = np.where(city_tier_arr == "Tier-2", -0.010, np.where(city_tier_arr == "Tier-3", -0.030, 0.0))
pm_adj    = np.select(
    [pm_arr == "UPI_Intent", pm_arr == "Card", pm_arr == "BNPL", pm_arr == "NetBanking"],
    [0.030, -0.010, -0.020, -0.015],
    default=0.0
)
bug_mask  = (periods == "Post-Release") & (platform_arr == "Android") & (pm_arr == "UPI_Collect")
conv_prob = np.clip(base_conv + tier_adj + pm_adj + np.where(bug_mask, -0.195, 0.0), 0.02, 0.99)
converted_arr = (RNG.random(N) < conv_prob).astype(int)

stage_cart = np.ones(N, dtype=int)
stage_payment_page = ((RNG.random(N) < 0.88) | (converted_arr == 1)).astype(int)
stage_auth_otp = (((RNG.random(N) < 0.72) & (stage_payment_page == 1)) | (converted_arr == 1)).astype(int)
stage_order_success = converted_arr.copy()
basket_val = RNG.lognormal(mean=7.5, sigma=0.8, size=N).round(2)

lat_mean = np.where(
    bug_mask, math.log(8.6),
    np.where(pm_arr == "UPI_Collect", math.log(2.9),
    np.where(pm_arr == "UPI_Intent", math.log(1.5),
    np.where(pm_arr == "Card", math.log(3.5), math.log(4.0))))
)
latency = np.round(RNG.lognormal(mean=lat_mean, sigma=0.30), 2)

fail_arr = np.array(["None"] * N, dtype=object)
failed_mask = (stage_order_success == 0) & (stage_payment_page == 1)
for idx in np.where(failed_mask)[0]:
    if bug_mask[idx]:
        fail_arr[idx] = RNG.choice(failure_reasons, p=[0.72, 0.12, 0.09, 0.07])
    elif pm_arr[idx] == "UPI_Collect":
        fail_arr[idx] = RNG.choice(failure_reasons, p=[0.45, 0.25, 0.18, 0.12])
    elif pm_arr[idx] == "Card":
        fail_arr[idx] = RNG.choice(failure_reasons, p=[0.05, 0.60, 0.20, 0.15])
    else:
        fail_arr[idx] = RNG.choice(failure_reasons, p=[0.10, 0.40, 0.30, 0.20])

sessions = pd.DataFrame({
    "session_id":          [f"S{str(i).zfill(7)}" for i in range(N)],
    "merchant_id":         mid_arr,
    "session_date":        pd.to_datetime(session_dates),
    "period":              periods,
    "platform":            platform_arr,
    "city_tier":           city_tier_arr,
    "payment_method":      pm_arr,
    "stage_cart":          stage_cart,
    "stage_payment_page":  stage_payment_page,
    "stage_auth_otp":      stage_auth_otp,
    "stage_order_success": stage_order_success,
    "basket_value":        basket_val,
    "latency_sec":         latency,
    "failure_reason":      fail_arr,
})
sessions.to_csv("data/checkout_sessions.csv", index=False)

# 3. AB EXPERIMENT (60,000 users across 14 days + Pre-Experiment Covariates for CUPED)
N_AB = 60_000
variants = np.array(["Control"] * 30_012 + ["Treatment"] * 29_988)[RNG.permutation(N_AB)]
ab_platforms  = RNG.choice(["Android","iOS","Web"], size=N_AB, p=[0.52, 0.26, 0.22])
ab_city_tiers = RNG.choice(["Tier-1","Tier-2","Tier-3"], size=N_AB, p=[0.38, 0.33, 0.29])
ab_segments   = RNG.choice(["Enterprise","Mid-Market","SMB"], size=N_AB, p=[0.25, 0.40, 0.35])
exp_days      = RNG.integers(1, 15, size=N_AB)  # 14-day sequential window

# Pre-experiment user affinity & historical 30-day GMV (correlated with post-assignment behavior for CUPED)
user_affinity = RNG.normal(0.0, 0.06, size=N_AB)
pre_exp_conv_rate = np.clip(0.155 + user_affinity + RNG.normal(0, 0.02, N_AB), 0.01, 0.85)
pre_exp_gmv = np.round(np.maximum(0, RNG.lognormal(mean=6.8, sigma=0.7, size=N_AB) * (pre_exp_conv_rate / 0.155)), 2)

# Slight Day 1-2 novelty bump (+0.35 pp) that settles into durable structural lift (+1.79 pp)
novelty_adj = np.where((variants == "Treatment") & (exp_days <= 2), 0.0035, 0.0)
trt_lift = np.where(ab_platforms == "Web", 0.002, np.where(ab_platforms == "Android", 0.024, 0.016))
tier_lift = np.where((variants == "Treatment") & np.isin(ab_city_tiers, ["Tier-2", "Tier-3"]), 0.005, 0.0)
p_ab = np.clip(0.1560 + user_affinity + np.where(variants == "Treatment", trt_lift + tier_lift + novelty_adj, 0.0), 0.01, 0.95)
ab_converted = (RNG.random(N_AB) < p_ab).astype(int)

ab_gmv = np.where(ab_converted == 1, np.round(pre_exp_gmv * RNG.uniform(0.85, 1.35, N_AB) + 450, 2), 0.0)
seg_rate = np.where(ab_segments == "Enterprise", 0.022, np.where(ab_segments == "Mid-Market", 0.018, 0.015))
ab_take = np.round(ab_gmv * seg_rate, 2)

pf_base = np.where(variants == "Control", 0.069, np.where(ab_platforms == "Web", 0.058, 0.038))
ab_pf = (RNG.random(N_AB) < pf_base).astype(int)
ab_latency = np.round(
    np.where(variants == "Control", RNG.lognormal(math.log(4.9), 0.30, N_AB), RNG.lognormal(math.log(2.1), 0.25, N_AB)),
    2
)
ab_refund = (RNG.random(N_AB) < 0.028).astype(int)
ab_chargeback = (RNG.random(N_AB) < 0.004).astype(int)

ab_df = pd.DataFrame({
    "user_id":              [f"U{str(i).zfill(7)}" for i in range(N_AB)],
    "experiment_day":       exp_days,
    "variant":              variants,
    "platform":             ab_platforms,
    "city_tier":            ab_city_tiers,
    "merchant_segment":     ab_segments,
    "pre_exp_conv_rate":    np.round(pre_exp_conv_rate, 4),
    "pre_exp_gmv":          pre_exp_gmv,
    "converted":            ab_converted,
    "order_gmv":            ab_gmv,
    "net_take_rate_inr":    ab_take,
    "payment_failed":       ab_pf,
    "checkout_latency_sec": ab_latency,
    "refunded_7d":          ab_refund,
    "chargeback_flag":      ab_chargeback,
})
ab_df.to_csv("data/ab_experiment.csv", index=False)
print("UPGRADED CSVs written with CUPED covariates & 14-day sequential timestamps.")
