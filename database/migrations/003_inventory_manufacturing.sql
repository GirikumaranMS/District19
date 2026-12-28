-- 003_inventory_manufacturing.sql
-- Blank/Variant Inventory, Raw Materials (inks/packaging/blanks), Finished Goods, and Stock Movements

CREATE TABLE IF NOT EXISTS public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL UNIQUE REFERENCES public.product_variants(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  opening_stock INTEGER NOT NULL DEFAULT 0 CHECK (opening_stock >= 0),
  on_hand INTEGER NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= on_hand),
  damaged INTEGER NOT NULL DEFAULT 0 CHECK (damaged >= 0),
  reorder_level INTEGER NOT NULL DEFAULT 10 CHECK (reorder_level >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_low_stock ON public.inventory(on_hand, reserved, reorder_level);

DROP TRIGGER IF EXISTS trg_inventory_updated_at ON public.inventory;
CREATE TRIGGER trg_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id UUID NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL
    CHECK (movement_type IN ('OPENING', 'PURCHASE', 'ADJUSTMENT', 'RESERVATION', 'RELEASE', 'CONSUMPTION', 'DAMAGED', 'RETURN')),
  quantity_delta INTEGER NOT NULL CHECK (quantity_delta <> 0),
  reference_type TEXT,
  reference_id UUID,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_movements_inv_id ON public.inventory_movements(inventory_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('BLANK_GARMENT', 'PRINT_MATERIAL', 'PACKAGING')),
  unit TEXT NOT NULL DEFAULT 'pcs',
  color_name TEXT,
  size TEXT,
  gsm INTEGER CHECK (gsm IS NULL OR gsm > 0),
  on_hand NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= on_hand),
  reorder_level NUMERIC(12,3) NOT NULL DEFAULT 10 CHECK (reorder_level >= 0),
  unit_cost_inr NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost_inr >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_materials_category ON public.materials(category);

DROP TRIGGER IF EXISTS trg_materials_updated_at ON public.materials;
CREATE TRIGGER trg_materials_updated_at
  BEFORE UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.material_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL
    CHECK (movement_type IN ('OPENING', 'PURCHASE', 'ADJUSTMENT', 'RESERVATION', 'RELEASE', 'CONSUMPTION', 'DAMAGED', 'RETURN')),
  quantity_delta NUMERIC(12,3) NOT NULL CHECK (quantity_delta <> 0),
  reference_type TEXT,
  reference_id UUID,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_material_movements_mat ON public.material_movements(material_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.finished_goods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL UNIQUE REFERENCES public.product_variants(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  quantity_available INTEGER NOT NULL DEFAULT 0 CHECK (quantity_available >= 0),
  quantity_reserved INTEGER NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0 AND quantity_reserved <= quantity_available),
  reorder_level INTEGER NOT NULL DEFAULT 5 CHECK (reorder_level >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_finished_goods_updated_at ON public.finished_goods;
CREATE TRIGGER trg_finished_goods_updated_at
  BEFORE UPDATE ON public.finished_goods
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
