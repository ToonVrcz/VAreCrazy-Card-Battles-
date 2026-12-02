UPDATE cards SET shop_price_points = 300
 WHERE card_type IN ('spell','trap') AND support IS NOT NULL AND COALESCE(support->>'link','') = '' AND shop_price_points IN (700, 1000);
