-- database/seeds/seed.sql
-- Idempotent seed data for District19 storefront, Custom Studio blanks, and manufacturing inventory

INSERT INTO public.categories (name, slug, description, display_order, is_active)
VALUES
  ('Oversized Tees', 'oversized-tees', 'Boxy drop-shoulder 240+ GSM streetwear silhouettes.', 1, TRUE),
  ('Graphic Drops', 'graphic-drops', 'Original limited-run graphic prints from District19.', 2, TRUE),
  ('Custom Blanks', 'custom-blanks', 'Made-to-order blanks configured for the Fabric.js Design Studio.', 3, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  display_order = EXCLUDED.display_order,
  is_active = EXCLUDED.is_active;

WITH cat AS (
  SELECT id, slug FROM public.categories
)
INSERT INTO public.products (
  category_id, name, slug, sku, description, short_description, product_type,
  material, fit, gsm, base_price_inr, compare_at_price_inr,
  printable_regions, customization_options, collection_slugs, tags,
  is_published, is_featured, is_new, is_best_seller
)
VALUES
  (
    (SELECT id FROM cat WHERE slug = 'custom-blanks'),
    'District19 Boxy Oversized Blank Tee',
    'oversized-tee',
    'D19-BLK-TEE-01',
    '240 GSM combed cotton boxy drop-shoulder tee engineered for DTG and screen printing.',
    '240 GSM boxy oversized blank ready for custom printing.',
    'CUSTOMIZABLE',
    '100% Combed Ring-Spun Cotton',
    'Oversized Boxy Drop-Shoulder',
    240,
    599.00,
    899.00,
    '[{"id":"front","label":"Front Chest","widthCm":28,"heightCm":32,"enabled":true},{"id":"back","label":"Full Back","widthCm":30,"heightCm":40,"enabled":true},{"id":"left_sleeve","label":"Left Sleeve","widthCm":10,"heightCm":10,"enabled":true},{"id":"right_sleeve","label":"Right Sleeve","widthCm":10,"heightCm":10,"enabled":true}]'::jsonb,
    '{"gsmOptions":[180,220,240,280],"colors":[{"name":"Obsidian Black","hex":"#111111"},{"name":"Vintage White","hex":"#FAF8F4"},{"name":"Sage Olive","hex":"#4A5340"}]}'::jsonb,
    ARRAY['custom-studio', 'the-essentials'],
    ARRAY['oversized', 'customizable', 'tee'],
    TRUE, TRUE, TRUE, TRUE
  ),
  (
    (SELECT id FROM cat WHERE slug = 'graphic-drops'),
    'District19 Street Code Graphic Tee',
    'district19-street-code-tee',
    'D19-RM-STC-01',
    'Heavyweight ready-made streetwear tee featuring rear brutalist coordinates print.',
    '240 GSM ready-made oversized graphic tee.',
    'READY_MADE',
    '100% Combed Cotton',
    'Oversized Boxy Drop-Shoulder',
    240,
    1299.00,
    1699.00,
    '[]'::jsonb,
    '{}'::jsonb,
    ARRAY['the-essentials', 'graphic-drops'],
    ARRAY['ready-made', 'graphic', 'streetwear'],
    TRUE, TRUE, TRUE, TRUE
  )
ON CONFLICT (slug) DO UPDATE SET
  base_price_inr = EXCLUDED.base_price_inr,
  is_published = EXCLUDED.is_published,
  printable_regions = EXCLUDED.printable_regions,
  customization_options = EXCLUDED.customization_options;

-- Seed variants for both products across core sizes
INSERT INTO public.product_variants (product_id, sku, color_name, color_hex, size, gsm, is_active)
SELECT
  p.id,
  p.sku || '-' || c.code || '-' || s.size,
  c.name,
  c.hex,
  s.size,
  240,
  TRUE
FROM public.products p
CROSS JOIN (VALUES ('BLK', 'Obsidian Black', '#111111'), ('WHT', 'Vintage White', '#FAF8F4')) AS c(code, name, hex)
CROSS JOIN (VALUES ('S'), ('M'), ('L'), ('XL'), ('XXL')) AS s(size)
WHERE p.slug IN ('oversized-tee', 'district19-street-code-tee')
ON CONFLICT (sku) DO NOTHING;

-- Seed primary product images using local approved assets
INSERT INTO public.product_images (product_id, url, alt_text, view_type, is_primary, sort_order)
SELECT p.id, '/assets/garments/tee-black.png', p.name, 'front', TRUE, 0
FROM public.products p
WHERE p.slug IN ('oversized-tee', 'district19-street-code-tee')
  AND NOT EXISTS (SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id AND pi.is_primary = TRUE);

-- Seed opening inventory rows for variants
INSERT INTO public.inventory (variant_id, sku, opening_stock, on_hand, reserved, reorder_level)
SELECT pv.id, pv.sku, 50, 50, 0, 10
FROM public.product_variants pv
ON CONFLICT (variant_id) DO NOTHING;

-- Seed manufacturing materials (printing consumables & packaging)
INSERT INTO public.materials (sku, name, category, unit, on_hand, reserved, reorder_level, unit_cost_inr)
VALUES
  ('MAT-INK-CMYK-1L', 'DTG Pigment Ink Set (CMYK+W)', 'PRINT_MATERIAL', 'liters', 24.000, 0.000, 5.000, 4200.00),
  ('MAT-PKG-MAILER-L', 'District19 Matte Black Bio-Mailer', 'PACKAGING', 'pcs', 500.000, 0.000, 100.000, 18.50),
  ('MAT-TAG-NECK-WVN', 'District19 Woven Neck Label', 'PACKAGING', 'pcs', 1200.000, 0.000, 200.000, 6.25)
ON CONFLICT (sku) DO NOTHING;

-- Seed sample coupon
INSERT INTO public.coupons (code, discount_type, discount_value, min_order_inr, max_discount_inr, max_uses, is_active)
VALUES ('DISTRICT10', 'PERCENTAGE', 10.00, 999.00, 400.00, 500, TRUE)
ON CONFLICT (code) DO NOTHING;
