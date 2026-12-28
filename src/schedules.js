const cron = require("node-cron");
const { isVercel, saveForecast } = require("./forecast");

const scheduleTask = () => {
    if (isVercel) return;

    // 서버가 꺼져 있던 동안의 예보를 갱신하기 위해 시작할 때 한 번 실행
    saveForecast();

    // 3시간 간격 각 11분마다 실행 (API 제공시간이 3시간 간격 각 10분마다 제공됨)
    cron.schedule("11 2,5,8,11,14,17,20,23 * * *", saveForecast, { timezone: "Asia/Seoul" });
};

module.exports = scheduleTask;
