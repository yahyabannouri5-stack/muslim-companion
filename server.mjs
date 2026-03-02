app.get("/health", (req, res) => res.send("ok"));
import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";

const app = express();
app.use(cors());
app.use(express.json());

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

app.post("/api/chat", async (req, res) => {
  try {
    const { message } = req.body || {};
    if (!message) return res.status(400).json({ error: "Missing message" });

    // Responses API (recommended)
    const resp = await client.responses.create({
      model: "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content:
            "You are a helpful Muslim Companion assistant. Be respectful, practical, and avoid giving fatwa-level rulings. For serious rulings, suggest consulting a qualified scholar. Keep answers clear and concise.",
        },
        { role: "user", content: message },
      ],
    });

    // Pull text safely
    const text =
      resp.output_text ||
      "Sorry, I couldn’t generate a response right now.";

    res.json({ reply: text });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.listen(8787, () => {
  console.log("API server running on http://localhost:8787");
});