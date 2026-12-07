import { describe, expect, it, vi } from "vitest";
import {
  answerShortcutsRequest,
  type Command,
  SHORTCUTS_URL,
  type ShortcutsDeps,
} from "./shortcuts.ts";

function fakeDeps(
  commands: Command[],
  firefox = false,
): ShortcutsDeps & { openTab: ReturnType<typeof vi.fn> } {
  return {
    getAll: async () => commands,
    openShortcutSettings: firefox ? vi.fn(async () => {}) : undefined,
    openTab: vi.fn(async () => {}),
  };
}

const set: Command[] = [
  { name: "translate-page", shortcut: "Alt+Shift+P" },
  { name: "_execute_action", shortcut: "Ctrl+Shift+Y" },
  { name: "lookup-selection", shortcut: "Alt+Shift+L" },
];

describe("answerShortcutsRequest", () => {
  it("lists lookup first, then page translation, and nothing else", async () => {
    expect(await answerShortcutsRequest("list", fakeDeps(set))).toEqual([
      "Alt+Shift+L",
      "Alt+Shift+P",
    ]);
  });

  it("leaves out a command that has no shortcut", async () => {
    const commands = [
      { name: "lookup-selection", shortcut: "" },
      { name: "translate-page", shortcut: "Alt+Shift+P" },
    ];
    expect(await answerShortcutsRequest("list", fakeDeps(commands))).toEqual([
      "Alt+Shift+P",
    ]);
  });

  it("opens nothing when only asked for the list", async () => {
    const deps = fakeDeps(set, true);
    await answerShortcutsRequest("list", deps);
    expect(deps.openShortcutSettings).not.toHaveBeenCalled();
    expect(deps.openTab).not.toHaveBeenCalled();
  });

  it("opens Firefox's own shortcut settings where there are some", async () => {
    const deps = fakeDeps(set, true);
    await answerShortcutsRequest("open", deps);
    expect(deps.openShortcutSettings).toHaveBeenCalledOnce();
    expect(deps.openTab).not.toHaveBeenCalled();
  });

  it("opens Chrome's shortcuts page in a tab otherwise", async () => {
    const deps = fakeDeps(set);
    expect(await answerShortcutsRequest("open", deps)).toEqual([
      "Alt+Shift+L",
      "Alt+Shift+P",
    ]);
    expect(deps.openTab).toHaveBeenCalledWith(SHORTCUTS_URL);
  });
});
