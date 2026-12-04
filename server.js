// A tiny web server with no extra packages. It serves the page in /public
// and one small API route, /api/tip, that returns a random study tip.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8080; // Cloud Run tells us which port to use via PORT

const tips = [
  "Study in 25-minute blocks, then take a 5-minute break.",
  "Explain the topic out loud as if teaching a friend.",
  "Test yourself before re-reading your notes.",
  "Put your phone in another room while you study.",
  "Review today's notes for 10 minutes before bed.",
  "Mix different topics in one session instead of one long block.",
  "Write a one-line summary at the end of every chapter.",
  "Sleep well: memory gets stronger while you rest."
];

const server = http.createServer((req, res) => {
  if (req.url === "/api/tip") {
    const tip = tips[Math.floor(Math.random() * tips.length)];
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ tip }));
  }
  // Anything else: send the home page
  fs.readFile(path.join(__dirname, "public", "index.html"), (err, html) => {
    if (err) { res.writeHead(500); return res.end("Server error"); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });
});

server.listen(PORT, () => console.log(`Listening on port ${PORT}`));
