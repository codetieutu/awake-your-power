-- CreateTable
CREATE TABLE `chats` (
    `id` INT NOT NULL AUTO_INCREMENT,
    `chat_id` VARCHAR(191) NOT NULL,
    `message_id` VARCHAR(191) NOT NULL,
    `user_id` INT NULL,
    `type` ENUM('task', 'startDay','endDay') NOT NULL DEFAULT 'task',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;