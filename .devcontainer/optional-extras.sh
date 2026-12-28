#!/usr/bin/env bash
set -euo pipefail
repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"
echo "Configuring the optional Time MCP for Codex and Claude Code..."

# Time MCP is a small, credential-free teaching aid. Pin both the uv runner and
# server package so container rebuilds do not silently pick up mutable releases.
uv_version="0.12.3"
time_mcp_version="2026.7.10"
# The server currently imports the SDK's pre-1.24 exception spelling. Keep the
# known-compatible SDK pinned until the upstream package declares/fixes it.
time_mcp_sdk_version="1.23.0"

uv_ready=false
if command -v uv >/dev/null 2>&1 && [ "$(uv --version | awk '{print $2}')" = "$uv_version" ]; then
  echo "uv already installed: $(uv --version)"
  uv_ready=true
elif curl -LsSf "https://astral.sh/uv/$uv_version/install.sh" | sh; then
  uv_ready=true
else
  echo "WARNING: uv could not be installed; optional Time MCP setup was skipped." >&2
fi

# Warm the pinned package cache during setup. Normal workshop operation and the
# finished application do not depend on this optional MCP being healthy.
time_mcp_ready=false
if $uv_ready; then
  uvx_path="$(command -v uvx)"
  if "$uvx_path" --from "mcp-server-time==$time_mcp_version" \
    --with "mcp==$time_mcp_sdk_version" mcp-server-time --help >/dev/null; then
    echo "Time MCP $time_mcp_version is ready."
    time_mcp_ready=true
  else
    echo "WARNING: optional Time MCP could not be prepared; workshop and build remain available." >&2
  fi
fi

if $time_mcp_ready; then
  if codex mcp get time >/dev/null 2>&1; then
    echo "Codex Time MCP already configured."
  elif ! codex mcp add time -- "$uvx_path" --from "mcp-server-time==$time_mcp_version" \
    --with "mcp==$time_mcp_sdk_version" mcp-server-time; then
    echo "WARNING: optional Time MCP could not be registered with Codex." >&2
  fi

  if claude mcp get time >/dev/null 2>&1; then
    echo "Claude Code Time MCP already configured."
  elif ! claude mcp add --scope user time -- "$uvx_path" \
    --from "mcp-server-time==$time_mcp_version" \
    --with "mcp==$time_mcp_sdk_version" mcp-server-time; then
    echo "WARNING: optional Time MCP could not be registered with Claude Code." >&2
  fi
fi

echo "Configuring CodeGraph for Codex and Claude Code..."

codegraph_version="1.5.0"

configure_codegraph() {
  local codegraph_arch
  local codegraph_bundle_dir
  local codegraph_download_dir
  local codegraph_sha256
  local codegraph_target

  if command -v codegraph >/dev/null 2>&1 \
    && [ "$(codegraph --version 2>/dev/null)" = "$codegraph_version" ]; then
    echo "CodeGraph already installed: $(codegraph --version)"
  else
    codegraph_arch="$(uname -m)"
    case "$codegraph_arch" in
      x86_64|amd64)
        codegraph_target="linux-x64"
        codegraph_sha256="2ba65e87a1210b706bb1e67d5e48b5fc4a1935e43dbb3fb5f31c5597840d2e58"
        ;;
      arm64|aarch64)
        codegraph_target="linux-arm64"
        codegraph_sha256="9f17750aedf45d51f68caae39ed21d6e2a7290b2326e5c53f95a165918ebd1d8"
        ;;
      *)
        echo "WARNING: CodeGraph has no bundle for $codegraph_arch." >&2
        return 1
        ;;
    esac

    codegraph_bundle_dir="$HOME/.codegraph/versions/v$codegraph_version"
    if ! codegraph_download_dir="$(mktemp -d)"; then
      echo "WARNING: CodeGraph download directory could not be created." >&2
      return 1
    fi

    echo "Installing CodeGraph $codegraph_version..."
    if ! curl -fsSL \
      "https://github.com/colbymchenry/codegraph/releases/download/v$codegraph_version/codegraph-$codegraph_target.tar.gz" \
      -o "$codegraph_download_dir/codegraph.tar.gz"; then
      rm -f "$codegraph_download_dir/codegraph.tar.gz"
      rmdir "$codegraph_download_dir" 2>/dev/null || true
      return 1
    fi
    if ! echo "$codegraph_sha256  $codegraph_download_dir/codegraph.tar.gz" | sha256sum -c -; then
      rm -f "$codegraph_download_dir/codegraph.tar.gz"
      rmdir "$codegraph_download_dir" 2>/dev/null || true
      return 1
    fi
    if ! install -d "$codegraph_bundle_dir" "$HOME/.local/bin"; then
      rm -f "$codegraph_download_dir/codegraph.tar.gz"
      rmdir "$codegraph_download_dir" 2>/dev/null || true
      return 1
    fi
    if ! tar -xzf "$codegraph_download_dir/codegraph.tar.gz" \
      -C "$codegraph_bundle_dir" \
      --strip-components=1; then
      rm -f "$codegraph_download_dir/codegraph.tar.gz"
      rmdir "$codegraph_download_dir" 2>/dev/null || true
      return 1
    fi
    if ! ln -sfn "$codegraph_bundle_dir/bin/codegraph" "$HOME/.local/bin/codegraph"; then
      rm -f "$codegraph_download_dir/codegraph.tar.gz"
      rmdir "$codegraph_download_dir" 2>/dev/null || true
      return 1
    fi

    rm -f "$codegraph_download_dir/codegraph.tar.gz"
    rmdir "$codegraph_download_dir" 2>/dev/null || true
  fi

  if ! codegraph --version; then
    return 1
  fi

  # User-scoped configuration inside the disposable Codespace is shared by
  # each tool's CLI and official VS Code extension. Explicit targets avoid
  # touching any other agents that an attendee may install later.
  if ! codegraph install \
    --target=codex,claude \
    --location=global \
    --yes; then
    return 1
  fi

  echo "Building the repository CodeGraph index..."

  if [ -f "$repo_root/.codegraph/codegraph.db" ]; then
    if ! codegraph sync "$repo_root"; then
      return 1
    fi
  elif ! codegraph init "$repo_root"; then
    return 1
  fi

  codegraph status "$repo_root"
}

if configure_codegraph; then
  echo "CodeGraph is ready."
else
  echo "WARNING: optional CodeGraph setup failed; the core workshop remains available." >&2
fi
