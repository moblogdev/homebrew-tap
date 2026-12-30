# Written by the release workflow (scripts/formula.mjs). Don't edit it here.
class Moblog < Formula
  desc "Search, tail and query your apps' logs from the terminal"
  homepage "https://moblog.dev"
  version "0.5.0"
  license "MIT"

  on_macos do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.5.0/moblog_0.5.0_darwin_arm64.tar.gz"
      sha256 "619c2c5d41b2ec3f8d12d9846c04567bf7a6baa238d45810702e84267927b083"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.5.0/moblog_0.5.0_darwin_amd64.tar.gz"
      sha256 "32e52904667ddef97823a1c9ae1a3984b426f663d3eaffcfe4a2a2a24da6e2b9"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.5.0/moblog_0.5.0_linux_arm64.tar.gz"
      sha256 "1188c459337a591f0bd556a64762dbde7efdd7250d5800aea6e39c59fa0b9b11"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.5.0/moblog_0.5.0_linux_amd64.tar.gz"
      sha256 "ad147c12086d075b7d36e81806b7ac6fd2359fd06304feec2da9aeb7c1f639e5"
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
