SELECT
    variant,
    COUNT(*)                                                AS users,
    ROUND(AVG(pre_exp_conv_rate) * 100.0, 4)                AS avg_pre_conv_pct,
    ROUND(AVG(converted) * 100.0, 4)                        AS avg_post_conv_pct,
    ROUND(AVG(pre_exp_gmv), 2)                              AS avg_pre_gmv_inr,
    ROUND(AVG(order_gmv), 2)                                AS avg_post_gmv_inr
FROM read_csv_auto('data/ab_experiment.csv')
GROUP BY variant
ORDER BY variant;
