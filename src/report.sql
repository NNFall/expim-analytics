-- One row per active date, product and marketplace. All amounts are kopecks.
SELECT day, product, platform,
       SUM(qty) AS qty,
       SUM(revenue) AS revenue,
       SUM(cost) AS cost,
       SUM(commission) AS commission,
       SUM(logistics) AS logistics,
       SUM(ads) AS ads,
       SUM(commission + logistics + ads) AS expenses,
       SUM(revenue - cost - commission - logistics - ads) AS profit
FROM sales
WHERE day BETWEEN :start AND :end
  AND (:market = 'all' OR platform = :market)
GROUP BY day, product, platform
ORDER BY day, product, platform;
