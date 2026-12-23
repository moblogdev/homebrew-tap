// Prints the Homebrew formula of a release.
//   node scripts/formula.mjs TAG DIR > Formula/moblog.rb   DIR has the release's files
import { execFileSync } from "node:child_process";
import { checked } from "./files.mjs";
import { archiveOf, systems, versionOf } from "./names.mjs";
import { licenceOf } from "./licence.mjs";

const [tag, dir] = process.argv.slice(2);
const version = versionOf(tag);
const sums = checked(dir, version);
const first = archiveOf(version, systems[0]);
const licence = licenceOf(execFileSync("tar", ["-xzOf", first, "LICENSE"], { cwd: dir, encoding: "utf8" }));

const block = (npm) => {
  const file = archiveOf(version, systems.find((s) => s.npm === npm));
  return `url "https://github.com/moblogdev/homebrew-tap/releases/download/${tag}/${file}"
      sha256 "${sums.get(file)}"`;
};

// The version is said, not left to Homebrew to find in the URL: in moblog_0.2.0_darwin_arm64.tar.gz it finds 64.
process.stdout.write(`# Written by the release workflow (scripts/formula.mjs). Don't edit it here.
class Moblog < Formula
  desc "Search, tail and query your apps' logs from the terminal"
  homepage "https://moblog.dev"
  version "${version}"
  license "${licence}"

  on_macos do
    on_arm do
      ${block("darwin-arm64")}
    end
    on_intel do
      ${block("darwin-x64")}
    end
  end

  on_linux do
    on_arm do
      ${block("linux-arm64")}
    end
    on_intel do
      ${block("linux-x64")}
    end
  end

  def install
    bin.install "moblog"
    bash_completion.install "completions/moblog.bash" => "moblog"
    zsh_completion.install "completions/moblog.zsh" => "_moblog"
    fish_completion.install "completions/moblog.fish"
    doc.install "THIRD_PARTY_LICENSES"
  end

  test do
    ENV["MOBLOG_CONFIG"] = (testpath/"config.json").to_s
    assert_match "moblog v#{version} ", shell_output("#{bin}/moblog version --client")
    assert_match "not logged in", shell_output("#{bin}/moblog whoami 2>&1", 3)
  end
end
`);
