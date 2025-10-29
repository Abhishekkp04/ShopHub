-- Add parent_category_id column to categories table for subcategory support
ALTER TABLE categories ADD COLUMN IF NOT EXISTS parent_category_id uuid REFERENCES categories(id) ON DELETE CASCADE;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS categories_parent_category_id_idx ON categories(parent_category_id);

-- Add check constraint to prevent a category from being its own parent
ALTER TABLE categories ADD CONSTRAINT categories_not_self_parent CHECK (id != parent_category_id);
