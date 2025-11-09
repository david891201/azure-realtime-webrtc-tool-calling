// 變數
let peerConnection = null;
let dataChannel = null;
let audioTrack = null;

// 在日誌區域顯示訊息
function logMessage(message) {
  const logContainer = document.getElementById("logContainer");
  const p = document.createElement("p");
  p.textContent = message;
  logContainer.appendChild(p);
  // 自動滾動到底部
  logContainer.scrollTop = logContainer.scrollHeight;
}

// 設定音訊輸出（播放模型語音）
function setupAudioOutput() {
  const audioElement = document.createElement("audio");
  audioElement.autoplay = true;
  document.body.appendChild(audioElement);

  peerConnection.ontrack = (event) => {
    audioElement.srcObject = event.streams[0];
  };
}

// 設定音訊輸入（使用者麥克風）
async function setupAudioInput() {
  const clientMedia = await navigator.mediaDevices.getUserMedia({ audio: true });
  audioTrack = clientMedia.getAudioTracks()[0];
  peerConnection.addTrack(audioTrack);
}

// 更新 session 設定
function updateSession(dataChannel) {
  const event = {
    type: "session.update",
    session: {
      instructions: "請全程使用繁體中文回答",
      turn_detection: {
        "type": "server_vad",
        "threshold": 0.5,           // 控制 VAD 對語音信號的敏感度
        "prefix_padding_ms": 500,   // 語音開始時向前回溯的毫秒數
        "silence_duration_ms": 1000  // 多長的靜默視為說話結束
      },
      tool_choice: "auto", 
      tools: toolsConfig  // 使用從 tools.js 導入的配置
    }
  };
  dataChannel.send(JSON.stringify(event));
}

// 處理從 DataChannel 接收到的訊息
async function handleDataChannelMessage(event) {
  try {
    const realtimeEvent = JSON.parse(event.data);
    
    // 根據 event 類型分別處理
    switch (realtimeEvent.type) {
      case "response.function_call_arguments.done":
        await handleToolCall(realtimeEvent);
        break;
      case "response.done":
        handleResponseDone(realtimeEvent);
        break;
      case "session.error":
        logMessage("Session Error: " + realtimeEvent.error.message);
        break;
    }
  } catch (parseError) {
    console.error("解析事件錯誤:", parseError);
    logMessage("解析事件錯誤: " + parseError.message);
  }
}

// 處理調用 tool function 的 event
async function handleToolCall(realtimeEvent) {
  logMessage(`工具調用: ${realtimeEvent.name}`);
  logMessage(`參數: ${realtimeEvent.arguments}`);
  
  if (!toolFunctions[realtimeEvent.name]) { 
    logMessage(`未找到工具函數: ${realtimeEvent.name}`);
    return;
  }

  const args = JSON.parse(realtimeEvent.arguments);
  
  try {
    // 執行 tool function
    const result = await toolFunctions[realtimeEvent.name](args); // 使用 tools.js 裡面的可用 tool 清單裡面的 tool function
    logMessage(`工具執行結果: ${result}`);
    
    // 如果 tool function 執行成功並得到結果，則發送 tool function 執行結果給模型
    sendToolResponse(realtimeEvent.call_id, String(result));
    
  } catch (toolError) {
    console.error("工具執行錯誤:", toolError);
    logMessage(`工具執行錯誤: ${toolError.message}`);
    
    // 如果 tool function 執行過程發生錯誤，發送執行失敗的訊息給模型
    sendToolResponse(realtimeEvent.call_id, `執行失敗: ${toolError.message}`);
  }
}

// 發送 tool function 執行結果給模型
function sendToolResponse(callId, output) {
  const toolResponse = {
    type: "conversation.item.create",
    item: {
      type: "function_call_output",
      call_id: callId,
      output: output
    }
  };
  
  if (dataChannel.readyState === 'open') {
    dataChannel.send(JSON.stringify(toolResponse));
    
    // 請求模型根據 tool function 的執行結果，生成最終的 response
    const responseRequest = { type: "response.create" };
    dataChannel.send(JSON.stringify(responseRequest));
  } else {
    logMessage("Data channel 已關閉，無法送出回應");
  }
}

