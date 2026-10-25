-- AlterTable
ALTER TABLE `tasks` MODIFY `status` ENUM('pending', 'happening', 'timeout', 'completed', 'deleted') NOT NULL DEFAULT 'pending';
