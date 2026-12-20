-- =============================================================================
-- VENOX EXIM — Initial 16 Product Categories Seed (Hostinger / phpMyAdmin Ready)
-- Import AFTER database.sql into your Hostinger MySQL database.
-- Note: Individual product rows are intentionally omitted and will be added
--       separately via Admin Panel, Admin API, or direct SQL import.
-- =============================================================================

SET NAMES utf8mb4;

INSERT INTO `categories` (`name`, `slug`, `description`, `image_path`, `display_order`, `is_active`) VALUES
  ('Spices', 'spices', 'Whole and ground Indian spices sourced directly from primary spice belts.', '/images/categories/spices.webp', 1, 1),
  ('Fruits', 'fruits', 'Seasonal Indian tropical and orchard fruits packed for international transit.', '/images/categories/fruits.webp', 2, 1),
  ('Vegetables', 'vegetables', 'Export-grade fresh Indian vegetables selected directly from farm belts.', '/images/categories/vegetables.webp', 3, 1),
  ('Pulses', 'pulses', 'Cleaned and graded Indian pulses and lentils for wholesale buyers.', '/images/categories/pulses.webp', 4, 1),
  ('Seeds & Oilseeds', 'seeds-and-oilseeds', 'Machine-cleaned oilseeds, groundnut kernels, and culinary seeds from Gujarat and Rajasthan.', '/images/categories/seeds-and-oilseeds.webp', 5, 1),
  ('Organic Fertilizers', 'organic-fertilizers', 'Natural organic soil nutrients, vermicompost, neem cake, and agricultural manures.', '/images/categories/organic-fertilizers.webp', 6, 1),
  ('Grains & Cereals', 'grains-and-cereals', 'Export-quality Basmati rice, non-Basmati rice, wheat, maize, and Indian millets.', '/images/categories/grains-and-cereals.webp', 7, 1),
  ('Dehydrated Products', 'dehydrated-products', 'Dehydrated onion, garlic, tomato, and ginger flakes and powders for industrial buyers.', '/images/categories/dehydrated-products.webp', 8, 1),
  ('Herbs & Medicinal Plants', 'herbs-and-medicinal-plants', 'Indian botanicals, psyllium husk (Isabgol), ashwagandha roots, and dried leaves.', '/images/categories/herbs-and-medicinal-plants.webp', 9, 1),
  ('Edible Oils', 'edible-oils', 'Refined and cold-pressed agricultural edible oils in bulk and export packaging.', '/images/categories/edible-oils.webp', 10, 1),
  ('Dry Fruits & Nuts', 'dry-fruits-and-nuts', 'Graded Indian cashew nuts, raisins, walnuts, makhana, and desiccated coconut.', '/images/categories/dry-fruits-and-nuts.webp', 11, 1),
  ('Tea & Coffee', 'tea-and-coffee', 'Single-origin Indian tea leaves and aromatic Arabica and Robusta coffee beans.', '/images/categories/tea-and-coffee.webp', 12, 1),
  ('Sugar, Jaggery & Honey', 'sugar-jaggery-and-honey', 'Natural cane jaggery blocks, jaggery powder, crystal sugar, and Indian honey.', '/images/categories/sugar-jaggery-and-honey.webp', 13, 1),
  ('Animal Feed', 'animal-feed', 'High-protein oilseed meals, de-oiled cakes, and agricultural livestock feed.', '/images/categories/animal-feed.webp', 14, 1),
  ('Natural Fibres', 'natural-fibres', 'Raw Indian cotton, golden jute fibres and twine, coconut coir, and coco peat.', '/images/categories/natural-fibres.webp', 15, 1),
  ('Processed Agricultural Products', 'processed-agricultural-products', 'Aseptic fruit pulps, pickled gherkins, milled flours, and value-added food ingredients.', '/images/categories/processed-agricultural-products.webp', 16, 1)
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `description` = VALUES(`description`),
  `image_path` = VALUES(`image_path`),
  `display_order` = VALUES(`display_order`);
