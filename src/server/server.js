import express from "express";

const app = express();
app.use(express.json());

app.post("/api/chat", async (req, res) => {
  const { message } = req.body;

  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      input: `You are a helpful Islamic companion app. Give practical guidance. Not a fatwa. Be respectful.\n\nUser: ${message}`,
    }),
  });

  const data = await r.json();
  const text =
    data?.output_text ||
    "Sorry—something went wrong.";
  res.json({ text });
});

app.listen(3001, () => console.log("API on http://localhost:3001"));