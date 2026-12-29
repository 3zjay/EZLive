const http = require('http');
const { spawn } = require('child_process');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 10000;
const recentLogs = [];

function addLog(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  recentLogs.push(line);
  if (recentLogs.length > 200) recentLogs.shift();
  console.log(line);
}

const server = http.createServer((req, res) => {
  // 1. Health check for Render
  if (req.url === '/health' || req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'healthy', uptime: process.uptime() }));
    return;
  }

  // 2. Real-time diagnostics log viewer for commissioners & debugging
  if (req.url === '/logs') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>EZLive Relay — Live Diagnostics Logs</title>
          <meta http-equiv="refresh" content="3">
          <style>
            body { background: #080605; color: #f2ede8; font-family: monospace; padding: 20px; }
            h2 { color: #e8430a; margin-top: 0; }
            .badge { background: #166534; color: #4ade80; padding: 2px 8px; border-radius: 4px; font-weight: bold; }
            pre { background: #111827; padding: 16px; border-radius: 8px; border: 1px solid #374151; max-height: 80vh; overflow-y: auto; white-space: pre-wrap; font-size: 12px; }
          </style>
        </head>
        <body>
          <h2>🏀 EZLive Cloud Relay Diagnostics (Render)</h2>
          <p>Status: <span class="badge">ONLINE</span> &nbsp;|&nbsp; Server Uptime: ${Math.round(process.uptime())}s &nbsp;|&nbsp; Auto-refreshes every 3s</p>
          <pre>${recentLogs.length > 0 ? recentLogs.join('\n') : 'No active stream logs yet. Start broadcasting from EZLive studio to stream.'}</pre>
        </body>
      </html>
    `);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`
    <!DOCTYPE html>
    <html>
      <head><title>EZLive Streaming Relay</title></head>
      <body style="background:#080605;color:#f2ede8;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
        <div style="text-align:center;">
          <h2 style="color:#e8430a;">🏀 EZLive Cloud Streaming Relay</h2>
          <p style="color:#a8a29e;">Status: <strong style="color:#4ade80;">ONLINE &amp; READY</strong></p>
          <p style="font-size:12px;color:#78716c;">Bridge for Mobile Tablet/Phone PWA &rarr; Facebook Live RTMP</p>
          <p style="margin-top:20px;"><a href="/logs" style="color:#38bdf8;text-decoration:none;font-weight:bold;">&rarr; View Live Diagnostics Logs (/logs)</a></p>
        </div>
      </body>
    </html>
  `);
});

const wss = new WebSocketServer({ server, path: '/live' });

wss.on('connection', (ws, req) => {
  addLog('⚡ New incoming client connection for live streaming');

  const url = new URL(req.url, `http://${req.headers.host}`);
  
  // Destination 1: Facebook Live
  const fbKey = url.searchParams.get('fbKey') || url.searchParams.get('streamKey');
  const rtmpsUrl = url.searchParams.get('rtmpsUrl') || 'rtmps://live-api-s.facebook.com:443/rtmp/';

  // Destination 2: YouTube Live
  const ytKey = url.searchParams.get('ytKey') || url.searchParams.get('youtubeKey');
  const ytRtmpUrl = url.searchParams.get('ytRtmpUrl') || 'rtmp://a.rtmp.youtube.com/live2/';

  // Destination 3: Custom RTMP / RTMPS Server (Twitch, Kick, Restream, Custom OBS Ingest)
  const customRtmpUrl = url.searchParams.get('customRtmpUrl');
  const customRtmpKey = url.searchParams.get('customRtmpKey');

  // Bandwidth & Profile Control (Capped sports broadcast standard)
  const requestedBitrate = parseInt(url.searchParams.get('bitrate'), 10) || 4200;
  const targetBitrate = Math.min(requestedBitrate, 5000);
  const maxrateKbps = Math.round(targetBitrate * 1.15); // e.g. 4830k
  const bufsizeKbps = Math.round(targetBitrate * 1.5);  // e.g. 6300k
  const preset = url.searchParams.get('preset') || 'ultrafast';
  const fps = parseInt(url.searchParams.get('fps'), 10) || 60;
  const streamFps = Math.min(fps, 60);
  const gop = streamFps * 2; // Strict 2-second keyframe interval required by Facebook & YouTube (120 at 60fps)

  const destinations = [];

  if (fbKey) {
    let fbDest = '';
    if (rtmpsUrl.includes('/rtmp/') && rtmpsUrl.split('/rtmp/')[1]?.length > 5) {
      fbDest = rtmpsUrl;
    } else {
      const cleanBase = rtmpsUrl.endsWith('/') ? rtmpsUrl : `${rtmpsUrl}/`;
      fbDest = `${cleanBase}${fbKey}`;
    }
    const maskedFb = fbKey.length > 8 ? `${fbKey.slice(0, 4)}...${fbKey.slice(-4)}` : '***';
    destinations.push({ name: 'Facebook Live', url: fbDest, maskedKey: maskedFb });
  }

  if (ytKey) {
    let ytDest = '';
    if (ytRtmpUrl.includes('/live2/') && ytRtmpUrl.split('/live2/')[1]?.length > 5) {
      ytDest = ytRtmpUrl;
    } else {
      const cleanBase = ytRtmpUrl.endsWith('/') ? ytRtmpUrl : `${ytRtmpUrl}/`;
      ytDest = `${cleanBase}${ytKey}`;
    }
    const maskedYt = ytKey.length > 8 ? `${ytKey.slice(0, 4)}...${ytKey.slice(-4)}` : '***';
    destinations.push({ name: 'YouTube Live', url: ytDest, maskedKey: maskedYt });
  }

  if (customRtmpUrl && customRtmpKey) {
    const cleanBase = customRtmpUrl.endsWith('/') ? customRtmpUrl : `${customRtmpUrl}/`;
    const customDest = `${cleanBase}${customRtmpKey}`;
    const maskedCustom = customRtmpKey.length > 8 ? `${customRtmpKey.slice(0, 4)}...${customRtmpKey.slice(-4)}` : '***';
    destinations.push({ name: 'Custom RTMP', url: customDest, maskedKey: maskedCustom });
  } else if (customRtmpUrl && customRtmpUrl.startsWith('rtmp')) {
    destinations.push({ name: 'Custom RTMP', url: customRtmpUrl, maskedKey: 'url-embedded' });
  }

  if (destinations.length === 0) {
    addLog('❌ Connection rejected: No streaming destination configured (missing streamKey/fbKey/ytKey)');
    ws.close(1008, 'Missing streamKey');
    return;
  }

  const isH264 = url.searchParams.get('isH264') === '1';
  const clientHasAudio = url.searchParams.get('hasAudio') !== '0';
  const clientMime = url.searchParams.get('mime') || 'unknown';
  const audioInfo = url.searchParams.get('audioInfo') || 'unknown';

  const destinationSummary = destinations.map((d) => `${d.name} (${d.maskedKey})`).join(' + ');
  addLog(`📡 Configured ${destinations.length} destination(s): ${destinationSummary}`);
  addLog(`⚙️ Stream Profile: ${targetBitrate} kbps @ ${streamFps}fps (2s GOP) | Mode: ${isH264 ? '⚡ Zero-CPU Hardware Passthrough (-c:v copy)' : 'Software Transcode (libx264)'} | mime=${clientMime} | clientHasAudio=${clientHasAudio} | audioInfo=${audioInfo}`);

  // When client sends hardware H.264 (from iPad/Fold/Chrome hardware encoder):
  // Passthrough copy uses ~0% CPU on Render and guarantees full real-time speed (speed=1.0x-1.02x) with zero lag!
  const videoConfigArgs = isH264
    ? ['-c:v', 'copy']
    : [
        '-vf', 'scale=-2:480',
        '-c:v', 'libx264',
        '-preset', preset,
        '-tune', 'zerolatency',
        '-b:v', `${Math.min(targetBitrate, 1500)}k`,
        '-maxrate', `${Math.min(maxrateKbps, 1800)}k`,
        '-bufsize', `${Math.min(bufsizeKbps, 2500)}k`,
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-r', String(streamFps),
      ];

  // Acknowledge connection immediately; probe first real binary chunk to verify actual container audio track
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify({ type: 'STATUS', status: 'ready', message: 'Relay online, awaiting first media chunk' }));
  }

  let ffmpeg = null;
  let ffmpegStarted = false;
  let closed = false;
  const pendingChunks = [];
  let bytesReceived = 0;
  let lastChunkTime = Date.now();
  let lastHeartbeatTime = Date.now();
  let lastStatsLogTime = 0;
  let isAlive = true;

  // 15s ping/pong watchdog immediately reaps dead clients (e.g., iOS Jetsam crash without TCP FIN) so FFmpeg doesn't hang
  ws.on('pong', () => {
    isAlive = true;
  });
  const pingInterval = setInterval(() => {
    if (closed || ws.readyState !== ws.OPEN) {
      clearInterval(pingInterval);
      return;
    }
    if (!isAlive) {
      addLog(`💀 Client stopped responding to ping (idle ${Math.round((Date.now() - lastChunkTime) / 1000)}s) — terminating zombie stream`);
      clearInterval(pingInterval);
      try {
        ws.terminate();
      } catch {}
      return;
    }
    isAlive = false;
    try {
      ws.ping();
    } catch {}
  }, 15000);

  function spawnFfmpegWithAudioMode(useClientAudio) {
    const silentAudioInputArgs = useClientAudio
      ? []
      : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'];

    const audioMapArgs = useClientAudio
      ? ['-map', '0:v:0', '-map', '0:a:0']
      : ['-map', '0:v:0', '-map', '1:a:0', '-shortest'];

    const baseFfmpegArgs = [
      '-fflags', '+genpts+discardcorrupt',
      '-analyzeduration', '2000000',
      '-probesize', '2000000',
      '-i', 'pipe:0',
      ...silentAudioInputArgs,
      ...videoConfigArgs,
      // Audio: Normalized AAC stereo with automatic drift compensation & large mux queue
      '-c:a', 'aac',
      '-b:a', '128k',
      '-ar', '44100',
      '-ac', '2',
      '-af', 'aresample=async=1000',
      '-max_muxing_queue_size', '4096',
    ];

    let ffmpegArgs = [];
    if (destinations.length === 1) {
      ffmpegArgs = [
        ...baseFfmpegArgs,
        ...audioMapArgs,
        '-avoid_negative_ts', 'make_zero',
        '-flags', '+global_header',
        '-f', 'flv',
        '-flvflags', 'no_duration_filesize',
        destinations[0].url,
      ];
    } else {
      const teeOutputs = destinations
        .map((d) => `[f=flv:flvflags=no_duration_filesize:onfail=ignore]${d.url}`)
        .join('|');

      ffmpegArgs = [
        ...baseFfmpegArgs,
        ...audioMapArgs,
        '-avoid_negative_ts', 'make_zero',
        '-flags', '+global_header',
        '-f', 'tee',
        teeOutputs,
      ];
    }

    try {
      ffmpeg = spawn('ffmpeg', ffmpegArgs);
      addLog(`🚀 FFmpeg spawned | Audio Source: ${useClientAudio ? 'Client Mic/Guest Stream' : 'Injected Silent Stereo AAC (anullsrc)'}`);
    } catch (err) {
      addLog(`❌ Failed to spawn ffmpeg: ${err.message}`);
      ws.close(1011, 'FFmpeg spawn error');
      return;
    }

    ffmpeg.stdin.on('error', (err) => {
      addLog(`⚠️ FFmpeg stdin error: ${err.message}`);
    });

    ffmpeg.stdout.on('data', () => {});

    ffmpeg.stderr.on('data', (data) => {
      const msg = data.toString();
      const trimmed = msg.trim();

      if (trimmed.includes('fps=') || trimmed.includes('speed=')) {
        const now = Date.now();
        if (now - lastStatsLogTime >= 8000) {
          lastStatsLogTime = now;
          const lastLine = trimmed.split('\n').pop();
          const rxMb = (bytesReceived / 1024 / 1024).toFixed(2);
          const idleSec = Math.round((Date.now() - lastChunkTime) / 1000);
          addLog(`[FFmpeg Progress] ${lastLine} | rx=${rxMb}MB idle=${idleSec}s`);
        }
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({ type: 'FFMPEG_STATS', message: trimmed }));
        }
      } else {
        addLog(`[FFmpeg] ${trimmed}`);
        if (trimmed.includes('error') || trimmed.includes('Error') || trimmed.includes('failed') || trimmed.includes('Failed')) {
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'FFMPEG_ERROR', message: trimmed }));
          }
        }
      }
    });

    ffmpeg.on('close', (code) => {
      addLog(`⏹️ FFmpeg process closed with code ${code}`);
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({
          type: 'FFMPEG_EXIT',
          code,
          message: code === 0 ? 'Stream ended normally' : `FFmpeg terminated (exit code ${code})`,
          recentLogs: recentLogs.slice(-5),
        }));
        ws.close(1000, `FFmpeg exited (${code})`);
      }
    });

    ffmpeg.on('error', (err) => {
      addLog(`❌ FFmpeg process error: ${err.message}`);
    });

    // Flush buffered initial chunk(s) so zero frames are dropped
    for (const buf of pendingChunks) {
      if (ffmpeg.stdin && ffmpeg.stdin.writable) {
        try {
          ffmpeg.stdin.write(buf);
        } catch (e) {
          addLog(`Error writing buffered chunk to FFmpeg stdin: ${e.message}`);
        }
      }
    }
    pendingChunks.length = 0;
  }

  ws.on('message', (chunk) => {
    const chunkBuf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytesReceived += chunkBuf.length;
    lastChunkTime = Date.now();
    isAlive = true;

    // Send periodic telemetry back to mobile client every 3 seconds
    const now = Date.now();
    if (now - lastHeartbeatTime >= 3000) {
      lastHeartbeatTime = now;
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({
          type: 'HEARTBEAT',
          bytesReceived,
          mbReceived: (bytesReceived / 1024 / 1024).toFixed(2),
        }));
      }
    }

    if (!ffmpegStarted) {
      ffmpegStarted = true;
      const isMp4 = chunkBuf.includes('ftyp') || chunkBuf.includes('moov');
      const containerHasAudio =
        chunkBuf.includes('soun') ||
        chunkBuf.includes('mp4a') ||
        chunkBuf.includes('A_OPUS') ||
        chunkBuf.includes('A_AAC') ||
        chunkBuf.includes('A_VORBIS');
      addLog(`🔍 Probed first chunk (${chunkBuf.length} B): container=${isMp4 ? 'MP4' : 'WebM/Other'} | headerHasAudio=${containerHasAudio} | clientHasAudio=${clientHasAudio}`);
      pendingChunks.push(chunkBuf);
      spawnFfmpegWithAudioMode(containerHasAudio);
      return;
    }

    if (ffmpeg && ffmpeg.stdin && ffmpeg.stdin.writable) {
      try {
        ffmpeg.stdin.write(chunkBuf);
      } catch (e) {
        addLog(`Error writing to FFmpeg stdin: ${e.message}`);
      }
    } else if (!closed) {
      pendingChunks.push(chunkBuf);
    }
  });

  ws.on('close', () => {
    closed = true;
    clearInterval(pingInterval);
    addLog(`🔌 Client disconnected. Total streamed: ${(bytesReceived / 1024 / 1024).toFixed(2)} MB`);
    pendingChunks.length = 0;
    if (ffmpeg) {
      try {
        ffmpeg.stdin.end();
      } catch (e) {}
      setTimeout(() => {
        try {
          ffmpeg.kill('SIGTERM');
        } catch (e) {}
      }, 3000);
    }
  });

  ws.on('error', (err) => {
    addLog(`WebSocket client error: ${err.message}`);
  });
});

server.listen(PORT, () => {
  addLog(`🚀 EZLive Streaming Relay running on port ${PORT}`);
});
