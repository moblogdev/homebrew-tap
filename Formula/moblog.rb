# Written by the release workflow (scripts/formula.mjs). Don't edit it here.
class Moblog < Formula
  desc "Search, tail and query your apps' logs from the terminal"
  homepage "https://moblog.dev"
  version "0.3.0"
  license "MIT"

  on_macos do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.3.0/moblog_0.3.0_darwin_arm64.tar.gz"
      sha256 "fc8ba081536336ca8dd497a4049fe25c88429a54c3a6c46a69ff2479b112bf32"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.3.0/moblog_0.3.0_darwin_amd64.tar.gz"
      sha256 "06e5b7c521c7a5707f2f8eb551192eae0a94b9658e3584e931021fc58dfd1220"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.3.0/moblog_0.3.0_linux_arm64.tar.gz"
      sha256 "3e411b0dac15db731c87290469116f3938d9beee4c31f6f78883487eb27130c7"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.3.0/moblog_0.3.0_linux_amd64.tar.gz"
      sha256 "af6269c87bdca35cb38394f1a557024e9f487df53d6723693874265fc160a4dd"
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
