// SoundWave APK download counter (added 2026-12-25 on Sallu's request).
// Only intercepts /soundwave.apk (counting) and /api/download-count (reading).
// Every other request passes through untouched. The APK file itself is served
// by the normal static asset handler via context.next(), so content-type,
// filename and range/resume behaviour stay exactly as before.

const BOT_UA =
  /facebookexternalhit|facebot|googlebot|bingbot|pinterest|twitterbot|whatsapp|telegrambot|discordbot|slackbot|linkedinbot|applebot|yandex|baiduspider|duckduckbot|curl|wget|python|headless|phantom|bot|crawler|spider|preview|linkcheck|monitor|uptime/i;

function istDate() {
  // Asia/Kolkata date string YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function bump(kv, key) {
  const cur = parseInt((await kv.get(key)) || "0", 10) || 0;
  await kv.put(key, String(cur + 1));
  return cur + 1;
}

async function recordDownload(context, kind) {
  const kv = context.env.DOWNLOAD_COUNTER;
  if (!kv) return;
  try {
    if (kind === "real") {
      await bump(kv, "total");
      await bump(kv, "day:" + istDate());
      const since = await kv.get("since");
      if (!since) await kv.put("since", new Date().toISOString());
    } else if (kind === "bot") {
      await bump(kv, "bot_total");
    } else if (kind === "test") {
      await bump(kv, "test_total");
    }
  } catch (e) {
    // Counting must never break a download.
  }
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname;

  if (path === "/api/download-count") {
    const kv = context.env.DOWNLOAD_COUNTER;
    const today = istDate();
    let data = {
      app: "SoundWave",
      total_downloads: 0,
      today_downloads: 0,
      date_ist: today,
      bot_requests: 0,
      test_downloads: 0,
      counting_since: null,
      note: "Real downloads only. Bots/crawlers and test downloads are counted separately.",
    };
    if (kv) {
      const [total, day, bot, test, since] = await Promise.all([
        kv.get("total"),
        kv.get("day:" + today),
        kv.get("bot_total"),
        kv.get("test_total"),
        kv.get("since"),
      ]);
      data.total_downloads = parseInt(total || "0", 10) || 0;
      data.today_downloads = parseInt(day || "0", 10) || 0;
      data.bot_requests = parseInt(bot || "0", 10) || 0;
      data.test_downloads = parseInt(test || "0", 10) || 0;
      data.counting_since = since || null;
    }
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  if (path === "/soundwave.apk") {
    const response = await context.next();
    try {
      const method = context.request.method;
      const range = context.request.headers.get("range") || "";
      const isStart = !range || /^bytes=0-/.test(range);
      if (method === "GET" && isStart && (response.status === 200 || response.status === 206)) {
        const ua = context.request.headers.get("user-agent") || "";
        let kind = "real";
        if (/SoundWaveCounterTest/i.test(ua) || url.searchParams.get("test") === "1") {
          kind = "test";
        } else if (!ua || BOT_UA.test(ua)) {
          kind = "bot";
        }
        context.waitUntil(recordDownload(context, kind));
      }
    } catch (e) {
      // Never break the download for counting.
    }
    return response;
  }

  return context.next();
}
