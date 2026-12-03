import { spawn } from "node:child_process";

const children = [
  spawn("npm", ["run", "dev", "-w", "@rs/server"], { stdio: "inherit" }),
  spawn("npm", ["run", "dev", "-w", "@rs/client"], { stdio: "inherit" }),
];

function stopAll() {
  for (const child of children) child.kill("SIGTERM");
}

process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);
for (const child of children) child.on("exit", stopAll);
