# Written by the release workflow (scripts/formula.mjs). Don't edit it here.
class Moblog < Formula
  desc "Search, tail and query your apps' logs from the terminal"
  homepage "https://moblog.dev"
  version "0.6.0"
  license "MIT"

  on_macos do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.6.0/moblog_0.6.0_darwin_arm64.tar.gz"
      sha256 "f0c77e342322239051ac95d907bfd289748e49cd662a2aa3dc1ce04782b8d386"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.6.0/moblog_0.6.0_darwin_amd64.tar.gz"
      sha256 "67e158451aa6b8097ed76d017aa12a3aac4a3e414ecb868bd363a987f28e83f1"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.6.0/moblog_0.6.0_linux_arm64.tar.gz"
      sha256 "ad5428ba105f0c100da244a2d989c719dd2a154d273d9306b0927f3ce9c44a05"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.6.0/moblog_0.6.0_linux_amd64.tar.gz"
      sha256 "b1b460abfbf40cc170b86d9415a6a5e0c14fa3a4847e98852dcf1cb9f6a15eb5"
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
