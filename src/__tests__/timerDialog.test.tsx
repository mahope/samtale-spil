import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { TimerDisplay } from "@/components/TimerDisplay";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.useRealTimers();
});

it("waits while a dialog is open and goes on from the same second", () => {
  const onTimeout = vi.fn();
  render(<TimerDisplay duration={5} isActive onTimeout={onTimeout} />);
  const seconds = () => document.querySelector("[role=timer]")?.getAttribute("aria-label");
  act(() => void vi.advanceTimersByTime(2000));
  expect(seconds()).toBe("Timer: 3 sekunder");

  const dialog = document.createElement("dialog");
  dialog.setAttribute("open", "");
  document.body.append(dialog);
  act(() => void vi.advanceTimersByTime(60_000));
  expect(seconds()).toBe("Timer: 3 sekunder");
  expect(onTimeout).not.toHaveBeenCalled();

  dialog.remove();
  act(() => void vi.advanceTimersByTime(3000));
  act(() => void vi.advanceTimersByTime(1)); // the timeout is reported just after the last tick
  expect(onTimeout).toHaveBeenCalledTimes(1);
});
