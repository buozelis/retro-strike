import { MAX_PLAYERS, NAME_MAX_LENGTH, RejectReason } from "@rs/shared";

const REJECT_TEXT: Record<number, string> = {
  [RejectReason.ServerFull]: `Server full (${MAX_PLAYERS} players). Try again in a bit.`,
  [RejectReason.VersionMismatch]: "New version available, please reload the page.",
  [RejectReason.InvalidName]: "Please choose a different name.",
  [RejectReason.RateLimit]: "Disconnected for sending too much data.",
};

const form = document.getElementById("join") as HTMLFormElement;
const nameInput = document.getElementById("name") as HTMLInputElement;
const message = document.getElementById("message") as HTMLDivElement;
const pause = document.getElementById("pause") as HTMLDivElement;

/** Calls `onJoin` with a trimmed, non-empty name when the player clicks Play. */
export function setupJoinScreen(onJoin: (name: string) => void): void {
  nameInput.maxLength = NAME_MAX_LENGTH;
  nameInput.value = localStorage.getItem("retro-strike.name") ?? "";
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      showMessage("Please enter a name.");
      return;
    }
    localStorage.setItem("retro-strike.name", name);
    showMessage("Connecting…");
    onJoin(name);
  });
}

export function showJoinScreen(text = ""): void {
  form.classList.remove("hidden");
  pause.classList.add("hidden");
  showMessage(text);
}

export function hideJoinScreen(): void {
  form.classList.add("hidden");
}

export function showMessage(text: string): void {
  message.textContent = text;
}

export function rejectText(reason: number): string {
  return REJECT_TEXT[reason] ?? "Rejected by server.";
}

export function setPauseVisible(visible: boolean): void {
  pause.classList.toggle("hidden", !visible);
}

const status = document.getElementById("status") as HTMLDivElement;

/** Full-screen status line such as "Reconnecting…"; empty text hides it. */
export function setStatus(text: string): void {
  status.textContent = text;
  status.classList.toggle("hidden", text === "");
}
