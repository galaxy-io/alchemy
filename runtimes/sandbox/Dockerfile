# syntax=docker/dockerfile:1
# The default sandbox image: a shell and the tools people reach for first
FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git less procps && \
    rm -rf /var/lib/apt/lists/*
# Ubuntu colors root's prompt only for TERM=xterm-color
RUN sed -i 's/^#force_color_prompt=yes/force_color_prompt=yes/' /root/.bashrc
WORKDIR /root
