SELECT
    experiment_day,
    COUNT(*)                                                                AS day_users,
    SUM(COUNT(*)) OVER (ORDER BY experiment_day)                            AS cum_users,
    ROUND(AVG(CASE WHEN variant = 'Control'   THEN converted END) * 100.0, 4) AS day_ctrl_conv_pct,
    ROUND(AVG(CASE WHEN variant = 'Treatment' THEN converted END) * 100.0, 4) AS day_trt_conv_pct,
    ROUND((AVG(CASE WHEN variant = 'Treatment' THEN converted END)
         - AVG(CASE WHEN variant = 'Control'   THEN converted END)) * 100.0, 4) AS day_lift_pp
FROM read_csv_auto('data/ab_experiment.csv')
GROUP BY experiment_day
ORDER BY experiment_day;
