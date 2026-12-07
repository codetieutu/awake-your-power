/*
  Warnings:

  - You are about to drop the column `is_completed` on the `subtasks` table. All the data in the column will be lost.
  - You are about to drop the column `order` on the `subtasks` table. All the data in the column will be lost.
  - Added the required column `status` to the `subtasks` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `subtasks` DROP COLUMN `is_completed`,
    DROP COLUMN `order`,
    ADD COLUMN `completed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `status` ENUM('todo', 'next', 'done', 'doing') NOT NULL;
