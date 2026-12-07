/*
  Warnings:

  - You are about to drop the column `current_value` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `target_value` on the `tasks` table. All the data in the column will be lost.
  - You are about to drop the column `unit` on the `tasks` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `tasks` DROP COLUMN `current_value`,
    DROP COLUMN `target_value`,
    DROP COLUMN `unit`;
