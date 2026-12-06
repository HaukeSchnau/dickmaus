import { expect, test } from "vite-plus/test";

import { companyLine, nameList, watchingLine } from "./Copy.ts";
import { initialViewerState } from "./Viewer.ts";

test("names read like German: each once, the last with und", () => {
  expect(nameList([])).toBe("");
  expect(nameList(["Haui"])).toBe("Haui");
  expect(nameList(["Haui", "Janelle", "Haui"])).toBe("Haui und Janelle");
  expect(nameList(["Haui", "Janelle", "Oma"])).toBe("Haui, Janelle und Oma");
});

test("the MacBook says who watches, with the right verb", () => {
  expect(watchingLine([])).toBeNull();
  // The same person on two devices is one watcher.
  expect(watchingLine(["Haui", "Haui"])).toBe("Haui schaut zu");
  expect(watchingLine(["Haui", "Janelle"])).toBe("Haui und Janelle schauen zu");
});

test("the app names the others, not you", () => {
  const me = { id: "1", name: "Haui" };
  expect(companyLine({ ...initialViewerState, me, watchers: ["Haui"] })).toBeNull();
  expect(companyLine({ ...initialViewerState, me, watchers: ["Haui", "Janelle"] })).toBe(
    "Janelle schaut auch zu",
  );
  expect(companyLine({ ...initialViewerState, me, talkers: ["Janelle", "Oma"] })).toBe(
    "Janelle und Oma sprechen gerade mit ihr",
  );
});
