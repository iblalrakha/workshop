FROM mcr.microsoft.com/devcontainers/base:ubuntu-24.04

# Shared by all copies. Exercise 7 starts graphical processes only on demand.
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    tigervnc-standalone-server novnc fluxbox xauth fonts-dejavu-core \
    python3-aiohttp python3-tk python3-openpyxl gnumeric pcmanfm mousepad dbus-x11 \
    && rm -rf /var/lib/apt/lists/*
