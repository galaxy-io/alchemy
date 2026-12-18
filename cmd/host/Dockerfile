# syntax=docker/dockerfile:1
# The host image carries everything a microVM needs: Firecracker and its
# jailer, a guest kernel and the supervisor every rootfs gets as init. It runs
# as root on bare-metal nodes with /dev/kvm; images are pulled from registries
# in-process, so no container daemon is needed.
ARG FC_VERSION=v1.17.0
# The guest kernel is a 6.1 build from Firecracker's CI bucket, as in their
# getting-started guide. Bump the path and checksums together.
ARG KERNEL_PATH=firecracker-ci/v1.15/ARCH/vmlinux-6.1.155

FROM --platform=$BUILDPLATFORM debian:13-slim AS firecracker
ARG FC_VERSION
ARG KERNEL_PATH
ARG TARGETARCH
ARG FC_SHA256_x86_64=06094a1108ae9e82aa4c23a775aa92758f53f1175d422270d9d6162cb9ade558
ARG FC_SHA256_aarch64=e351ebe4f7a16b5873bbd51005d2e6767103cff4d5ebc829df2d3f95a93e2256
ARG KERNEL_SHA256_x86_64=e20e46d0c36c55c0d1014eb20576171b3f3d922260d9f792017aeff53af3d4f2
ARG KERNEL_SHA256_aarch64=e3544b10603acbf3db492cb52e000d22ba202cb4b63b9add027565683e11c591
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && \
    if [ "$TARGETARCH" = arm64 ]; then ARCH=aarch64 FC_SHA256=$FC_SHA256_aarch64 KERNEL_SHA256=$KERNEL_SHA256_aarch64; \
    else ARCH=x86_64 FC_SHA256=$FC_SHA256_x86_64 KERNEL_SHA256=$KERNEL_SHA256_x86_64; fi && \
    curl -fsSL -o /tmp/fc.tgz "https://github.com/firecracker-microvm/firecracker/releases/download/${FC_VERSION}/firecracker-${FC_VERSION}-${ARCH}.tgz" && \
    echo "${FC_SHA256}  /tmp/fc.tgz" | sha256sum -c - && \
    tar -xzf /tmp/fc.tgz -C /tmp && \
    install -m 0755 "/tmp/release-${FC_VERSION}-${ARCH}/firecracker-${FC_VERSION}-${ARCH}" /firecracker && \
    install -m 0755 "/tmp/release-${FC_VERSION}-${ARCH}/jailer-${FC_VERSION}-${ARCH}" /jailer && \
    KERNEL=$(echo "$KERNEL_PATH" | sed "s/ARCH/${ARCH}/") && \
    mkdir /kernel && curl -fsSL -o "/kernel/$(basename "$KERNEL")" "https://s3.amazonaws.com/spec.ccfc.min/$KERNEL" && \
    echo "${KERNEL_SHA256}  /kernel/$(basename "$KERNEL")" | sha256sum -c -

# e2fsprogs goes into the builder microVM; ca-certificates is for registry TLS;
# ip and nft give microVMs egress.
FROM debian:13-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates conntrack e2fsprogs iproute2 nftables && \
    rm -rf /var/lib/apt/lists/*

COPY --from=firecracker /firecracker /jailer /usr/local/bin/
COPY --from=firecracker /kernel/ /var/lib/firecracker/
ARG TARGETARCH
COPY bin/alchemy/${TARGETARCH}/host bin/alchemy/${TARGETARCH}/supervisor /usr/local/bin/

ENTRYPOINT ["/usr/local/bin/host"]
