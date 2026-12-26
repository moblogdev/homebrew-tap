# Written by the release workflow (scripts/formula.mjs). Don't edit it here.
class Moblog < Formula
  desc "Search, tail and query your apps' logs from the terminal"
  homepage "https://moblog.dev"
  version "0.4.0"
  license "MIT"

  on_macos do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.4.0/moblog_0.4.0_darwin_arm64.tar.gz"
      sha256 "4fa200e8e18fb57f5ca10dd81ef29c1c85f9d8e55647941c8001b736bd7362e2"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.4.0/moblog_0.4.0_darwin_amd64.tar.gz"
      sha256 "8bd7b1a147776600023ea565ac9ffdf5c945f0da05a4c1c5a4f65cdefe2f7dc8"
    end
  end

  on_linux do
    on_arm do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.4.0/moblog_0.4.0_linux_arm64.tar.gz"
      sha256 "f25162fa9354cd3376b41c00ebc81e2ea35efbdd183fb51cb8c500bf8f638818"
    end
    on_intel do
      url "https://github.com/moblogdev/homebrew-tap/releases/download/v0.4.0/moblog_0.4.0_linux_amd64.tar.gz"
      sha256 "63ffbd5d177048dd53208999f6d07062eab8ddaa429f01c53c864ba2bde5044c"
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
