import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

const installTabsSource = await readFile(
  new URL("../components/InstallTabs.astro", import.meta.url),
  "utf8",
);
const indexSource = await readFile(
  new URL("../pages/index.astro", import.meta.url),
  "utf8",
);

describe("InstallTabs component", () => {
  it("exposes accessible tablist controls for Linux curl, Homebrew, AUR, and Source", () => {
    assert.match(installTabsSource, /role="tablist"/);
    assert.match(installTabsSource, /role="tab"/);
    assert.match(installTabsSource, /role="tabpanel"/);
    assert.match(installTabsSource, /ArrowRight/);
    assert.match(installTabsSource, /ArrowLeft/);
    assert.match(installTabsSource, /Linux \(curl\)/);
    assert.match(installTabsSource, /macOS \(Homebrew\)/);
    assert.match(installTabsSource, /Arch Linux \(AUR\)/);
    assert.match(installTabsSource, /From source \(V\)/);
  });

  it("uses verified release commands without inventing unverified install scripts", () => {
    assert.match(
      installTabsSource,
      /brew tap veasel-labs\/tap && brew install --cask veasel-code/,
    );
    assert.match(installTabsSource, /yay -S veasel-code-bin/);
    assert.match(installTabsSource, /curl -fsSLO \$\{linuxArchiveUrl\}/);
    assert.match(installTabsSource, /immutableRelease/);
    assert.doesNotMatch(installTabsSource, /curl.*install\.sh\s*\|\s*sh/i);
  });

  it("wires InstallTabs and verified telemetry pills into index.astro", () => {
    assert.match(
      indexSource,
      /<InstallTabs[\s\S]*linuxArchiveUrl=\{linuxArchiveUrl\}/,
    );
    assert.match(indexSource, /hero-proof-strip/);
    assert.match(indexSource, /2\.9 ms/);
    assert.match(indexSource, /14\.2 MiB/);
    assert.match(indexSource, /ATIF-v1\.8/);
    assert.match(indexSource, /veasel eval/);
  });
});
