/** Whether the 3D bars are drawing, so the page can fall back to flat ones. */
export type FieldStatus = "loading" | "on" | "off";

let status: FieldStatus = "loading";
const listeners = new Set<() => void>();

export const getFieldStatus = () => status;

export function setFieldStatus(next: FieldStatus) {
  if (next === status) return;
  status = next;
  listeners.forEach((fn) => fn());
}

export function onFieldStatus(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
