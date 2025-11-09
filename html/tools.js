// 可用 Tool 的清單 
const toolFunctions = {
  // 測試 Tool 1：獲取天氣資訊 
  get_weather: (args) => {
    const { location, unit = "celsius" } = args;
    logMessage(args.location);
    const weatherData = {
      city: args.location,
      temperature: unit === "celsius" ? "25°C" : "77°F",
      condition: "晴朗",
      humidity: "65%",
      wind: "微風"
    };
    return `${args.location}的天氣：溫度 ${weatherData.temperature}，${weatherData.condition}，濕度 ${weatherData.humidity}，風速 ${weatherData.wind}`;
  },

  // 測試 Tool 2：自定義 API
  call_external_api: async (args) => {
  // TODO: 根據你的需求從 args 中取參數
  // 以本專案測試的自定義 API 為例，該 API 功能為查詢台積電特定日期的股價資訊，需要使用者的 query 提及要查詢的日期作為參數以獲取相關資訊，則：
  // const { query } = args;
  const payload = args;

  // TODO: 將此處更改為自己的 API endpoint
  const API_ENDPOINT = "https://your-api-endpoint.com/your-route";

  try {
    console.log(`向 API 發送請求: ${API_ENDPOINT}`);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 秒超時

    const response = await fetch(API_ENDPOINT, {
      method: "POST", // 若 API 為 GET 請修改
      headers: {
        "Content-Type": "application/json"
      },
      // TODO：依照你的 API 請求格式調整 payload
      // 以本專案測試的自定義 API 為例，該 API 要求使用者傳入 user_query 和 session_id 兩種參數，則：
      // body: JSON.stringify({
      //    user_query: args.query,
      //    session_id: "001"
      //  })
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`API 回應錯誤：${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log("API 回傳資料：", data);

    // TODO：依照模型需求決定回傳格式
    if (typeof data === "object") return JSON.stringify(data);
    return String(data);

  } catch (error) {
    console.error("API 請求失敗:", error);

    if (error.name === "AbortError") {
      return "請求逾時，請稍後再試。";
    } else if (error.message.includes("Failed to fetch")) {
      return "無法連線到服務，請檢查 API URL 或網路連線。";
    }
    return `API 請求失敗：${error.message}`;
  }
  }
};

// 可用 Tool 配置 - 用於 session.update 事件
const toolsConfig = [
  {
    "name": "get_weather",
    "type": "function",
    "description": "查詢天氣",
    "parameters": {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "城市名稱"
        },
      },
      "required": ["location"],
    }
  },
  // TODO: 將此處根據自定義 API 做相對應的調整 
  // 以本專案測試的自定義 API 為例，則：
  // {
  //  "name": "get_stock_qa",
  //  "type": "function",
  //  "description": "查詢台積電指定日期的股價",
  //  "parameters": {
  //    "type": "object",
  //    "properties": {
  //      "query": {
  //        "type": "string",
  //        "description": "和台積電股價相關的問題"
  //      },
  //    },
  //    "required": ["query"],
  // }
  {
    "name": "call_external_api",
    "type": "function",
    "description": "自定義 API 的功能",
    "parameters": {
      "type": "object",
      "properties": {
        "payload": {
          "type": "string",
          "description": "該參數的定義"
        },
      },
      "required": ["payload"],
    }
  }
];