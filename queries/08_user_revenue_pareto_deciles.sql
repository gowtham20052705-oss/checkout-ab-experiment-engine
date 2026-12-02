WITH converted AS (
    SELECT
        user_id,
        order_gmv,
        net_take_rate_inr,
        refunded_7d,
        chargeback_flag,
        NTILE(10) OVER (ORDER BY order_gmv DESC) AS gmv_decile
    FROM read_csv_auto('data/ab_experiment.csv')
    WHERE converted = 1
),
total_gmv AS (
    SELECT SUM(order_gmv) AS grand_gmv, SUM(net_take_rate_inr) AS grand_revenue
    FROM converted
)
SELECT
    gmv_decile,
    COUNT(*)                                                   AS users,
    ROUND(SUM(order_gmv), 2)                                   AS decile_gmv,
    ROUND(SUM(net_take_rate_inr), 2)                           AS decile_net_revenue,
    ROUND(SUM(order_gmv) / t.grand_gmv * 100.0, 2)             AS gmv_share_pct,
    ROUND(SUM(net_take_rate_inr) / t.grand_revenue * 100.0, 2) AS revenue_share_pct,
    ROUND(AVG(refunded_7d) * 100.0, 2)                         AS refund_rate_pct,
    ROUND(AVG(chargeback_flag) * 100.0, 2)                     AS chargeback_rate_pct
FROM converted c
CROSS JOIN total_gmv t
GROUP BY gmv_decile, t.grand_gmv, t.grand_revenue
ORDER BY gmv_decile;
