WITH daily AS (
    SELECT
        CAST(session_date AS DATE)                                          AS day,
        COUNT(*)                                                            AS sessions,
        ROUND(AVG(stage_order_success) * 100.0, 3)                          AS conv_pct,
        ROUND(AVG(latency_sec), 3)                                          AS avg_latency,
        ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency_sec), 3) AS p95_latency
    FROM read_csv_auto('data/checkout_sessions.csv')
    GROUP BY CAST(session_date AS DATE)
),
windowed AS (
    SELECT
        day,
        sessions,
        conv_pct,
        avg_latency,
        p95_latency,
        ROUND(conv_pct - LAG(conv_pct, 1) OVER (ORDER BY day), 3) AS day_over_day_delta,
        ROUND(AVG(conv_pct) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 3) AS rolling_7d_conv,
        ROUND(AVG(avg_latency) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 3) AS rolling_7d_latency
    FROM daily
)
SELECT
    day,
    sessions,
    conv_pct,
    day_over_day_delta,
    rolling_7d_conv,
    avg_latency,
    p95_latency,
    rolling_7d_latency,
    CASE WHEN day = DATE '2024-03-31' THEN 'v4.14 Release' ELSE NULL END AS annotation
FROM windowed
ORDER BY day;
