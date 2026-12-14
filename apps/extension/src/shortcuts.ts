import { browser } from "wxt/browser";
import {
  LOOKUP_COMMAND,
  type RuntimeMessage,
  type ShortcutsAction,
  shortcutsSchema,
} from "./messaging.ts";
import { PAGE_TRANSLATION_COMMAND } from "./page-translation/protocol.ts";

/** Where Chrome lets the user change an extension's shortcuts. */
export const SHORTCUTS_URL = "chrome://extensions/shortcuts";

/** A keyboard command of the extension, as the browser describes it. */
export interface Command {
  name?: string;
  shortcut?: string;
}

export interface ShortcutsDeps {
  /** The extension's keyboard commands. */
  getAll(): Promise<Command[]>;
  /** Firefox's own page for the shortcuts. Chrome has none. */
  openShortcutSettings?: () => Promise<void>;
  /** Opens a page in a new tab. */
  openTab(url: string): Promise<unknown>;
}

/**
 * The background side: the shortcuts that are set, lookup first, then page
 * translation. With `open`, the page for changing them is opened first.
 */
export async function answerShortcutsRequest(
  action: ShortcutsAction,
  deps: ShortcutsDeps,
): Promise<string[]> {
  if (action === "open") {
    if (deps.openShortcutSettings) await deps.openShortcutSettings();
    else await deps.openTab(SHORTCUTS_URL);
  }
  const commands = await deps.getAll();
  return [LOOKUP_COMMAND, PAGE_TRANSLATION_COMMAND]
    .map((name) => commands.find((command) => command.name === name))
    .flatMap((command) => command?.shortcut || []);
}

/**
 * The settings side: asks the background. Firefox gives an extension page
 * inside a web page, such as the settings drawer, neither `commands` nor
 * `tabs`, so the settings cannot do this themselves there.
 */
export async function requestShortcuts(
  action: ShortcutsAction,
): Promise<string[]> {
  const message: RuntimeMessage = { type: "shortcuts", action };
  const answer: unknown = await browser.runtime
    .sendMessage(message)
    .catch(() => undefined);
  return shortcutsSchema.parse(answer);
}
