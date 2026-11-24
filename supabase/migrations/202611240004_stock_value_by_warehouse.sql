-- Preserve warehouse-specific FIFO valuation in the stock_on_hand view.
-- Layers with a warehouse_id belong to that warehouse. Legacy/unassigned layers
-- remain supported and are apportioned by each warehouse's share of quantity.
CREATE OR REPLACE VIEW public.stock_on_hand WITH (security_invoker = true) AS
WITH qty_by_warehouse AS (
  SELECT company_id, item_id, variant_id, warehouse_id,
    SUM(quantity)::numeric(18,4) AS quantity
  FROM public.stock_movements
  GROUP BY company_id, item_id, variant_id, warehouse_id
  HAVING SUM(quantity) <> 0
),
qty_by_item AS (
  SELECT company_id, item_id, variant_id,
    SUM(quantity)::numeric(18,4) AS total_quantity
  FROM qty_by_warehouse
  GROUP BY company_id, item_id, variant_id
),
value_by_warehouse AS (
  SELECT company_id, item_id, variant_id, warehouse_id,
    SUM(quantity_remaining * unit_cost)::numeric(18,4) AS assigned_value
  FROM public.stock_layers
  WHERE warehouse_id IS NOT NULL
  GROUP BY company_id, item_id, variant_id, warehouse_id
),
unassigned_value_by_item AS (
  SELECT company_id, item_id, variant_id,
    SUM(quantity_remaining * unit_cost)::numeric(18,4) AS unassigned_value
  FROM public.stock_layers
  WHERE warehouse_id IS NULL
  GROUP BY company_id, item_id, variant_id
)
SELECT
  q.company_id,
  q.item_id,
  i.code AS item_code,
  i.name AS item_name,
  i.name_ar AS item_name_ar,
  q.variant_id,
  v.code AS variant_code,
  COALESCE(v.colour, '') AS colour,
  COALESCE(v.size, '') AS size,
  COALESCE(u.name_ar, u.name, '') AS unit,
  q.warehouse_id,
  w.name AS warehouse_name,
  q.quantity,
  CASE
    WHEN t.total_quantity = 0 THEN 0
    ELSE (
      COALESCE(vw.assigned_value, 0) +
      COALESCE(uv.unassigned_value, 0) * q.quantity / t.total_quantity
    )
  END::numeric(18,4) AS value,
  CASE
    WHEN t.total_quantity = 0 OR q.quantity = 0 THEN 0
    ELSE (
      COALESCE(vw.assigned_value, 0) +
      COALESCE(uv.unassigned_value, 0) * q.quantity / t.total_quantity
    ) / q.quantity
  END::numeric(18,6) AS unit_cost,
  i.reorder_level
FROM qty_by_warehouse q
JOIN qty_by_item t
  ON t.company_id = q.company_id
  AND t.item_id = q.item_id
  AND t.variant_id IS NOT DISTINCT FROM q.variant_id
LEFT JOIN value_by_warehouse vw
  ON vw.company_id = q.company_id
  AND vw.item_id = q.item_id
  AND vw.variant_id IS NOT DISTINCT FROM q.variant_id
  AND vw.warehouse_id = q.warehouse_id
LEFT JOIN unassigned_value_by_item uv
  ON uv.company_id = q.company_id
  AND uv.item_id = q.item_id
  AND uv.variant_id IS NOT DISTINCT FROM q.variant_id
JOIN public.items i
  ON i.id = q.item_id AND i.company_id = q.company_id
JOIN public.warehouses w
  ON w.id = q.warehouse_id AND w.company_id = q.company_id
LEFT JOIN public.item_variants v
  ON v.id = q.variant_id AND v.company_id = q.company_id
LEFT JOIN public.units_of_measure u
  ON u.id = i.base_unit_id AND u.company_id = q.company_id
WHERE q.quantity <> 0;

GRANT SELECT ON public.stock_on_hand TO authenticated;
