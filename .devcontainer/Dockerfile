FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04

# Exercise 7 runs Ubuntu's GNOME Shell on demand, without a login manager or GPU.
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    tigervnc-standalone-server novnc xauth dbus-x11 libgl1-mesa-dri \
    gnome-shell gnome-settings-daemon gnome-shell-extension-ubuntu-dock \
    gnome-shell-extension-desktop-icons-ng ubuntu-wallpapers fonts-ubuntu fonts-dejavu-core \
    yaru-theme-gnome-shell yaru-theme-gtk yaru-theme-icon \
    nautilus gnome-text-editor gnome-calculator gnumeric \
    python3-aiohttp python3-openpyxl python3-gi gir1.2-adw-1 \
    && rm -rf /var/lib/apt/lists/*

# Ubuntu's firefox package starts Snap. Install Mozilla's native package for
# the container instead. https://support.mozilla.org/kb/manually-install-firefox-linux
RUN set -eu; \
    key=/etc/apt/keyrings/packages.mozilla.org.asc; \
    tmp="$(mktemp -d)"; \
    curl --retry 3 -fsSL https://packages.mozilla.org/apt/repo-signing-key.gpg -o "$tmp/key.asc"; \
    fingerprint="$(gpg --batch --homedir "$tmp" --show-keys --with-colons "$tmp/key.asc" | awk -F: '$1=="fpr" {print $10}')"; \
    test "$fingerprint" = "35BAA0B33E9EB396F59CA838C0BA5CE6DC6315A3"; \
    install -m 644 "$tmp/key.asc" "$key"; \
    echo "deb [signed-by=$key] https://packages.mozilla.org/apt mozilla main" > /etc/apt/sources.list.d/mozilla.list; \
    printf 'Package: firefox\nPin: origin packages.mozilla.org\nPin-Priority: 1000\n' > /etc/apt/preferences.d/mozilla-firefox; \
    apt-get update; \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends firefox/mozilla; \
    rm -rf "$tmp" /var/lib/apt/lists/*

# Each workshop desktop starts with a fresh profile.
RUN install -d /etc/firefox/policies
COPY --chmod=0644 firefox-policies.json /etc/firefox/policies/policies.json

# Optional presenter demos in exercise 7. Start the apps only on request.
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    stellarium blender gimp librsvg2-common \
    && rm -rf /var/lib/apt/lists/*
