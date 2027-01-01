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
