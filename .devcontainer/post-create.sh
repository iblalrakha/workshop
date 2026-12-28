#!/usr/bin/env bash

set -euo pipefail

repo_root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$repo_root"

echo "Running workshop devcontainer post-create setup..."

# Both official CLI installers use this user-local directory. Export it before
# either install so first-run verification works in this same non-login shell.
export PATH="$HOME/.local/bin:$HOME/bin:$PATH"

# Do not create a physical .env file. Projects can document safe defaults in
# env.example and receive real secrets through Codespaces secrets.
echo "Environment secrets: use Codespaces secrets or process environment variables."

echo "Configuring rebuild-persistent agent CLI sessions..."
bash .devcontainer/persist-agent-sessions.sh

echo "Installing Codex CLI..."

if command -v codex >/dev/null 2>&1; then
  echo "Codex CLI already installed: $(codex --version || true)"
elif command -v curl >/dev/null && curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh; then
  echo "Codex CLI installed."
else
  echo "Optional Codex CLI unavailable. You can still use the VS Code extension."
fi

echo "Verifying Codex CLI..."

if command -v codex >/dev/null 2>&1; then
  codex --version || true
else
  echo "Codex CLI unavailable in this shell."
fi

echo "Installing Claude Code CLI..."

if command -v claude >/dev/null 2>&1; then
  echo "Claude Code CLI already installed: $(claude --version || true)"
elif command -v curl >/dev/null && curl -fsSL https://claude.ai/install.sh | bash; then
  echo "Claude Code CLI installed."
else
  echo "Optional Claude Code CLI unavailable. You can still use the VS Code extension."
fi

echo "Verifying Claude Code CLI..."

if command -v claude >/dev/null 2>&1; then
  claude --version || true
else
  echo "Claude Code CLI unavailable in this shell."
fi

echo "Configuring Lavish visual review..."

# One canonical Lavish integration. The pinned runtime lives inside the
# repository (workshop/vendor/lavish, integrity-locked) and every operation
# goes through workshop/scripts/lavish-review; that command also owns the only
# server lifecycle policy (start on open, replace only a proven-stale Lavish,
# idle self-stop). A global lavish-axi binary would invite bypassing the
# canonical command, so any leftover global copy is removed.
if command -v npm >/dev/null 2>&1 && npm ls --global lavish-axi >/dev/null 2>&1; then
  echo "Removing the obsolete global lavish-axi copy..."
  npm rm --global lavish-axi \
    || echo "WARNING: the obsolete global lavish-axi copy could not be removed." >&2
fi

lavish_ready=false
if bash workshop/scripts/lavish-review install; then
  lavish_ready=true
else
  echo "WARNING: the pinned Lavish runtime could not be installed (network problem?)." >&2
  echo "         Non-visual workshop steps remain available; run troubleshoot before a required visual review." >&2
fi

echo "Checking the Lavish review workflow..."
if $lavish_ready && bash workshop/scripts/lavish-verify post-create; then
  echo "Lavish workflow checks passed."
else
  echo "WARNING: Lavish workflow checks failed; run troubleshoot before a required visual review." >&2
fi

# Optional developer tooling is unrelated to the six exercises. Enable only
# in a Codespace whose owner explicitly requests this extra setup.
if [ "${WORKSHOP_EXTRAS:-0}" = 1 ]; then
  bash .devcontainer/optional-extras.sh || echo "Optional extras unavailable. The workshop is ready without them."
fi

echo "Configuring GitHub CLI..."

# Codespaces normally provides a repository-scoped GitHub token. Never start an
# unattended browser login; report the smallest manual step when one is needed.
if ! command -v gh >/dev/null 2>&1; then
  echo "NOTE: gh is not on PATH — rebuild the container to pick up the github-cli devcontainer feature."
elif gh auth status >/dev/null 2>&1; then
  gh auth setup-git >/dev/null 2>&1 \
    || gh auth setup-git --hostname github.com --force >/dev/null 2>&1 \
    || echo "WARNING: 'gh auth setup-git' failed; run it manually if git asks for a password on push."
  echo "GitHub CLI authenticated; git credential helper configured."
else
  echo "NOTE: gh is installed but not authenticated (no Codespaces token, or it has expired)."
  echo "      Run once in this terminal: gh auth login --web   (then: gh auth setup-git)"
fi

echo "Checking bubblewrap user namespace support..."

if command -v bwrap >/dev/null 2>&1 && bwrap --ro-bind / / --proc /proc --dev /dev true >/dev/null 2>&1; then
  echo "bubblewrap user namespace check passed."
else
  echo "NOTE: bubblewrap cannot create the user namespace Codex's sandbox expects in this environment."
  echo "      This repo's .codex/config.toml supplies project-scoped safety defaults; Codex CLI"
  echo "      flags still override home/project configuration when explicitly provided."
  echo "      Keep the repository's workspace-write/on-request defaults; do not enable"
  echo "      danger-full-access in shared or workshop configuration."
fi

echo "Post-create setup complete."
