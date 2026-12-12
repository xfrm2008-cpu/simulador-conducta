/** Small form helpers shared by the free-lab editors. */

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function button(
  text: string,
  onClick: () => void,
  className = "",
): HTMLButtonElement {
  const b = el("button", className, text);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

export interface NumOpts {
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  /** Shown value = stored value × scale (e.g. seconds shown as minutes: 1/60). */
  scale?: number;
}

export function num(
  label: string,
  get: () => number,
  set: (v: number) => void,
  opts: NumOpts = {},
): HTMLLabelElement {
  const scale = opts.scale ?? 1;
  const wrap = el("label", "field");
  wrap.append(el("span", undefined, label));
  const input = el("input");
  input.type = "number";
  if (opts.min !== undefined) input.min = String(opts.min);
  if (opts.max !== undefined) input.max = String(opts.max);
  input.step = String(opts.step ?? "any");
  input.value = String(Math.round(get() * scale * 1000) / 1000);
  input.addEventListener("input", () => {
    const v = Number.parseFloat(input.value);
    if (Number.isFinite(v)) set(v / scale);
  });
  wrap.append(input);
  if (opts.hint) wrap.title = opts.hint;
  return wrap;
}

export function text(
  label: string,
  get: () => string,
  set: (v: string) => void,
  size = 14,
): HTMLLabelElement {
  const wrap = el("label", "field");
  wrap.append(el("span", undefined, label));
  const input = el("input");
  input.type = "text";
  input.size = size;
  input.value = get();
  input.addEventListener("input", () => set(input.value));
  wrap.append(input);
  return wrap;
}

export function select<T extends string>(
  label: string,
  options: [T, string][],
  get: () => T,
  set: (v: T) => void,
): HTMLLabelElement {
  const wrap = el("label", "field");
  wrap.append(el("span", undefined, label));
  const s = el("select");
  for (const [value, name] of options) s.add(new Option(name, value));
  s.value = get();
  s.addEventListener("change", () => set(s.value as T));
  wrap.append(s);
  return wrap;
}

export function check(
  label: string,
  get: () => boolean,
  set: (v: boolean) => void,
): HTMLLabelElement {
  const wrap = el("label", "check");
  const input = el("input");
  input.type = "checkbox";
  input.checked = get();
  input.addEventListener("change", () => set(input.checked));
  wrap.append(input, document.createTextNode(` ${label}`));
  return wrap;
}

/** Mutate the draft and save it; re-render the form when the structure changed. */
export type Change = (fn: () => void, rerender?: boolean) => void;
