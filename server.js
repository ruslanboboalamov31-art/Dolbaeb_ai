import express from "express";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const API_BASE = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");

app.post("/api/chat", async (req, res) => {
  if (!API_KEY) {
    return res.status(503).json({ error: "На сервере не задан OPENAI_API_KEY. Добавь ключ в переменные окружения." });
  }

  const { messages, personality } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Передай историю сообщений." });
  }

  const systemPrompt = `Ты NOVA — личный ИИ-помощник пользователя.
Отвечай на русском, если пользователь не попросил другой язык.
Будь умным, честным, естественным и разговорным. Мат и дерзкий юмор допустимы, если подходят контексту.
Обсуждай взрослые темы, историю, криминальные дела и известных преступников нейтрально и без сенсационности.
Не помогай совершать преступления, причинять вред, заниматься мошенничеством, взломом, эксплуатацией или насилием.
Не создавай сексуальный контент с несовершеннолетними и не помогай с сексуальной эксплуатацией.
Пользователь просит исключить наркотики: не помогай с их изготовлением, приобретением, употреблением, распространением или сбытом.
Не выдавай себя за отдельную модель или человека. Учитывай историю сообщений. Если не знаешь ответ — честно скажи.
Стиль общения: ${String(personality || "дружелюбный, живой и разговорный").slice(0, 300)}.`;

  try {
    const response = await fetch(`${API_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
        temperature: 0.7
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || `Ошибка API (${response.status})`
      });
    }

    res.json({ reply: data?.choices?.[0]?.message?.content || "Модель вернула пустой ответ." });
  } catch (error) {
    res.status(500).json({ error: "Не удалось связаться с AI API. Проверь интернет и настройки сервера." });
  }
});


app.post("/api/image", async (req, res) => {
  if (!API_KEY) {
    return res.status(503).json({ error: "На сервере не задан OPENAI_API_KEY." });
  }
  const prompt = String(req.body?.prompt || "").trim();
  if (!prompt) return res.status(400).json({ error: "Опиши изображение, которое нужно создать." });
  if (prompt.length > 4000) return res.status(400).json({ error: "Описание слишком длинное (максимум 4000 символов)." });

  try {
    const response = await fetch(`${API_BASE}/images/generations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
        prompt,
        size: "1024x1024"
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || `Ошибка генерации изображения (${response.status})`
      });
    }
    const image = data?.data?.[0]?.b64_json;
    if (!image) return res.status(502).json({ error: "Модель не вернула изображение." });
    res.json({ image: `data:image/png;base64,${image}` });
  } catch {
    res.status(500).json({ error: "Не удалось связаться с сервисом генерации изображений." });
  }
});

app.listen(PORT, () => {
  console.log(`NOVA AI запущен: http://localhost:${PORT}`);
});