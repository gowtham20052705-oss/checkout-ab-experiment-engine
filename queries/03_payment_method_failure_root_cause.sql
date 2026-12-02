SELECT
    period,
    platform,
    payment_method,
    COUNT(*)                                                              AS sessions,
    ROUND(AVG(stage_order_success) * 100.0, 2)                            AS conv_pct,
    ROUND(PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY latency_sec), 2)   AS p50_latency_sec,
    ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY latency_sec), 2)   AS p95_latency_sec,
    ROUND(AVG(CASE WHEN failure_reason = 'UPI_Collect_Timeout' THEN 1.0 ELSE 0.0 END) * 100, 2) AS upi_timeout_pct,
    ROUND(AVG(CASE WHEN failure_reason = 'Bank_Decline'        THEN 1.0 ELSE 0.0 END) * 100, 2) AS bank_decline_pct,
    ROUND(AVG(CASE WHEN failure_reason = 'OTP_Drop'            THEN 1.0 ELSE 0.0 END) * 100, 2) AS otp_drop_pct,
    ROUND(AVG(CASE WHEN failure_reason != 'None'               THEN 1.0 ELSE 0.0 END) * 100, 2) AS total_failure_pct
FROM read_csv_auto('data/checkout_sessions.csv')
GROUP BY period, platform, payment_method
ORDER BY period DESC, total_failure_pct DESC;
