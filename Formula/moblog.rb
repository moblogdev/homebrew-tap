# Written by the release workflow (scripts/formula.mjs). Don't edit it here.
class Moblog < Formula
  desc "Search, tail and query your apps' logs from the terminal"
  homepage "https://moblog.dev"
  version "0.7.0"
  license "MIT"

  on_macos do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.7.0/moblog_0.7.0_darwin_arm64.tar.gz"
      sha256 "944705ccb0b2694ce7a09502aa480926ffb8f3739ef5228f9da8acc3ad9b1e83"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.7.0/moblog_0.7.0_darwin_amd64.tar.gz"
      sha256 "784f10dd1fb8fd1e02c629b864deb551fc59cdcc3afe096653db46aae7b01591"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.7.0/moblog_0.7.0_linux_arm64.tar.gz"
      sha256 "65b7857448dbf599cf2545cc30cfd39b33fad931defd3a55cc782f10b308b23d"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.7.0/moblog_0.7.0_linux_amd64.tar.gz"
      sha256 "4e059ddd91305a66781082ff0737ccc8e30cd67510b552f0536d7e086a1dbaaf"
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
