---
title: "Client Test Tools"
description: "A list of client test tools for passkeys and FIDO2/WebAuthn"
date:
weight: 301
layout: docs
type: docs
---

## Browser Tools

### Chrome & Edge

#### Chrome / Edge Virtual Authenticator

{{< badge title="Built-in" color="secondary" >}} [Documentation](https://developer.chrome.com/docs/devtools/webauthn)

A software authenticator built into Chrome DevTools, under **More tools → WebAuthn**. Once enabled, WebAuthn calls in that tab skip real authenticators and go to virtual ones you configure.

You choose the protocol (CTAP2 or U2F), the transport, and support for passkeys, user verification, large blob, PRF and the backup flags. You can inspect, export and remove the credentials it creates, which makes it handy for testing registration and sign-in flows without hardware.

**ES384:** supported in Chrome Desktop 161.0.8208.0 and later.

To best simulate a passkey credential manager, use the following settings:

- Protocol: `ctap2`
- Transport: `internal`
- `Supports resident keys`
- `Supports user verification`
- `Supports hmac-secret`
- `Supports hmac-secret-mc`

#### WebAuthn DevTools

{{< badge title="Extension" color="secondary" >}} [Chrome Web Store (works in Edge)](https://chromewebstore.google.com/detail/webauthn-devtools/ogpaejcbmlcjnkcbnfmdfheifgodnnec)

Capture and inspect WebAuthn API calls in DevTools.

## Authenticator Emulators

### RS-Key Emulator

{{< badge title="Open source" color="secondary" >}} [Documentation](https://docs.rskey.dev/emulator/overview.html) · [GitHub](https://github.com/RS-Key/rsk-emu)

RS-Key Emulator connects a virtual USB security key to Linux, macOS, or Windows over USB/IP. Your browser uses its usual WebAuthn flow for an external security key.

Use the desktop app to approve or deny requests, or automate tests with the CLI and SDKs in CI. You can test registration and sign-in with discoverable credentials, PIN verification, user presence, and WebAuthn extensions.

The Native backend runs the authenticator code on your computer. The Picoem backend runs the firmware on an emulated RP2350 microcontroller.

With the corresponding firmware features enabled, you can test ML-DSA-44, ML-DSA-65, ML-DSA-87, and five experimental composite signature algorithms.

Use test accounts only. Anyone with a copy of the virtual key's state can use its credentials.
