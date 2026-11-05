/*
  Warnings:

  - You are about to drop the column `remind_sent` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `remind_time` on the `tasks` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `tasks` DROP COLUMN `remind_sent`,
    DROP COLUMN `remind_time`,
    ADD COLUMN `remind_offsets` VARCHAR(191) NULL,
    ADD COLUMN `repeat_days` VARCHAR(191) NULL,
    ADD COLUMN `repeat_rule` VARCHAR(191) NULL,
    ADD COLUMN `repeat_until` DATETIME(3) NULL,
    MODIFY `category` ENUM('work', 'study', 'personal', 'relax', 'sleep', 'wake_up') NOT NULL DEFAULT 'work';

-- CreateTable
CREATE TABLE `reminders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `task_id` INTEGER NOT NULL,
    `remind_at` DATETIME(3) NOT NULL,
    `status` ENUM('pending', 'processing', 'sent', 'failed', 'cancelled', 'deleted') NOT NULL DEFAULT 'pending',
    `content` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `reminders_status_remind_at_idx`(`status`, `remind_at`),
    INDEX `reminders_task_id_idx`(`task_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `reminders` ADD CONSTRAINT `reminders_task_id_fkey` FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
