# moblog

Your logs, in your terminal: the command line of [moblog](https://moblog.dev).

```sh
npm install -g @moblog/cli
moblog login
```

`moblog login` opens your browser, where you approve it. Accounts are at [moblog.dev](https://moblog.dev).

```sh
moblog tail 'level:error'                              # events, as they arrive
moblog query 'level:error | count() by app_version'    # search, and count
moblog sessions user_id:1842                           # one person's sessions
moblog session <id>                                    # one of them, in order
moblog mcp                                             # for Claude Code, Cursor and other AI tools
```

`moblog --help` lists the rest, and the [guide](https://moblog.dev/guide#terminal) explains it.

This package is a small launcher. npm adds the program for your system from a package of its own: macOS, Linux and
Windows, on x64 and arm64. No script runs when it is installed. Without Node: `brew install moblogdev/tap/moblog`.
