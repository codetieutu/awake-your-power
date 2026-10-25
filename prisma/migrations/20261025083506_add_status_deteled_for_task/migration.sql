-- AlterTable
ALTER TABLE `tasks` ADD COLUMN `category` ENUM('work', 'study', 'personal', 'relax') NOT NULL DEFAULT 'work',
    ADD COLUMN `priority` ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
    ADD COLUMN `remind_sent` BOOLEAN NOT NULL DEFAULT false,
    MODIFY `status` ENUM('pending', 'happening', 'timeout', 'completed', 'deleted') NOT NULL DEFAULT 'pending';

-- AlterTable
ALTER TABLE `users` ADD COLUMN `telegram_chat_id` VARCHAR(191) NULL;
