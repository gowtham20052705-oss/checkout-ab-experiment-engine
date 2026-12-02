WITH subgroup AS (
    SELECT
        platform,
        city_tier,
        ROUND(AVG(CASE WHEN variant = 'Control'   THEN converted END) * 100.0, 4) AS ctrl_conv_pct,
        ROUND(AVG(CASE WHEN variant = 'Treatment' THEN converted END) * 100.0, 4) AS trt_conv_pct,
        COUNT(CASE WHEN variant = 'Control'   THEN 1 END)                         AS ctrl_n,
        COUNT(CASE WHEN variant = 'Treatment' THEN 1 END)                         AS trt_n,
        ROUND(AVG(CASE WHEN variant = 'Treatment' THEN net_take_rate_inr END)
            - AVG(CASE WHEN variant = 'Control'   THEN net_take_rate_inr END), 4) AS arpu_lift_inr
    FROM read_csv_auto('data/ab_experiment.csv')
    GROUP BY platform, city_tier
)
SELECT
    platform,
    city_tier,
    ctrl_conv_pct,
    trt_conv_pct,
    ROUND(trt_conv_pct - ctrl_conv_pct, 4) AS lift_pp,
    ctrl_n,
    trt_n,
    arpu_lift_inr,
    DENSE_RANK() OVER (ORDER BY (trt_conv_pct - ctrl_conv_pct) DESC) AS roi_rank
FROM subgroup
ORDER BY roi_rank;
