import cron from "node-cron";

// export function startDailyJob() {
//     cron.schedule(
//         "30 21 * * *",
//         async () => {
//             try {
//                 // Công việc bạn muốn thực hiện
//                 await doSomething();

//             } catch (error) {
//                 console.error("Daily job failed:", error);
//             }
//         },
//         {
//             timezone: "Asia/Ho_Chi_Minh"
//         }
//     );
// }

async function doSomething() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

}
doSomething()