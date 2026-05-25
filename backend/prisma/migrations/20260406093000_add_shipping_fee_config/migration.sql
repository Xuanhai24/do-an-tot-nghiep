CREATE TABLE `shipping_fee_configs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `flat_fee` DECIMAL(12,2) NOT NULL DEFAULT 30000,
  `free_shipping_threshold` DECIMAL(12,2) NULL,
  `cod_extra_fee` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `note` VARCHAR(255) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `shipping_fee_configs` (`flat_fee`, `free_shipping_threshold`, `cod_extra_fee`, `is_active`, `note`, `created_at`, `updated_at`)
VALUES (30000, 500000, 0, true, 'Cau hinh phi van chuyen mac dinh', NOW(3), NOW(3));
