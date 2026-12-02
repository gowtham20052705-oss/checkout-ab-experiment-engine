SELECT
    variant,
    COUNT(*)                                                                     AS users,
    ROUND(AVG(converted)              * 100.0, 4)                                AS conv_pct,
    ROUND(AVG(order_gmv),             2)                                         AS avg_gmv_per_user,
    ROUND(SUM(net_take_rate_inr) / COUNT(*), 4)                                  AS arpu_net_take_rate_inr,
    ROUND(AVG(payment_failed)         * 100.0, 4)                                AS payment_failure_pct,
    ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY checkout_latency_sec), 3) AS p95_latency_sec,
    ROUND(AVG(refunded_7d)            * 100.0, 4)                                AS refund_7d_pct,
    ROUND(AVG(chargeback_flag)        * 100.0, 4)                                AS chargeback_pct,
    ROUND(SUM(order_gmv),             2)                                         AS total_gmv,
    ROUND(SUM(net_take_rate_inr),     2)                                         AS total_net_revenue
FROM read_csv_auto('data/ab_experiment.csv')
GROUP BY variant
ORDER BY variant;
