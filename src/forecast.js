const path = require("path");
const axios = require("axios");
const fs = require("fs");

const filePath = path.join(__dirname, "..", "json", "3daysWeatherData.json");

// Vercel은 파일 저장과 상시 실행이 불가능해 요청 시점에 수집하고 메모리에 보관함
const isVercel = Boolean(process.env.VERCEL);

// 가장 최근 발표 시각을 계산함 (2,5,8,11,14,17,20,23시에 발표되고 10분 뒤부터 제공됨)
function getBaseTime(now = new Date()) {
    const time = new Date(now);
    time.setMinutes(time.getMinutes() - 11);
    // 2시 발표분이 제공되기 전에는 전날 23시 발표분을 사용
    time.setHours(time.getHours() - ((time.getHours() + 1) % 3));

    const year = time.getFullYear().toString();
    const month = (time.getMonth() + 1).toString().padStart(2, "0");
    const day = time.getDate().toString().padStart(2, "0");
    const hour = time.getHours().toString().padStart(2, "0");
    return { date: year + month + day, time: `${hour}00` };
}

async function fetchForecast({ date, time }) {
    const response = await axios.get(
        `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst?serviceKey=${process.env.OPEN_DATA_API_KEY}&numOfRows=1000&pageNo=1&base_date=${date}&base_time=${time}&nx=102&ny=86&dataType=JSON`
    );
    const items = response.data.response.body.items;
    items.item = items.item.filter((i) => i.category === "TMP" || i.category === "PTY" || i.category === "POP");
    return response.data;
}

// 예보를 수집해 json 파일로 저장 (상시 실행 서버용)
async function saveForecast() {
    try {
        const base = getBaseTime();
        const data = await fetchForecast(base);
        await fs.promises.writeFile(filePath, JSON.stringify(data, null, 2));
        console.log(`Success to save weather data : ${base.date} ${base.time}`);
    } catch (error) {
        // 요청 주소에 API 키가 있으므로 error 객체 전체를 기록하지 않음
        console.error("Failed to fetch weather data", error.code || error.name);
    }
}

let cache = null;
let pending = null;

// 새 발표 시각이 되었을 때만 다시 수집 (Vercel용)
async function getCachedForecast() {
    const base = getBaseTime();
    const key = base.date + base.time;
    if (cache && cache.key === key) return cache.data;

    // 동시에 들어온 요청은 하나의 수집 결과를 함께 사용
    if (!pending) {
        pending = fetchForecast(base)
            .then((data) => {
                cache = { key, data };
                return data;
            })
            .finally(() => {
                pending = null;
            });
    }

    try {
        return await pending;
    } catch (error) {
        console.error("Failed to fetch weather data", error.code || error.name);
        // 수집에 실패하면 이전 예보를 전달
        if (cache) return cache.data;
        throw error;
    }
}

async function getForecast() {
    if (isVercel) return getCachedForecast();
    return JSON.parse(await fs.promises.readFile(filePath, "utf-8"));
}

module.exports = { isVercel, getBaseTime, saveForecast, getForecast };
