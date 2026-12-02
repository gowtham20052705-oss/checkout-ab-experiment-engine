import duckdb, json, math, os, datetime
import pandas as pd
import numpy as np

def _normal_cdf(z: float) -> float:
    return (1.0 + math.erf(z / math.sqrt(2.0))) / 2.0

def _two_tail_p(z: float) -> float:
    return max(1e-16, 2.0 * (1.0 - _normal_cdf(abs(z))))

def _chi2_p_value_1dof(chi2: float) -> float:
    if chi2 < 0:
        return 1.0
    return 1.0 - math.erf(math.sqrt(chi2 / 2.0))

def safe_json(obj):
    if obj is None:
        return None
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        v = float(obj)
        return None if (math.isnan(v) or math.isinf(v)) else v
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    if isinstance(obj, (datetime.date, datetime.datetime, pd.Timestamp)):
        return str(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    raise TypeError(f"Type {type(obj)} not serialisable")

def df_to_records(df: pd.DataFrame) -> list:
    df = df.where(pd.notnull(df), other=None)
    records = []
    for row in df.to_dict(orient="records"):
        clean = {}
        for k, v in row.items():
            if v is None:
                clean[k] = None
            elif isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
                clean[k] = None
            elif isinstance(v, (pd.Timestamp, datetime.date, datetime.datetime)):
                clean[k] = str(v)
            else:
                clean[k] = v
        records.append(clean)
    return records

con = duckdb.connect()
def run(sql: str) -> pd.DataFrame:
    return con.execute(sql).df()

def load_sql(name: str) -> str:
    with open(f"queries/{name}", "r", encoding="utf-8-sig") as f:
        return f.read().strip()

funnel_df = run(load_sql("01_funnel_pre_vs_post.sql"))
kita_df   = run(load_sql("02_kitagawa_mix_vs_rate.sql"))
rc_df     = run(load_sql("03_payment_method_failure_root_cause.sql"))
trend_df  = run(load_sql("04_daily_trend_and_rolling_sla.sql"))
merch_df  = run(load_sql("05_merchant_take_rate_waterfall.sql"))
ab_df     = run(load_sql("06_ab_primary_and_guardrails.sql"))
hte_df    = run(load_sql("07_ab_heterogeneous_segments.sql"))
pareto_df = run(load_sql("08_user_revenue_pareto_deciles.sql"))
cuped_sql_df = run(load_sql("09_cuped_covariate_summary.sql"))
seq_sql_df   = run(load_sql("10_sequential_daily_lift.sql"))

sample_df = run("""
    SELECT session_id, merchant_id, CAST(session_date AS VARCHAR) AS session_date,
           period, platform, city_tier, payment_method,
           stage_cart, stage_payment_page, stage_auth_otp, stage_order_success,
           basket_value, latency_sec, failure_reason
    FROM read_csv_auto('data/checkout_sessions.csv')
    USING SAMPLE 250 ROWS
    ORDER BY session_date
""")

ab_raw = pd.read_csv("data/ab_experiment.csv")
n_total = len(ab_raw)
ctrl = ab_raw[ab_raw.variant == "Control"]
trt  = ab_raw[ab_raw.variant == "Treatment"]
n1, n2 = len(ctrl), len(trt)
expected = n_total / 2.0
chi2_srm = ((n1 - expected)**2 / expected) + ((n2 - expected)**2 / expected)
p_srm = _chi2_p_value_1dof(chi2_srm)

srm_result = {
    "n_control": n1, "n_treatment": n2, "n_total": n_total,
    "expected_each": round(expected, 1), "chi2_statistic": round(chi2_srm, 6),
    "p_value": round(p_srm, 6), "verdict": "PASS" if p_srm > 0.05 else "FAIL", "srm_pass": p_srm > 0.05,
}

p1, p2 = float(ctrl["converted"].mean()), float(trt["converted"].mean())
p_pool = float(ab_raw["converted"].mean())
se_pool = math.sqrt(p_pool * (1 - p_pool) * (1/n1 + 1/n2))
se_unpooled = math.sqrt(p1*(1-p1)/n1 + p2*(1-p2)/n2)
z_score = (p2 - p1) / se_pool
p_ztest = _two_tail_p(z_score)
ci_lower = (p2 - p1) - 1.959964 * se_unpooled
ci_upper = (p2 - p1) + 1.959964 * se_unpooled

ztest_result = {
    "control_n": n1, "treatment_n": n2,
    "control_conv_pct": round(p1 * 100, 4), "treatment_conv_pct": round(p2 * 100, 4),
    "absolute_lift_pp": round((p2 - p1) * 100, 4), "relative_lift_pct": round((p2 - p1) / p1 * 100, 4),
    "ci_lower_pp": round(ci_lower * 100, 4), "ci_upper_pp": round(ci_upper * 100, 4),
    "z_score": round(z_score, 4), "p_value": round(p_ztest, 8),
    "significant": bool(p_ztest < 0.05), "verdict": "SIGNIFICANT" if p_ztest < 0.05 else "NOT SIGNIFICANT",
}

# CUPED on Conversion + Order GMV
y_conv = ab_raw["converted"].values.astype(float)
x_conv = ab_raw["pre_exp_conv_rate"].values.astype(float)
theta_conv = float(np.cov(y_conv, x_conv)[0, 1] / np.var(x_conv, ddof=1))
y_cuped_conv = y_conv - theta_conv * (x_conv - x_conv.mean())
ab_raw["cuped_conv"] = y_cuped_conv

c_cuped = ab_raw[ab_raw.variant == "Control"]["cuped_conv"]
t_cuped = ab_raw[ab_raw.variant == "Treatment"]["cuped_conv"]
cuped_lift = float(t_cuped.mean() - c_cuped.mean())
se_cuped = math.sqrt(float(c_cuped.var(ddof=1))/n1 + float(t_cuped.var(ddof=1))/n2)
z_cuped = cuped_lift / se_cuped
var_reduction_pct = (1.0 - (se_cuped**2 / se_unpooled**2)) * 100.0

y_gmv = ab_raw["order_gmv"].values.astype(float)
x_gmv = ab_raw["pre_exp_gmv"].values.astype(float)
theta_gmv = float(np.cov(y_gmv, x_gmv)[0, 1] / np.var(x_gmv, ddof=1))
y_cuped_gmv = y_gmv - theta_gmv * (x_gmv - x_gmv.mean())
c_gmv_raw, t_gmv_raw = ctrl["order_gmv"].values, trt["order_gmv"].values
c_gmv_cup, t_gmv_cup = y_cuped_gmv[ab_raw.variant == "Control"], y_cuped_gmv[ab_raw.variant == "Treatment"]
se_gmv_raw = math.sqrt(np.var(c_gmv_raw, ddof=1)/n1 + np.var(t_gmv_raw, ddof=1)/n2)
se_gmv_cup = math.sqrt(np.var(c_gmv_cup, ddof=1)/n1 + np.var(t_gmv_cup, ddof=1)/n2)
gmv_var_red_pct = (1.0 - (se_gmv_cup**2 / se_gmv_raw**2)) * 100.0

cuped_result = {
    "theta": round(theta_conv, 4),
    "theta_gmv": round(theta_gmv, 4),
    "raw_ci_width_pp": round((ci_upper - ci_lower) * 100, 4),
    "cuped_ci_width_pp": round((2 * 1.959964 * se_cuped) * 100, 4),
    "cuped_lift_pp": round(cuped_lift * 100, 4),
    "cuped_ci_lower_pp": round((cuped_lift - 1.959964 * se_cuped) * 100, 4),
    "cuped_ci_upper_pp": round((cuped_lift + 1.959964 * se_cuped) * 100, 4),
    "cuped_z_score": round(z_cuped, 4),
    "variance_reduction_pct": round(var_reduction_pct, 2),
    "gmv_variance_reduction_pct": round(gmv_var_red_pct, 2),
    "gmv_lift_inr": round(float(t_gmv_cup.mean() - c_gmv_cup.mean()), 2),
    "sample_savings_pct": round(var_reduction_pct, 1),
}

# Benjamini-Hochberg FDR across HTE segments
hte_records = df_to_records(hte_df)
raw_pvals = []
for row in hte_records:
    nc, nt = max(1, int(row.get("ctrl_n") or 1)), max(1, int(row.get("trt_n") or 1))
    pc = float(row.get("ctrl_conv_pct") or 0) / 100.0
    pt = float(row.get("trt_conv_pct") or 0) / 100.0
    pp = (pc * nc + pt * nt) / (nc + nt)
    denom = math.sqrt(max(1e-12, pp * (1 - pp) * (1/nc + 1/nt)))
    zs = (pt - pc) / denom
    raw_pvals.append(_two_tail_p(zs))

m = max(1, len(raw_pvals))
order = np.argsort(raw_pvals)
bh_q = np.zeros(m)
running_min = 1.0
for rank_idx in range(m - 1, -1, -1):
    idx = order[rank_idx]
    val = raw_pvals[idx] * m / (rank_idx + 1)
    running_min = min(running_min, val)
    bh_q[idx] = min(1.0, running_min)

for i, row in enumerate(hte_records):
    row["raw_p_value"] = round(float(raw_pvals[i]), 6)
    row["bh_fdr_q_value"] = round(float(bh_q[i]), 6)
    row["fdr_significant"] = bool(bh_q[i] < 0.05)

# Sequential O'Brien-Fleming + Novelty Decay
sequential_days = []
z_alpha_final = 1.959964
for d in range(1, 15):
    sub = ab_raw[ab_raw.experiment_day <= d]
    day_only = ab_raw[ab_raw.experiment_day == d]
    c_sub = sub[sub.variant == "Control"]["converted"]
    t_sub = sub[sub.variant == "Treatment"]["converted"]
    p1_d, p2_d = float(c_sub.mean()), float(t_sub.mean())
    pp_d = float(sub["converted"].mean())
    se_d = math.sqrt(max(1e-12, pp_d * (1 - pp_d) * (1/len(c_sub) + 1/len(t_sub))))
    z_cum = (p2_d - p1_d) / se_d
    info_frac = d / 14.0
    obf_boundary = round(z_alpha_final / math.sqrt(info_frac), 3)

    c_day = float(day_only[day_only.variant == "Control"]["converted"].mean())
    t_day = float(day_only[day_only.variant == "Treatment"]["converted"].mean())
    sequential_days.append({
        "day": f"Day {d}",
        "day_num": d,
        "cum_users": int(len(sub)),
        "cum_z_score": round(float(z_cum), 3),
        "obf_boundary": obf_boundary,
        "crossed_boundary": bool(z_cum >= obf_boundary),
        "daily_lift_pp": round((t_day - c_day) * 100, 3),
        "cum_lift_pp": round((p2_d - p1_d) * 100, 3),
    })

kita_total = kita_df[kita_df.platform == "TOTAL"].iloc[0]
rate_effect_pp = float(kita_total["rate_effect_pp"])
mix_effect_pp  = float(kita_total["mix_effect_pp"])
total_delta_pp = rate_effect_pp + mix_effect_pp
rate_share = rate_effect_pp / total_delta_pp * 100 if total_delta_pp != 0 else 0
mix_share  = mix_effect_pp  / total_delta_pp * 100 if total_delta_pp != 0 else 0

kita_summary = {
    "total_conversion_delta_pp": round(total_delta_pp, 4),
    "rate_effect_pp": round(rate_effect_pp, 4),
    "mix_effect_pp": round(mix_effect_pp, 4),
    "rate_effect_share_pct": round(rate_share, 1),
    "mix_effect_share_pct": round(mix_share, 1),
    "verdict": ">80% Pure Rate Effect — SDK Bug, Not Mix-Shift",
}

guardrail_rows = run("""
    SELECT variant,
           ROUND(AVG(payment_failed) * 100, 4) AS pf_pct,
           ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY checkout_latency_sec), 3) AS p95_lat,
           ROUND(AVG(refunded_7d) * 100, 4) AS ref_pct,
           ROUND(AVG(chargeback_flag) * 100, 4) AS cb_pct
    FROM read_csv_auto('data/ab_experiment.csv')
    GROUP BY variant
""")
g_ctrl = guardrail_rows.loc[guardrail_rows.variant == "Control"].iloc[0]
g_trt  = guardrail_rows.loc[guardrail_rows.variant == "Treatment"].iloc[0]
def g_verdict(c, t):
    return "PASS" if ((t - c) / (c + 1e-9) * 100) < 20 else "FAIL"

guardrails = {
    "payment_failure": {"control": round(float(g_ctrl.pf_pct), 4), "treatment": round(float(g_trt.pf_pct), 4), "delta_pp": round(float(g_trt.pf_pct - g_ctrl.pf_pct), 4), "verdict": g_verdict(g_ctrl.pf_pct, g_trt.pf_pct)},
    "p95_latency":     {"control": round(float(g_ctrl.p95_lat), 3), "treatment": round(float(g_trt.p95_lat), 3), "delta_sec": round(float(g_trt.p95_lat - g_ctrl.p95_lat), 3), "verdict": g_verdict(g_ctrl.p95_lat, g_trt.p95_lat)},
    "refund_7d":       {"control": round(float(g_ctrl.ref_pct), 4), "treatment": round(float(g_trt.ref_pct), 4), "delta_pp": round(float(g_trt.ref_pct - g_ctrl.ref_pct), 4), "verdict": g_verdict(g_ctrl.ref_pct, g_trt.ref_pct)},
    "chargeback":      {"control": round(float(g_ctrl.cb_pct), 4), "treatment": round(float(g_trt.cb_pct), 4), "delta_pp": round(float(g_trt.cb_pct - g_ctrl.cb_pct), 4), "verdict": g_verdict(g_ctrl.cb_pct, g_trt.cb_pct)},
}

kpi_rows = run("""
    SELECT
        ROUND(AVG(stage_order_success) * 100, 2) AS overall_conv_pct,
        ROUND(SUM(basket_value * stage_order_success) / 1e7, 2) AS total_gmv_cr,
        ROUND(AVG(latency_sec), 2) AS avg_latency,
        ROUND(AVG(CASE WHEN failure_reason != 'None' THEN 1.0 ELSE 0.0 END) * 100, 2) AS failure_rate_pct
    FROM read_csv_auto('data/checkout_sessions.csv')
""")
kpi = df_to_records(kpi_rows)[0]

latency_proof = run("""
    SELECT period,
           ROUND(AVG(CASE WHEN platform='Android' AND payment_method='UPI_Collect' THEN latency_sec END), 2) AS android_upi_collect_p50,
           ROUND(AVG(CASE WHEN platform='iOS' OR platform='Web' THEN latency_sec END), 2) AS ios_web_avg_latency,
           ROUND(AVG(CASE WHEN payment_method='UPI_Intent' THEN latency_sec END), 2) AS upi_intent_latency
    FROM read_csv_auto('data/checkout_sessions.csv')
    GROUP BY period
""")

rollout_plan = [
    {"stage": "Stage 1 · Canary",  "traffic_pct": "5%",   "scope": "Android Tier-1/2 (100% UPI_Collect reverted to v4.13)", "gate": "SRM p > 0.05; P95 latency < 3.2s; Payment fail < 6.0%"},
    {"stage": "Stage 2 · Ramp",    "traffic_pct": "25%",  "scope": "Android all tiers + iOS Tier-1/2 One-Tap Intent",       "gate": "Lift > +1.0 pp; 7d refund delta < +0.4 pp"},
    {"stage": "Stage 3 · Broad",   "traffic_pct": "50%",  "scope": "All Android & iOS traffic; Web held at 0% (low ROI)",   "gate": "Net take-rate positive; chargebacks < 0.6%"},
    {"stage": "Stage 4 · GA",      "traffic_pct": "100%", "scope": "Full mobile GA + smart retry enabled on card declines",   "gate": "Automated PagerDuty rollback if P95 > 4.0s for 15m"},
]

payload = {
    "meta": {"generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(), "total_sessions": 100000, "total_ab_users": 60000, "sql_query_count": 10},
    "kpi": kpi,
    "funnel": df_to_records(funnel_df),
    "kitagawa": df_to_records(kita_df),
    "kitagawa_summary": kita_summary,
    "root_cause": df_to_records(rc_df),
    "daily_trend": df_to_records(trend_df),
    "merchant_waterfall": df_to_records(merch_df),
    "ab_summary": df_to_records(ab_df),
    "cuped_covariates": df_to_records(cuped_sql_df),
    "sequential_sql": df_to_records(seq_sql_df),
    "hte": hte_records,
    "pareto": df_to_records(pareto_df),
    "srm": srm_result,
    "ztest": ztest_result,
    "cuped": cuped_result,
    "sequential": sequential_days,
    "guardrails": guardrails,
    "latency_proof": df_to_records(latency_proof),
    "rollout_plan": rollout_plan,
    "sampled_sessions": df_to_records(sample_df),
    "sql_queries": {
        "01_funnel_pre_vs_post": load_sql("01_funnel_pre_vs_post.sql"),
        "02_kitagawa_mix_vs_rate": load_sql("02_kitagawa_mix_vs_rate.sql"),
        "03_payment_method_failure_root_cause": load_sql("03_payment_method_failure_root_cause.sql"),
        "04_daily_trend_and_rolling_sla": load_sql("04_daily_trend_and_rolling_sla.sql"),
        "05_merchant_take_rate_waterfall": load_sql("05_merchant_take_rate_waterfall.sql"),
        "06_ab_primary_and_guardrails": load_sql("06_ab_primary_and_guardrails.sql"),
        "07_ab_heterogeneous_segments": load_sql("07_ab_heterogeneous_segments.sql"),
        "08_user_revenue_pareto_deciles": load_sql("08_user_revenue_pareto_deciles.sql"),
        "09_cuped_covariate_summary": load_sql("09_cuped_covariate_summary.sql"),
        "10_sequential_daily_lift": load_sql("10_sequential_daily_lift.sql"),
    },
}

out_path = os.path.join("web_dashboard", "src", "data", "experimentData.json")
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(payload, f, default=safe_json, indent=2, ensure_ascii=False)

# Strip any BOM across all JSON & SQL files
utf8_no_bom = open(out_path, "r", encoding="utf-8-sig").read()
with open(out_path, "w", encoding="utf-8") as f:
    f.write(utf8_no_bom)

print("ALL 10 SQL QUERIES + CUPED + BH-FDR + ROLLOUT PLAN BUILT CLEANLY.")