// 處理類型為 response.done 的 event
function handleResponseDone(realtimeEvent) {
  console.log("Received server event: " + JSON.stringify(realtimeEvent, null, 2));
  
  if (realtimeEvent.response.output && realtimeEvent.response.output.length > 0) {
    const output = realtimeEvent.response.output[0];
    if (output.content && output.content.length > 0) {
      const response = output.content[0].transcript;
      if (response) {
        displayModelResponse(response);
      }
    }
  }
}

// 建立並設定 DataChannel 及 addEventListener
function setupDataChannel() {
  dataChannel = peerConnection.createDataChannel("realtime-channel");

  dataChannel.addEventListener("open", () => {
    logMessage("Data channel is open");
    updateSession(dataChannel);
  });

  dataChannel.addEventListener("message", handleDataChannelMessage);

  dataChannel.addEventListener("close", () => {
    logMessage("Data channel is closed");
  });

  dataChannel.addEventListener("error", (error) => {
    console.error("Data channel error:", error);
    logMessage("Data channel error: " + error.message);
  });
}

// 進行 SDPNegotiation，並建立 WebRTC 連線
async function performSDPNegotiation(ephemeralKey) {
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);

  const sdpResponse = await fetch(`${CONFIG.WEBRTC_URL}?model=${CONFIG.DEPLOYMENT}`, {
    method: "POST",
    body: offer.sdp,
    headers: {
      Authorization: `Bearer ${ephemeralKey}`,
      "Content-Type": "application/sdp"
    }
  });

  const answer = { type: "answer", sdp: await sdpResponse.text() };
  await peerConnection.setRemoteDescription(answer);
}

// 初始化 WebRTC 連線
async function initWebRTCConnection(ephemeralKey) {
  peerConnection = new RTCPeerConnection();

  // 設定音訊輸出（播放模型語音）
  setupAudioOutput();

  // 設定音訊輸入（使用者麥克風）
  await setupAudioInput();

  // 建立並設定 DataChannel
  setupDataChannel();

  await performSDPNegotiation(ephemeralKey);

  // 顯示麥克風控制按鈕
  document.getElementById("muteBtn").style.display = "inline-block";
}

// 開始一個新的 WebRTC Session
async function StartSession() {
  try {
    // 請求臨時金鑰
    const response = await fetch(CONFIG.SESSIONS_URL, {
      method: "POST",
      headers: {
        "api-key": CONFIG.API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: CONFIG.DEPLOYMENT,
        voice: CONFIG.VOICE
      })
    });

    if (!response.ok) throw new Error("API request failed");

    const data = await response.json();
    const sessionId = data.id;
    const ephemeralKey = data.client_secret?.value;

    logMessage("Ephemeral Key Received: ***");
    logMessage("WebRTC Session Id = " + sessionId);

    // 當使用者按下 Start Session按鈕後，才會顯示 Close Session 按鈕
    document.getElementById("closeBtn").style.display = "inline-block";

    // 初始化 WebRTC 連線
    await initWebRTCConnection(ephemeralKey);
  } catch (error) {
    console.error("Error fetching ephemeral key:", error);
    logMessage("Error: " + error.message);
  }
}

// 停止 session 並清理資源
function stopSession() {
  if (dataChannel) dataChannel.close();
  if (peerConnection) peerConnection.close();
  peerConnection = null;
  logMessage("Session closed.");
  
  // 隱藏 Close Session 和 Mute mic 按鈕
  document.getElementById("closeBtn").style.display = "none";
  document.getElementById("muteBtn").style.display = "none";
}

// 麥克風開關
function toggleMic() {
  if (!audioTrack) return;

  // 切換音訊軌的啟用狀態
  audioTrack.enabled = !audioTrack.enabled;

  // 更新按鈕文字和狀態
  const btn = document.getElementById("muteBtn");
  
  if (audioTrack.enabled) { // 如果麥克風狀態更新後為「啟用」，則顯示「麥克風已解除靜音」的訊息，並將按鈕文字改為「麥克風靜音」
    logMessage("Microphone unmuted.");
    btn.textContent = "Mute Mic";
  } else {
    logMessage("Microphone muted.");
    btn.textContent = "Unmute Mic";
  }
}

// 在模型回覆區塊，顯示模型回應文字
function displayModelResponse(text) {
  const p = document.getElementById("modelResponse");
  p.textContent = text;
}