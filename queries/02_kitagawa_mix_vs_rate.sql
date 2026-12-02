WITH segment_stats AS (
    SELECT
        platform,
        city_tier,
        SUM(CASE WHEN period = 'Pre-Release'  THEN 1 ELSE 0 END) AS n1,
        SUM(CASE WHEN period = 'Post-Release' THEN 1 ELSE 0 END) AS n2,
        ROUND(AVG(CASE WHEN period = 'Pre-Release'  THEN stage_order_success END), 6) AS r1,
        ROUND(AVG(CASE WHEN period = 'Post-Release' THEN stage_order_success END), 6) AS r2
    FROM read_csv_auto('data/checkout_sessions.csv')
    GROUP BY platform, city_tier
),
totals AS (
    SELECT
        SUM(CASE WHEN period = 'Pre-Release'  THEN 1 ELSE 0 END) AS total_pre,
        SUM(CASE WHEN period = 'Post-Release' THEN 1 ELSE 0 END) AS total_post
    FROM read_csv_auto('data/checkout_sessions.csv')
),
decomp AS (
    SELECT
        s.platform,
        s.city_tier,
        s.r1,
        s.r2,
        ROUND(s.n1 * 1.0 / t.total_pre,  6) AS w1,
        ROUND(s.n2 * 1.0 / t.total_post, 6) AS w2,
        ROUND((s.r2 - s.r1) * (s.n1 * 1.0 / t.total_pre + s.n2 * 1.0 / t.total_post) / 2.0, 6) AS rate_effect,
        ROUND((s.n2 * 1.0 / t.total_post - s.n1 * 1.0 / t.total_pre) * (s.r1 + s.r2) / 2.0, 6) AS mix_effect
    FROM segment_stats s
    CROSS JOIN totals t
)
SELECT
    platform,
    city_tier,
    ROUND(r1 * 100, 2)          AS pre_conv_pct,
    ROUND(r2 * 100, 2)          AS post_conv_pct,
    ROUND(w1 * 100, 2)          AS pre_traffic_share_pct,
    ROUND(w2 * 100, 2)          AS post_traffic_share_pct,
    ROUND(rate_effect * 100, 4) AS rate_effect_pp,
    ROUND(mix_effect  * 100, 4) AS mix_effect_pp
FROM decomp
UNION ALL
SELECT
    'TOTAL' AS platform,
    'ALL'   AS city_tier,
    NULL, NULL, NULL, NULL,
    ROUND(SUM(rate_effect) * 100, 4) AS rate_effect_pp,
    ROUND(SUM(mix_effect)  * 100, 4) AS mix_effect_pp
FROM decomp
ORDER BY platform, city_tier;
