import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { isRuntimeMessage, type RuntimeMessage } from "../messaging.ts";
import { SettingsApp } from "./SettingsApp.tsx";

// Tells React that rendering here is wrapped in `act`.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/**
 * The parts of the extension API that Firefox leaves out of an extension
 * page inside a web page, such as the settings drawer. Only the background
 * has them there.
 */
const MISSING_IN_FIREFOX_FRAMES = ["commands", "tabs"] as const;

const saved = Object.fromEntries(
  MISSING_IN_FIREFOX_FRAMES.map((name) => [name, fakeBrowser[name]]),
);

let container: HTMLElement;
let root: Root;
let sent: RuntimeMessage[];

beforeEach(() => {
  fakeBrowser.reset();
  for (const name of MISSING_IN_FIREFOX_FRAMES) {
    Object.assign(fakeBrowser, { [name]: undefined });
  }
  sent = [];
  vi.spyOn(fakeBrowser.runtime, "getManifest").mockReturnValue({
    manifest_version: 3,
    name: "Lingo",
    version: "0.1.0",
  });
  // The background, as far as the settings need it here.
  vi.spyOn(fakeBrowser.runtime, "sendMessage").mockImplementation(
    async (message: unknown) => {
      if (!isRuntimeMessage(message)) return undefined;
      sent.push(message);
      if (message.type === "shortcuts") return ["Alt+Shift+L", "Alt+Shift+P"];
      return undefined;
    },
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  Object.assign(fakeBrowser, saved);
});

describe("SettingsApp in a frame inside a web page", () => {
  it("shows the shortcuts it gets from the background", async () => {
    await act(async () => root.render(<SettingsApp inPage />));

    await vi.waitFor(() =>
      expect(container.textContent).toContain("Alt+Shift+L · Alt+Shift+P"),
    );
  });

  it("has the background open the shortcut settings", async () => {
    await act(async () => root.render(<SettingsApp inPage />));
    const row = await vi.waitFor(() => {
      const found = [...container.querySelectorAll("button")].find((button) =>
        button.textContent?.startsWith("Keyboard shortcuts"),
      );
      if (!found) throw new Error("No shortcuts row yet");
      return found;
    });

    await act(async () => row.click());

    expect(sent).toContainEqual({ type: "shortcuts", action: "open" });
  });
});
