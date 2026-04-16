import { createInterface } from "readline";
import { readFileSync } from "fs";

function loadEnv() {
  try {
    const lines = readFileSync(".env", "utf8").split("\n");
    for (const line of lines) {
      const [key, ...rest] = line.trim().split("=");
      if (key && rest.length) process.env[key] = rest.join("=").trim();
    }
  } catch {}
}

loadEnv();

const API_KEY = process.env.BACKBOARD_API_KEY;
if (!API_KEY) {
  console.error("❌ Missing BACKBOARD_API_KEY in .env");
  process.exit(1);
}

const BASE_URL = "https://app.backboard.io/api";

async function backboard(method, endpoint, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers: isForm
      ? { "X-API-Key": API_KEY }
      : { "X-API-Key": API_KEY, "Content-Type": "application/json" },
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${method} ${endpoint} → ${res.status}: ${text}`);
  }

  return res.json();
}

async function createAssistant() {
  const assistant = await backboard("POST", "/assistants", {
    name: "Hello Backboard Assistant",
    system_prompt:
      "You are a friendly and concise AI assistant. Always greet users warmly and remember what they tell you during the conversation.",
  });
  return assistant;
}

async function createThread(assistantId) {
  return backboard("POST", `/assistants/${assistantId}/threads`, {});
}

async function sendMessage(threadId, content) {
  const form = new FormData();
  form.append("content", content);
  form.append("stream", "false");
  return backboard("POST", `/threads/${threadId}/messages`, form);
}

function prompt(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function main() {
  console.log("🚀 Hello, Backboard!\n");

  console.log("⚙️  Setting up assistant and thread...");
  const assistant = await createAssistant();
  const thread = await createThread(assistant.assistant_id);

  console.log(`✅ Ready! (assistant: ${assistant.assistant_id})`);
  console.log('💡 Type your messages below. Type "exit" to quit.\n');
  console.log("─".repeat(50));

  const rl = createInterface({ input: process.stdin, output: process.stdout });

  while (true) {
    const userInput = (await prompt(rl, "\nYou: ")).trim();

    if (!userInput) continue;
    if (userInput.toLowerCase() === "exit") {
      console.log("\n👋 Bye!");
      rl.close();
      break;
    }

    try {
      const response = await sendMessage(thread.thread_id, userInput);
      console.log(`\n🤖 Assistant: ${response.content}`);
    } catch (err) {
      console.error(`\n❌ Error: ${err.message}`);
    }
  }
}

main().catch((err) => {
  console.error("❌ Fatal error:", err.message);
  process.exit(1);
});
