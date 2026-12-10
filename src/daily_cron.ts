// jobs/dailyDigest.js
import cron from 'node-cron';
import prisma from './config/prisma.js';
import { sendTelegramMessage } from './services/telegram.service.js';

// function buildMorningMessage({ name, todayTasks, overdueCount, completedYesterday, totalYesterday }) {
//     const count = todayTasks.length;

//     if (count === 0 && overdueCount === 0) {
//         return {
//             title: `Chào buổi sáng, ${name}!`,
//             body: 'Hôm nay chưa có kế hoạch. Dành 2 phút để lên lịch nhé?',
//             url: '/tasks',
//         };
//     }

//     // Ưu tiên task có deadline sớm nhất
//     const top = [...todayTasks]
//         .filter(t => t.dueAt)
//         .sort((a, b) => a.dueAt - b.dueAt)[0] || todayTasks[0];

//     const parts = [];
//     if (top) parts.push(`Ưu tiên: ${top.title}`);
//     if (count > 1) parts.push(`và ${count - 1} việc khác`);
//     if (overdueCount > 0) parts.push(`${overdueCount} việc quá hạn`);

//     return {
//         title: `Hôm nay bạn có ${count} việc`,
//         body: parts.join(' · '),
//         url: '/tasks?view=today',
//     };
// }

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
                            deadline: { gt: new Date() },
                            status: {
                                notIn: ["completed", "deleted", "timeout"]
                            },
                        },
                        orderBy: {
                            priority: 'desc'
                        }
                    }
                },
            },
        },
        where: {
            status: "active",
            telegram_chat_id: { not: null }
        },

    });

    for (const user of users) {
        const tasks = user.schedules.flatMap((s) => s.tasks);
        if (tasks.length === 0) continue;
        console.log("user: ", user.name)
        console.log("Schedule: ")
        user.schedules.forEach(scheduler => {
            if (scheduler.tasks.length !== 0) {
                console.log("task: ", scheduler.tasks.map(task => task.title))
            }
        })
        const text =
            `Hôm nay bạn có ${tasks.length} việc:\n` +
            tasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n');
        try {
            await sendTelegramMessage(user.telegram_chat_id!, text);
            console.log("đã gửi thành công")
        } catch (err) {
            console.error(`Gửi digest lỗi cho user ${user.id}:`);
        }
    }
}

(() => {
    sendDailyDigest()
})()

// export function startDailyDigest() {
//     cron.schedule('0 6 * * *', sendDailyDigest, {
//         timezone: 'Asia/Ho_Chi_Minh',
//     });
// }
