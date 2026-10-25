-- AlterTable
ALTER TABLE `tasks` ADD COLUMN `category` ENUM('work', 'study', 'personal', 'relax') NOT NULL DEFAULT 'work',
    ADD COLUMN `priority` ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
    ADD COLUMN `remind_sent` BOOLEAN NOT NULL DEFAULT false;
