# Changelog

All notable changes to `monsitools-mcp`, newest first.

## Unreleased
- CI runtime upgrade (`audit-remote/monsitools-mcp-actions-v7`, `2026-12-25`, `R-019`): upgraded `actions/checkout@v4` to `actions/checkout@v7` in `.github/workflows/validate.yml` (Node 24 action runtime).
- Added combined `monsi-ultra-lean` efficiency skill (`2026-12-25`): added `.claude/skills/monsi-ultra-lean/SKILL.md` (unifying `ponytail`, `caveman`/`ultracave`, `lean-build`, `effort-optimizer`, and `smart-explore` with mandatory subagent inheritance) and wired it into `CLAUDE.md`.
- `2026-12-16`: Added `CHANGELOG.md`, added the `notepad-check` PR CI job in `.github/workflows/validate.yml`, and updated `CLAUDE.md` to require updating `CHANGELOG.md` with everything added, changed, or removed before every push or pull request.
- `2026-12-06`: Added Glama MCP Inspector section, popular calculator links, and sister product links to `README.md`.
- `2026-12-02` (`#6`): Normalized `bin` path and `git+` repository URL in `package.json`.
- `2026-12-02` (`#5`): Added publishable `npx monsitools-mcp` stdio bridge (`monsitools-mcp@1.0.2` on npm) plus `glama.json` and `smithery.yaml` descriptors.
- `2026-12-01` (`#4`): Added CI validation workflow (`.github/workflows/validate.yml`) and complete MCP tool docs.
