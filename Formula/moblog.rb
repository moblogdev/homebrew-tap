# Written by the release workflow (scripts/formula.mjs). Don't edit it here.
class Moblog < Formula
  desc "Search, tail and query your apps' logs from the terminal"
  homepage "https://moblog.dev"
  version "0.2.0"
  license "MIT"

  on_macos do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.2.0/moblog_0.2.0_darwin_arm64.tar.gz"
      sha256 "2e0911a822a48a179459be47a3286267b767015fae650cbc50617b0c1466560b"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.2.0/moblog_0.2.0_darwin_amd64.tar.gz"
      sha256 "bf984313a7c9440b82427bc49de92c963dc436d14e50412845379bdcebcf4d70"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.2.0/moblog_0.2.0_linux_arm64.tar.gz"
      sha256 "312a4fcd51af7fb2e71b880d04098c43afa29513d3cf24342b11e4f59ec80391"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.2.0/moblog_0.2.0_linux_amd64.tar.gz"
      sha256 "10a6ee32e0f8110c48481a7784d25af9e16cd8990fb2c520ce626969d2f3f5dd"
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
