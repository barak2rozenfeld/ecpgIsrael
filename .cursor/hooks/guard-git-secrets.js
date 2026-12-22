const { execSync } = require("child_process");

function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
  });
}

function deny(message) {
  process.stdout.write(
    JSON.stringify({
      permission: "deny",
      user_message: message,
      agent_message: message,
    })
  );
}

function allow() {
  process.stdout.write(JSON.stringify({ permission: "allow" }));
}

function listedFiles(command) {
  try {
    return execSync(command, { encoding: "utf8" })
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function isSecretPath(file) {
  const normalized = file.replace(/\\/g, "/").toLowerCase();
  if (normalized === ".env.local.example") return false;
  if (normalized.endsWith(".env.local.example")) return false;
  if (normalized === ".env" || normalized.startsWith(".env.")) return true;
  if (normalized.includes("/.env") && !normalized.endsWith(".example")) return true;
  if (normalized.endsWith(".admin-login.tmp")) return true;
  if (normalized.endsWith(".pem")) return true;
  return false;
}

(async () => {
  const raw = await readStdin();
  let command = "";
  try {
    command = JSON.parse(raw).command ?? "";
  } catch {
    command = raw;
  }

  if (!/\bgit\s+(add|commit|push)\b/.test(command)) {
    allow();
    return;
  }

  const files = [
    ...listedFiles("git diff --cached --name-only"),
    ...listedFiles("git diff --name-only"),
    ...listedFiles("git ls-files -o --exclude-standard"),
  ];

  const secret = files.find(isSecretPath);
  const mentionsSecret =
    /\.env\.local(?!\.example)/.test(command) ||
    /\.admin-login\.tmp/.test(command);

  if (secret || mentionsSecret) {
    deny("Git blocked: secrets and .env.local stay local and are not committed.");
    return;
  }

  allow();
})();
