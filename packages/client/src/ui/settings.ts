const STORAGE_KEY = "retro-strike.sensitivity";
const MIN = 0.2;
const MAX = 4;

function load(): number {
  const stored = Number(localStorage.getItem(STORAGE_KEY));
  return Number.isFinite(stored) && stored >= MIN && stored <= MAX ? stored : 1;
}

/** Wires the sensitivity slider in the pause overlay. Calls `onChange` with the initial value. */
export function setupSettings(onChange: (sensitivity: number) => void): void {
  const slider = document.getElementById("sensitivity") as HTMLInputElement;
  const label = document.getElementById("sensitivity-value") as HTMLSpanElement;
  // Clicks on the slider must not resume pointer lock via the pause overlay.
  document.getElementById("sensitivity-label")?.addEventListener("click", (e) => e.stopPropagation());
  slider.min = String(MIN);
  slider.max = String(MAX);
  slider.step = "0.1";

  const apply = (value: number) => {
    slider.value = String(value);
    label.textContent = value.toFixed(1);
    onChange(value);
  };
  slider.addEventListener("input", () => {
    const value = Number(slider.value);
    localStorage.setItem(STORAGE_KEY, String(value));
    apply(value);
  });
  apply(load());
}
