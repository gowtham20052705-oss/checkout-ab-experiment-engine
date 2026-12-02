WITH session_gmv AS (
    SELECT
        s.merchant_id,
        s.stage_order_success,
        s.basket_value,
        m.mdr_rate_pct,
        m.gateway_cost_pct,
        m.monthly_platform_fee,
        m.segment
    FROM read_csv_auto('data/checkout_sessions.csv') s
    JOIN read_csv_auto('data/merchants.csv') m ON s.merchant_id = m.merchant_id
),
agg AS (
    SELECT
        merchant_id,
        segment,
        ANY_VALUE(monthly_platform_fee)                                                  AS platform_fee,
        ROUND(SUM(basket_value * stage_order_success), 2)                                AS gross_gmv,
        ROUND(SUM(basket_value * stage_order_success) * ANY_VALUE(mdr_rate_pct)/100, 2)  AS gross_mdr_revenue,
        ROUND(SUM(basket_value * stage_order_success) * ANY_VALUE(gateway_cost_pct)/100, 2) AS gateway_processing_cost,
        ROUND(SUM(basket_value * stage_order_success) * 0.012, 2)                        AS refund_chargeback_leakage
    FROM session_gmv
    GROUP BY merchant_id, segment
)
SELECT
    merchant_id,
    segment,
    gross_gmv,
    gross_mdr_revenue,
    ROUND(-gateway_processing_cost, 2)   AS minus_gateway_cost,
    ROUND(-refund_chargeback_leakage, 2) AS minus_refund_leakage,
    ROUND(-platform_fee, 2)              AS minus_platform_fee,
    ROUND(gross_mdr_revenue - gateway_processing_cost - refund_chargeback_leakage - platform_fee, 2) AS net_take_rate_profit,
    ROUND((gross_mdr_revenue - gateway_processing_cost - refund_chargeback_leakage - platform_fee) / NULLIF(gross_gmv, 0) * 100, 4) AS net_take_rate_margin_pct
FROM agg
ORDER BY net_take_rate_profit DESC;
