/*
  Warnings:

  - You are about to drop the column `user_id` on the `chats` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `chats` DROP COLUMN `user_id`,
    MODIFY `type` ENUM('startDay', 'endDay', 'task') NOT NULL DEFAULT 'task',
    ALTER COLUMN `updated_at` DROP DEFAULT;
