import { describe, expect, it } from "vitest";
import type { OfflineStatus } from "../browser/tour-download";
import { downloadFailureNotice, offlineNotice, progressText } from "./offline-notice";

type StatusType = OfflineStatus["type"];

const ALL: StatusType[] = [
  "checking",
  "unsupported",
  "missing",
  "stale",
  "downloading",
  "ready",
  "updated",
  "failed",
  "no-space",
];

describe("offlineNotice", () => {
  it("only says that it works offline when everything is saved", () => {
    const claims = ALL.filter((type) => offlineNotice(type).text?.includes("Ya funciona"));
    expect(claims).toEqual(["ready"]);
  });

  it.each<{ type: StatusType; label: string | undefined }>([
    { type: "checking", label: undefined },
    { type: "unsupported", label: undefined },
    { type: "missing", label: "Descargar" },
    { type: "stale", label: "Descargar la nueva" },
    { type: "downloading", label: undefined },
    { type: "ready", label: undefined },
    { type: "failed", label: "Reintentar" },
    { type: "no-space", label: "Reintentar" },
  ])("$type offers $label", ({ type, label }) => {
    expect(offlineNotice(type).action?.label).toBe(label);
  });

  it("a newer version asks to reload, and never does it alone", () => {
    const { text, action } = offlineNotice("updated");
    expect(action).toEqual({ type: "reload", label: "Recargar" });
    expect(text).toContain("Recargá");
  });

  it.each<StatusType>(["unsupported", "failed", "no-space", "downloading"])(
    "%s says that the tour can start anyway",
    (type) => {
      expect(offlineNotice(type).text).toMatch(/empezar igual|empezá igual/);
    },
  );
});

it("without space says why, what to do and that the tour can start anyway, in few words", () => {
  expect(offlineNotice("no-space").text).toBe(
    "No hay lugar en este dispositivo. Liberá espacio y reintentá, o empezá igual con conexión.",
  );
});

it("a newer version is called that, not a change of the tour", () => {
  expect(offlineNotice("stale").text).toContain("Hay una versión más nueva");
});

describe("downloadFailureNotice", () => {
  it("speaks only when the download did not finish", () => {
    const spoken = ALL.filter((type) => downloadFailureNotice(type) !== null);
    expect(spoken).toEqual(["unsupported", "failed", "no-space"]);
    expect(downloadFailureNotice("failed")).toContain("se escuchan con conexión");
  });
});

describe("progressText", () => {
  it("speaks in megabytes", () => {
    expect(progressText({ savedBytes: 1_250_000, totalBytes: 12_000_000 })).toBe("1,3 de 12 MB");
  });

  it("does not make up a total before knowing it", () => {
    expect(progressText({ savedBytes: 0, totalBytes: 0 })).toBe("Preparando la descarga...");
  });
});
