// jobs/dailyDigest.js
import cron from 'node-cron';
import prisma from './config/prisma.js';
import { sendTelegramMessage } from './services/telegram.service.js';

async function sendDailyDigest() {
    const users = await prisma.user.findMany({
        select: {
            id: true,
            name: true,
            telegram_chat_id: true,
            schedules: {
                select: {
                    tasks: {
                        where: {
                            deadline: { gt: new Date() }
                        }
                    }
                },
            },
        },
        where: { status: 'active', telegram_chat_id: { not: null } },

    });

    for (const user of users) {
        const tasks = user.schedules.flatMap((s) => s.tasks);
        if (tasks.length === 0) continue;

        const text =
            `Hôm nay bạn có ${tasks.length} việc:\n` +
            tasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n');
        try {
            await sendTelegramMessage(user.telegram_chat_id!, text);
            console.log("đã gửi thành coogn ")
        } catch (err) {
            console.error(`Gửi digest lỗi cho user ${user.id}:`);
        }
    }
}


export function startDailyDigest() {
    cron.schedule('0 6 * * *', sendDailyDigest, {
        timezone: 'Asia/Ho_Chi_Minh',
    });
}
