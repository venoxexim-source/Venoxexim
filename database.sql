-- =============================================================================
-- VENOX EXIM — Relational MySQL Database Schema (Hostinger / phpMyAdmin Ready)
-- Import this file into your existing Hostinger MySQL database via phpMyAdmin.
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Product Categories
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` VARCHAR(400) NOT NULL DEFAULT '',
  `image_path` VARCHAR(255) NOT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_slug` (`slug`),
  KEY `idx_categories_active_order` (`is_active`, `display_order`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Export Products (One-to-Many with categories)
CREATE TABLE IF NOT EXISTS `products` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` INT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `slug` VARCHAR(160) NOT NULL,
  `image_path` VARCHAR(255) NOT NULL,
  `alt_text` VARCHAR(180) NOT NULL DEFAULT '',
  `display_order` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_products_slug` (`slug`),
  KEY `idx_products_cat_active_order` (`category_id`, `is_active`, `display_order`, `id`),
  CONSTRAINT `fk_products_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Buyer & Partnership Inquiries
CREATE TABLE IF NOT EXISTS `inquiries` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_ref` VARCHAR(32) NULL,
  `category_id` INT UNSIGNED NULL,
  `product_id` INT UNSIGNED NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `phone_whatsapp` VARCHAR(40) NOT NULL DEFAULT '',
  `email` VARCHAR(160) NOT NULL,
  `country` VARCHAR(100) NOT NULL,
  `company_name` VARCHAR(160) NOT NULL DEFAULT '',
  `quantity` VARCHAR(120) NOT NULL DEFAULT '',
  `delivery_port` VARCHAR(140) NOT NULL DEFAULT '',
  `message` TEXT NOT NULL,
  `inquiry_type` VARCHAR(60) NOT NULL DEFAULT 'General Inquiry',
  `inquiry_source` VARCHAR(80) NOT NULL DEFAULT 'contact-page',
  `status` ENUM('New', 'Contacted', 'In Discussion', 'Completed', 'Closed', 'Reviewed', 'Quoted') NOT NULL DEFAULT 'New',
  `admin_notes` TEXT NULL,
  `email_sent` TINYINT(1) NOT NULL DEFAULT 0,
  `email_status` ENUM('Pending', 'Sent', 'Failed') NOT NULL DEFAULT 'Pending',
  `email_error` VARCHAR(350) NOT NULL DEFAULT '',
  `email_last_attempt_at` DATETIME NULL,
  `submission_hash` CHAR(64) NULL,
  `ip_hash` CHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_inquiries_ref` (`inquiry_ref`),
  KEY `idx_inquiries_status_created` (`status`, `created_at`),
  KEY `idx_inquiries_email_created` (`email`, `created_at`),
  KEY `idx_inquiries_subhash_created` (`submission_hash`, `created_at`),
  KEY `idx_inquiries_category` (`category_id`),
  KEY `idx_inquiries_product` (`product_id`),
  CONSTRAINT `fk_inquiries_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL,
  CONSTRAINT `fk_inquiries_product`
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Admin Users
CREATE TABLE IF NOT EXISTS `admin_users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` VARCHAR(40) NOT NULL DEFAULT 'superadmin',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Website Settings & SEO Configuration
CREATE TABLE IF NOT EXISTS `site_settings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(64) NOT NULL,
  `config_json` LONGTEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_site_settings_key` (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
