WITH base AS (
    SELECT
        period,
        ROUND(AVG(stage_cart)          * 100.0, 2) AS pct_cart,
        ROUND(AVG(stage_payment_page)  * 100.0, 2) AS pct_payment_page,
        ROUND(AVG(stage_auth_otp)      * 100.0, 2) AS pct_auth_otp,
        ROUND(AVG(stage_order_success) * 100.0, 2) AS pct_order_success
    FROM read_csv_auto('data/checkout_sessions.csv')
    GROUP BY period
),
pivoted AS (
    SELECT
        ord,
        stage,
        MAX(CASE WHEN period = 'Pre-Release'  THEN pct_val END) AS pre_release_pct,
        MAX(CASE WHEN period = 'Post-Release' THEN pct_val END) AS post_release_pct
    FROM (
        SELECT period, 1 AS ord, 'Cart'          AS stage, pct_cart          AS pct_val FROM base
        UNION ALL
        SELECT period, 2 AS ord, 'Payment Page'  AS stage, pct_payment_page  AS pct_val FROM base
        UNION ALL
        SELECT period, 3 AS ord, 'Auth / OTP'    AS stage, pct_auth_otp      AS pct_val FROM base
        UNION ALL
        SELECT period, 4 AS ord, 'Order Success' AS stage, pct_order_success AS pct_val FROM base
    ) u
    GROUP BY ord, stage
)
SELECT
    stage,
    pre_release_pct,
    post_release_pct,
    ROUND(post_release_pct - pre_release_pct, 2) AS delta_pp
FROM pivoted
ORDER BY ord;
