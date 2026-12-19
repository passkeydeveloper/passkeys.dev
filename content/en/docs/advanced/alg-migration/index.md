---
title: "Crypto Algorithm Migration"
description: "Strategies for moving existing passkeys from legacy signature algorithms, such as ES256, to stronger classical or post-quantum algorithms, such as ES384, ES512, and ML-DSA."
date: 2026-12-15T00:00:00.000Z
weight: 220
layouts: docs
---

## Overview

Most passkeys in use today were created with `ES256` (ECDSA using P-256 and SHA-256, COSE algorithm `-7`).
It's the most widely supported algorithm, and nearly every credential manager uses it by default.

As credential managers and security keys add support for stronger algorithms, including the post-quantum `ML-DSA` family, Relying Parties need a way to move their users' existing passkeys over.
A passkey's algorithm is set when it's created: the key pair can't be converted in place.
To move a user to a new algorithm, a new passkey has to be created, and the old one has to be retired.

There are two approaches:

1. **[Automatic Algorithm Upgrades](#automatic-algorithm-upgrades):** the RP and the credential manager or security key upgrade the passkey without a separate creation step.
2. **[Passkey Refresh](#passkey-refresh):** the Relying Party (RP) drives the migration using a creation flow.
   After a user signs in with a legacy passkey, the RP asks them to create a replacement that overwrites the old passkey in their credential manager or security key.

### Algorithms

These are the COSE algorithm identifiers used on this page.

<!-- markdownlint-disable no-inline-html -->

| Algorithm                                         | COSE&nbsp;ID | Type                                                               | Notes                                                                         |
| ------------------------------------------------- | ------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| ES256                                             | `-7`         | ECDSA&nbsp;P-256                                                   | Legacy default; supported by nearly all credential managers and security keys |
| ES384                                             | `-35`        | ECDSA&nbsp;P-384                                                   | Stronger classical ECDSA algorithm                                            |
| ES512                                             | `-36`        | ECDSA&nbsp;P-521                                                   | Strongest classical ECDSA algorithm                                           |
| <span style="text-wrap: nowrap;">ML-DSA-44</span> | `-48`        | <span style="text-wrap: nowrap;">Post-quantum</span><br>(FIPS 204) | Public key 1,312 bytes, signature 2,420 bytes                                 |
| <span style="text-wrap: nowrap;">ML-DSA-65</span> | `-49`        | <span style="text-wrap: nowrap;">Post-quantum</span><br>(FIPS 204) | Public key 1,952 bytes, signature 3,309 bytes                                 |
| <span style="text-wrap: nowrap;">ML-DSA-87</span> | `-50`        | <span style="text-wrap: nowrap;">Post-quantum</span><br>(FIPS 204) | Public key 2,592 bytes, signature 4,627 bytes                                 |

<!-- markdownlint-enable no-inline-html -->

## Automatic Algorithm Upgrades

{{< coming-soon >}}
A series of new capabilities to offer a more seamless algorithm upgrade for passkeys is currently being designed for the WebAuthn API.
This section will be updated when these new capabilities start rolling out in the ecosystem, expected late first quarter or early second quarter 2027.
{{< /coming-soon >}}

## Passkey Refresh

> [!WARNING]
> **This guidance covers passkeys used for account sign-in only.**
> Passkeys used for other purposes require additional considerations that aren't covered here.

A passkey refresh replaces a user's "legacy" passkey with a new one that uses a stronger algorithm.
The user never has to delete anything or manage two passkeys for the same account in their credential manager or security key.
For the user, it's usually one extra prompt during sign-in.

It's built entirely from existing WebAuthn features: it doesn't need any new browser or platform APIs, and works today wherever a credential manager or authenticator supports the target algorithms.

> [!INFO]
> **A passkey refresh flow is opportunistic, not perfect.**
> It only reaches users when they sign in, only succeeds where the credential manager or security key already supports the new algorithms, and can't always tell ahead of time whether it will.
> Some passkeys will stay on the legacy algorithm for a long time.
> There are also [known issues on Apple platforms](#apple-platforms) that currently prevent the refresh from working in some cases.
> Review the [Caveats](#caveats) closely before deploying it.

### How It Works

The refresh relies on how credential managers and security keys store passkeys.
They hold at most one passkey per **RP ID and user handle** (`user.id`).
When a credential manager gets a registration request for an RP ID and user handle it already has a passkey for, it **overwrites** that passkey with the new one, unless that passkey's credential ID is in the request's `excludeCredentials`, in which case it refuses the request [[Spec Reference](https://www.w3.org/TR/webauthn-3/#sctn-op-make-cred)].

A passkey refresh makes a registration request that:

- uses the **same `user.id`** (user handle) as the account's existing passkey, byte for byte, so the new passkey overwrites the old one
- offers **only the new algorithms** in `pubKeyCredParams`
- lists the account's **other passkeys in `excludeCredentials`, but never the one being refreshed**, so the credential manager or security key holding the old passkey accepts the request, and any other one holding a passkey for this account refuses it (see [Why Exclude the Other Passkeys](#why-exclude-the-other-passkeys))
- sets **`hints`** and **`authenticatorSelection.authenticatorAttachment`** to match how the user just reached the old passkey, so the browser and/or platform sends them back to the same credential manager, phone, or security key (see [Choose Hints and Attachment](#choose-hints-and-attachment))

The Relying Party then saves the new passkey, deletes the old one, and finishes the sign-in.

#### Why Exclude the Other Passkeys

A user can have passkeys for the same account in more than one credential manager or security key, and they all share the account's `user.id`.
The user picks where the new passkey is created, and `hints` and `authenticatorAttachment` only steer that choice.
If the user picks a different credential manager that also holds a passkey for this account, and that passkey isn't excluded, the credential manager quietly **overwrites that other passkey** instead of the one being refreshed.
The RP then deletes the old passkey, as the refresh expects.
The account ends up with:

- the old passkey deleted from the RP, but still in the original credential manager, which can no longer sign in with it
- a stored record for the other passkey that no longer exists anywhere, because its credential manager replaced it

Neither the user nor the RP gets an error, and the user finds out only when one of those passkeys fails to sign in.

Listing the account's other passkeys in `excludeCredentials` prevents this: a credential manager or security key that holds one of them refuses the request instead of overwriting it.
Never list the passkey being refreshed.
Its credential manager would refuse too, and that's the one the refresh needs to reach.

Excluding doesn't stop the user from choosing a credential manager that has no passkey for the account.
That one saves the new passkey without overwriting anything, and the old passkey stays in the original credential manager until a `signalUnknownCredential` call removes it.

### Flow

1. The user signs in with a passkey, as usual.
2. The RP verifies the assertion, then looks up the algorithm of the stored public key.
3. If the passkey uses a legacy algorithm, and its credential manager or security key is known to support the new algorithms (see [Targeting Credential Managers and Security Keys](#targeting)), the RP shows a **refresh interstitial** instead of finishing the sign-in.
4. The user confirms. The RP returns creation options with the same `user.id`, the new algorithms, an `excludeCredentials` list of the account's other passkeys (never the old one), and `hints` and `authenticatorAttachment` derived from the sign-in's attachment and the old passkey's transports.
5. The browser calls `navigator.credentials.create()`. The credential manager creates a new passkey and overwrites the old one.
6. The RP verifies the registration response and checks that the returned algorithm is one it offered.
7. The RP stores the new passkey and deletes the old one in a single transaction, and records the replacement in its audit log.
8. The RP creates a session. The user already signed in with the old passkey in step 1, so they don't need to sign in again.

From this point on, if the old passkey is ever presented (for example from a device that hasn't synced yet, or a second credential manager that also had a copy), the RP doesn't recognize it, so it rejects it and calls `signalUnknownCredential` so that credential manager can remove it.

### Demo

The videos below walk through a passkey refresh on a demo site for a fictional retailer.
In each one, the account starts out with an ES256 passkey.
When the user signs in, the site shows a refresh interstitial instead of signing them in.
The user confirms, and the old passkey is overwritten with a new one that uses a stronger algorithm.
The user then signs in with the new passkey, and the account's passkey list shows the new passkey, with the old one marked as replaced.

#### Credential Manager

The passkey is stored in a credential manager, which overwrites it in place during the refresh.

{{< video src="pdd-refresh-cm.mp4" title="Passkey refresh with a credential manager" autoplay="inview" loop="true" muted="true" controls="false" >}}

#### Security Key

The passkey is stored on a security key.
The refresh request asks for a cross-platform authenticator, so the browser or platform prompts for the security key, which overwrites the old passkey on the key.

{{< video src="pdd-refresh-sk.mp4" title="Passkey refresh with a security key" autoplay="inview" loop="true" muted="true" controls="false" >}}

### Requirements

#### Credential Manager Support

The credential manager or security key must support at least one of the algorithms offered in the refresh.
If it supports none of them, `navigator.credentials.create()` fails with a `NotSupportedError`, and the user is left with their existing passkey.

There's no client capability that reports which algorithms a credential manager supports, so it can't be detected before the request is made.
See [Targeting Credential Managers and Security Keys](#targeting) for how to limit the refresh to credential managers and security keys that are known to work.

#### Relying Party Changes

- Read public key algorithm identifiers from existing stored COSE passkey public keys so legacy passkeys can be found at sign-in.
- **Record the public key algorithm** for every passkey created in this proposed upgrade flow
- **Store the user handle** sent as `user.id` when each passkey was created, as the exact bytes (for example, base64url-encoded). The refresh must send the same bytes back.
- **Store the transports** returned at registration, to build `hints` for the refresh.
- **Keep the sign-in's attachment.** Save the `authenticatorAttachment` from the assertion that started the refresh. It says whether the user reached the passkey on this device or from another device or security key.
- **Store the AAGUID**, if you plan to limit the refresh to known credential managers and security keys.
- **Verify the new algorithms.** Make sure your WebAuthn server library and crypto runtime can verify ES384, ES512 and ML-DSA signatures before turning on the refresh.
- **Size storage for post-quantum keys.** ML-DSA public keys are up to 2.6 KB and signatures up to 4.6 KB, compared to roughly 77 bytes and 72 bytes for ES256. Check database column sizes, request body limits, and any logging of assertions.
- **Log replacements.** Record in your audit log that the old credential ID was replaced by the new one, so support teams can follow what happened.

### Implementation

The examples below use [SimpleWebAuthn](https://simplewebauthn.dev).

#### Detect a Legacy Passkey at Sign-In

After verifying the assertion, check the stored algorithm before creating a session.

```ts
const ES256 = -7;

if (
  passkey.alg === ES256 &&
  credentialManagerSupportsRefresh(passkey.aaguid) &&
  // Skip passkeys whose refresh the user postponed with "Not now" (see Mandatory or Optional).
  !(passkey.refreshSnoozedUntil > Date.now())
) {
  // Don't create a session yet. Remember who signed in and which passkey they used,
  // then show the refresh interstitial.
  await startRefreshCeremony({
    userId: passkey.userId, // The account's key in your database
    webAuthnUserID: passkey.webAuthnUserID, // The user handle the old passkey was created with
    oldCredentialId: passkey.id,
    transports: passkey.transports,
    // From the AuthenticationResponseJSON: "platform", "cross-platform", or undefined.
    attachment: response.authenticatorAttachment,
  });
  return { next: "refresh" };
}

await createSession(passkey.userId);
```

The sign-in that leads here is an ordinary passkey request.
Nothing about it changes for the refresh:

```js
const credential = await navigator.credentials.get({
  publicKey: PublicKeyCredential.parseRequestOptionsFromJSON({
    challenge: "pQ3j1m2Hc7lNfVq0x8Yb4sTzK9aWdE6uRgOiJhLkMnA",
    rpId: "example.com",
    // No allowCredentials: the user picks any of their passkeys for this site.
    userVerification: "required", // Set based on your policy requirements
    timeout: 60000,
  }),
  // For passkey autofill, add: mediation: "conditional"
});
```

#### Generate Refresh Options

> [!WARNING]
> **Use the exact user handle the old passkey was created with.**
> In WebAuthn, `user.id` is the user handle: opaque bytes the RP chose when the passkey was created. It isn't necessarily your database's user ID.
> The credential manager only overwrites the old passkey if the new request's user handle matches it byte for byte.
> If it differs at all, for example because the handle was regenerated, built from the username or email, or encoded differently (such as UTF-8 text instead of decoded base64url), the credential manager saves a second passkey alongside the old one instead of replacing it.
> This is the most common way a refresh goes wrong.
> Read the handle from the stored passkey record, and decode it the same way it was encoded at registration.

```ts
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";

// See Algorithm Preference below for the recommended list.
const REFRESH_ALGS = [-50, -49, -48, -36, -35];

// Loaded from the refresh ceremony state saved by startRefreshCeremony() at sign-in.
const refresh = await loadRefreshCeremony();
const user = await getUser(refresh.userId);

const options = await generateRegistrationOptions({
  rpName,
  rpID,
  // The SAME user handle bytes as the old passkey (not your database's user ID),
  // so the credential manager overwrites it.
  userID: isoBase64URL.toBuffer(refresh.webAuthnUserID),
  userName: user.email,
  userDisplayName: user.name,
  supportedAlgorithmIDs: REFRESH_ALGS,
  // The account's OTHER passkeys, so a different credential manager that holds
  // one refuses instead of overwriting it. Never include the old passkey: its
  // credential manager would refuse the request.
  excludeCredentials: (await getPasskeys(refresh.userId))
    .filter((p) => p.id !== refresh.oldCredentialId)
    .map((p) => ({ id: p.id, transports: p.transports })),
  authenticatorSelection: {
    residentKey: "required",
    userVerification: "required", // Set based on your policy requirements
  },
});

const target = refreshTarget(refresh.attachment, refresh.transports);
if (target.hints.length) options.hints = target.hints;
// Unlike hints, the attachment also works in browsers without hints support.
if (target.attachment)
  options.authenticatorSelection.authenticatorAttachment = target.attachment;
```

#### Choose Hints and Attachment

`hints` and `authenticatorAttachment` steer the browser and/or platform back to the authenticator the user just signed in with.
Base them on the sign-in assertion's `authenticatorAttachment` when the browser reports one, and fall back to the old passkey's stored transports.

The assertion's attachment is more precise, because transports only say how an authenticator _can_ be reached, not how it _was_ reached.
For example, a passkey created on a phone usually has the transports `["internal", "hybrid"]`.
If the user signed in to a laptop using Cross-Device Authentication with that phone, transports alone would hint `client-device` and send the user to a credential manager on the laptop, which would save a second passkey instead of overwriting the one on the phone.
The assertion's attachment is `cross-platform`, so the refresh hints `hybrid` instead.

<!-- markdownlint-disable no-inline-html -->

| Sign-in `authenticatorAttachment` | Refresh `authenticatorAttachment`                               | Refresh `hints`                                                                                                                                                                        |
| --------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform`                        | `platform`                                                      | `client-device`                                                                                                                                                                        |
| `cross-platform`                  | `cross-platform`                                                | `security-key` if the old passkey's transports include `usb`, `nfc`, `ble` or `smart-card`<br><br> `hybrid` if they include `hybrid`                                                   |
| Not reported                      | Not set, unless a hint is `security-key`, then `cross-platform` | `client-device` if the old passkey's transports include `internal`<br><br> `security-key` if they include `usb`, `nfc`, `ble` or `smart-card`<br><br>`hybrid` if they include `hybrid` |

<!-- markdownlint-enable no-inline-html -->

```ts
type RefreshTarget = {
  hints: PublicKeyCredentialHint[];
  attachment?: AuthenticatorAttachment;
};

// attachment: the authenticatorAttachment of the sign-in assertion, if the browser reported one.
// transports: the old passkey's transports, stored at registration.
function refreshTarget(
  attachment: AuthenticatorAttachment | undefined,
  transports: string[],
): RefreshTarget {
  // The user signed in with a credential manager on this device.
  if (attachment === "platform") {
    return { hints: ["client-device"], attachment: "platform" };
  }

  const hints: PublicKeyCredentialHint[] = [];
  for (const t of transports) {
    let hint: PublicKeyCredentialHint | undefined;

    if (t === "internal") {
      // Skip if the user signed in from another device or a security key.
      if (attachment !== "cross-platform") hint = "client-device";
    } else if (t === "hybrid") {
      hint = "hybrid";
    } else if (["usb", "nfc", "ble", "smart-card"].includes(t)) {
      hint = "security-key";
    }

    if (hint && !hints.includes(hint)) hints.push(hint);
  }

  // Security keys are cross-platform authenticators.
  if (attachment === "cross-platform" || hints.includes("security-key")) {
    return { hints, attachment: "cross-platform" };
  }
  return { hints };
}
```

> [!NOTE]
> The assertion's `authenticatorAttachment` is reported by the browser and isn't signed.
> That's fine here: `hints` and `authenticatorAttachment` only shape the browser and/or platform UI, and the RP still verifies the registration response.

<!-- -->

> [!TIP]
> If you're using SimpleWebAuthn, you can pass `preferredAuthenticatorType` to `generateRegistrationOptions()` instead of setting `hints` and `authenticatorAttachment` by hand.
> It sets both for you: `"securityKey"` sets the `security-key` hint and a `cross-platform` attachment, `"localDevice"` sets `client-device` and `platform`, and `"remoteDevice"` sets `hybrid` and `cross-platform`.
> It takes a single value, so choose it from the table above: `"localDevice"` for a `platform` sign-in, `"securityKey"` when the transports include `usb`, `nfc`, `ble` or `smart-card`, and `"remoteDevice"` for a `cross-platform` sign-in over `hybrid`.

Put together, the browser makes this request.
In this example, the user signed in with a `platform` attachment:

```js
const credential = await navigator.credentials.create({
  publicKey: PublicKeyCredential.parseCreationOptionsFromJSON({
    challenge: "Zr8vYq2N1xKcT5mWb0LhJ3sAeU7gDfPiO4nRkV6tQyE",
    rp: { id: "example.com", name: "Example" },
    user: {
      // The SAME user handle as the old passkey, so the credential manager overwrites it.
      id: "Qm9vLXVzZXItaGFuZGxlLTEyMzQ1Ng",
      name: "alex@example.com",
      displayName: "Alex Müller",
    },
    // Only the new algorithms, in order of preference. No ES256 (-7).
    pubKeyCredParams: [
      { type: "public-key", alg: -50 }, // ML-DSA-87
      { type: "public-key", alg: -49 }, // ML-DSA-65
      { type: "public-key", alg: -48 }, // ML-DSA-44
      { type: "public-key", alg: -36 }, // ES512
      { type: "public-key", alg: -35 }, // ES384
    ],
    // The account's other passkeys, never the one being refreshed.
    excludeCredentials: [
      { type: "public-key", id: "c2Vjb25kLXBhc3NrZXktaWQtNzg5MA", transports: ["usb"] },
    ],
    authenticatorSelection: {
      residentKey: "required",
      requireResidentKey: true,
      userVerification: "required", // Set based on your policy requirements
      // From the sign-in assertion's attachment.
      authenticatorAttachment: "platform",
    },
    // A platform sign-in means a credential manager on this device.
    hints: ["client-device"],
    attestation: "none",
    extensions: { credProps: true },
    timeout: 60000,
  }),
});
```

#### Verify and Store the New Passkey

Store the new passkey and delete the old one in a single transaction, so the account is never left with both or neither.
Then finish the sign-in: the user already signed in with the old passkey when the refresh started, so there's no need to ask them to sign in again.

```ts
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import {
  cose,
  decodeCredentialPublicKey,
} from "@simplewebauthn/server/helpers";

// Loaded from the refresh ceremony state saved by startRefreshCeremony() at sign-in.
const refresh = await loadRefreshCeremony();

const verification = await verifyRegistrationResponse({
  response,
  expectedChallenge,
  expectedOrigin,
  expectedRPID: rpID,
  supportedAlgorithmIDs: REFRESH_ALGS,
  // Set based on your policy requirements, to match userVerification in the options.
  // SimpleWebAuthn defaults to true, which rejects responses without user verification.
  // If your options use "preferred", set this to false.
  requireUserVerification: true,
});
if (!verification.verified) throw new Error("Refresh failed");

const { credential } = verification.registrationInfo;
const alg = decodeCredentialPublicKey(credential.publicKey).get(
  cose.COSEKEYS.alg,
);
if (!REFRESH_ALGS.includes(alg)) throw new Error("Unexpected algorithm");

// Save the new passkey, delete the old one, and record the replacement, all at once.
await db.batch([
  insertPasskey(refresh.userId, credential, alg, {
    // Always use the same user handle for all passkeys for a given user account
    webAuthnUserID: refresh.webAuthnUserID,
    // The new passkey always has a new credential ID. Like any registration, reject a
    // credential ID that's already registered (including the old passkey's).
  }),
  deletePasskey(refresh.oldCredentialId),
  logAuditEvent(refresh.userId, "passkey_replaced", {
    oldCredentialId: refresh.oldCredentialId,
    newCredentialId: credential.id,
  }),
]);

// The user already signed in with the old passkey at the start of the refresh.
await createSession(refresh.userId);
```

#### Reject the Old Passkey

If the old passkey is presented later, the RP no longer recognizes it.
Reject it like any unknown credential, and tell the credential manager it's no longer valid.

```ts
// Server returns { unknownCredential: true, credentialId, rpId } for unrecognized credential IDs.
if (result.unknownCredential) {
  await PublicKeyCredential.signalUnknownCredential?.({
    rpId: result.rpId,
    credentialId: result.credentialId,
  });
}
```

### User Experience

The refresh happens in the middle of a sign-in, so users need to understand that **nothing is wrong** with their account.

- **Explain it briefly.** For example: _"Time for a quick passkey refresh. Nothing is wrong with your account. Renewing your passkey from time to time helps keep your account safe."_
- **Tell users what they'll see next.** Use the AAGUID of the passkey they just used and the hints you chose for the refresh. For example:
  - Transport `internal` and the Google Password Manager AAGUID: _"Save your passkey in **Google Password Manager** when prompted on the next screen."_
  - Transport `usb` or `nfc` and a YubiKey AAGUID: _"Connect your **YubiKey** and select **Security Key** on the next screen."_
- **Name the credential manager** automatically using [FIDO Convenience MDS](https://fidoalliance.org/metadata/).
- **Confirm success.** After the refresh, tell the user it worked (for example, _"Your passkey has been refreshed"_), then continue to where they were going.
- **Reflect a change in passkey management.** If you show metadata such as "Created On" or "Last Used" with passkeys in account settings, consider updating the "Created On" value or adding a new "Refreshed On" element.

### Options

#### Mandatory or Optional

- **Mandatory:** no session is created until the refresh succeeds.
  This moves users quickly, but a user whose refresh fails can't sign in.
  Offer a way to continue if the request fails with `NotSupportedError`, even when limiting the refresh to known credential managers and security keys (see [Caveats](#caveats)).
- **Optional:** the user can choose **Not now** and continue signing in.
  The refresh is offered again on a later sign-in.

Unless you have strict requirements to force a refresh, offer the user a way to skip it, and set a **hold down period** so it doesn't come up every time they sign in.
A good balance is to require one attempt:

1. Show only the refresh button at first.
2. If the attempt fails or is cancelled, for example because the credential manager or security key doesn't support the new algorithms yet, show **Not now**.
3. When the user chooses **Not now**, create the session and record a hold down on the passkey, such as 7 days.
   Don't offer the refresh for that passkey again until the hold down ends.

This reduces repeated prompts for users whose credential manager or security key doesn't support the new algorithms yet.
Enforce the rule on the server: accept **Not now** only once refresh options were issued for that sign-in.

```ts
const HOLDDOWN_MS = 7 * 24 * 60 * 60 * 1000;

// POST /refresh/skip
const refresh = await getRefreshCeremony();
if (!refresh?.optionsIssued) {
  return { error: "Try refreshing your passkey first." };
}
await setRefreshSnoozedUntil(refresh.oldCredentialId, Date.now() + HOLDDOWN_MS);
await createSession(refresh.userId);
```

#### Targeting Credential Managers and Security Keys {#targeting}

Because a refresh fails on credential managers and security keys that don't support the new algorithms, it's recommended to only refresh passkeys whose **AAGUID** is on a list of credential managers and security keys known to support them.

- **All legacy passkeys:** every `ES256` passkey is refreshed.
  Simplest, but only suitable once support is widespread, or when the refresh is optional.
  **This is NOT recommended today**.
- **AAGUID list:** only `ES256` passkeys from listed credential managers and security keys are refreshed; everyone else signs in normally.
  Add credential managers to the list as they ship support.

The list of AAGUIDs can come from:

- **FIDO Metadata Service (MDS):** each entry in the [FIDO Metadata Service](https://fidoalliance.org/metadata/) has a `metadataStatement` with an `authenticationAlgorithms` array.
  It lists the signature algorithms the authenticator supports, using names from the FIDO Registry of Predefined Values (for example, `secp384r1_ecdsa_sha384_raw` and `secp521r1_ecdsa_sha512_raw`).
  Entries are keyed by AAGUID, so the RP can build its list from the entries whose `authenticationAlgorithms` include at least one of the algorithms offered in the refresh.
  This works for ES384 and ES512 today, but **not yet for ML-DSA**: MDS doesn't contain ML-DSA algorithm values yet, so an ML-DSA list can't be built from `authenticationAlgorithms` (see [Caveats](#caveats)).
  Re-fetch the MDS BLOB periodically to pick up new entries.
  MDS mostly covers certified authenticators, such as security keys, and many software credential managers aren't listed.
- **Vendor announcements and testing:** for credential managers that aren't in MDS, add their AAGUIDs once support is confirmed, for example from release notes or your own testing.

> [!NOTE]
> An AAGUID identifies a credential manager, not a specific version of it.
> Being on the list doesn't guarantee that the user's installed version supports the new algorithms. See [Caveats](#caveats).

#### Algorithm Preference

List algorithms in `pubKeyCredParams` in order of preference.
The credential manager picks the first one it supports.
The recommended preference list is:

```ts
const REFRESH_ALGS = [
  -50, // ML-DSA-87: strongest post-quantum option
  -49, // ML-DSA-65
  -48, // ML-DSA-44: smallest post-quantum keys and signatures
  -36, // ES512 (ECDSA P-521): classical fallback
  -35, // ES384 (ECDSA P-384): classical fallback
  // Never include ES256 (-7): the user would end up with the same algorithm as before.
];
```

> [!WARNING]
> **Only include algorithms your backend can verify.**
> Remove any algorithm your WebAuthn server library or crypto runtime doesn't support, even if it's higher in the list above.
> A credential manager saves the new passkey, overwriting the old one, before it returns the response, so if the credential manager picks an algorithm the RP can't verify, the old passkey is already gone by the time the RP rejects the new one.
> It's still registered at the RP, but the user no longer has it, so they're effectively locked out of passkey sign-in for that account and have to fall back to account recovery.

Including both `ES512` and `ES384` lets credential managers that support only one of the two still take part.

Leaving out ES256 also avoids a Safari issue with security keys, where offering ES256 at all results in an ES256 passkey (see [Apple Platforms](#apple-platforms)).

#### Delayed Retirement (Advanced) {#delayed-retirement}

Most RPs should delete the old passkey as soon as the registration is verified, as described above.
RPs that want more assurance before the old passkey stops working can keep it valid for a while instead:

- **Confirm sign-in:** right after the refresh, ask the user to sign in with the new passkey, using an `allowCredentials` list containing only the new passkey, and retire the old one when the new one is first used.
- **Grace period:** keep the old passkey valid for a set time, or a set number of sign-ins, after the new one is first used, so devices that were offline during the refresh have time to sync the new passkey.

Both need extra state: a status for each passkey (such as `enabled` or `disabled`) and a link from the new passkey to the one it replaces.
They also add a step or a delay to the refresh, so only use them if your RP needs them.

#### Where to Offer the Refresh

- **During sign-in:** an interstitial after the assertion is verified, as described above.
  This reaches users with the least effort on their part.
  This is the recommended approach.
- **From passkey management:** a **Refresh** button next to each legacy passkey in account settings.
  This can be useful for users who want to upgrade on their own, but it may be confusing for some users **so this approach is not recommended at this time**.

#### Cleaning Up the Old Passkey

- **Delete it right away:** delete the old passkey in the same transaction that stores the new one (see [Verify and Store the New Passkey](#verify-and-store-the-new-passkey)).
- **Keep the history in an audit log:** record that the old credential ID was replaced by the new one. This helps support teams understand what happened, without keeping the old passkey on the account.
- **Signal the credential manager:** call `signalUnknownCredential` whenever the old passkey is presented. After the refresh, the RP can also call `signalAllAcceptedCredentials` with the account's current passkeys so credential managers can remove any leftover copies.
  If the user saved the new passkey in a different credential manager, this also removes the old passkey from the original one. That's expected: the user has a working passkey in the credential manager they chose.
  With [delayed retirement](#delayed-retirement), wait until the old passkey is retired before calling it.

### Caveats

- **The user may save the new passkey somewhere else.** If the user picks a different credential manager in the browser or operating system's dialog, the new passkey is created there and the old passkey stays in the original credential manager, where it no longer works.
- **The credential ID changes.** Anything keyed on the credential ID, such as audit logs or device records, needs to follow the replacement.
  Record the replacement in your audit log (e.g., "replaced by").
- **Devices that haven't synced yet.** A synced credential manager may still offer the old passkey on a device that was offline during the refresh, until that device syncs.
  The RP rejects it there and calls `signalUnknownCredential`, and the user can sign in once the new passkey arrives.
  RPs that want to avoid this can use [delayed retirement](#delayed-retirement).
- **Credential managers update on their own schedule.** Credential managers are software: apps, browser extensions, or parts of an operating system, and users update them at different times.
  Support for new algorithms ships in a specific version, and may roll out gradually or reach some platforms before others.
- **The AAGUID usually doesn't change.** A credential manager typically keeps the same AAGUID across versions, and often across platforms.
  An AAGUID list (or MDS entry) can't tell whether the copy the user has installed supports the new algorithms.
  Expect some `NotSupportedError` failures even for listed credential managers, and let the user continue and try again on a later sign-in.
- **One passkey at a time.** Each passkey on an account is refreshed separately, when the user next signs in with it.
- **No ML-DSA in FIDO MDS yet.** The FIDO Metadata Service doesn't contain ML-DSA algorithm values yet, so `authenticationAlgorithms` can't show which authenticators support ML-DSA.
  Until it does, build the ML-DSA part of an AAGUID list from vendor announcements and your own testing.
- **Security keys.** Many security keys don't support ML-DSA, ES512 or ES384 yet, and some have limited storage for passkeys.
  Refreshing a device-bound passkey also requires the user to have the security key with them.
- **Failure handling.** `NotSupportedError` means the credential manager doesn't support any of the offered algorithms. `NotAllowedError` usually means the user canceled. In both cases, the old passkey is unchanged and still works, so let the user try again later.
- **Native apps.** The same approach works with platform APIs (Android's Credential Manager API and Apple's Authentication Services APIs), as long as the request uses the same user handle and new algorithms.
  On Apple platforms, see [Apple Platforms](#apple-platforms) below.

#### Apple Platforms

There are currently two known issues on Apple platforms that affect the passkey refresh.
Apple is aware of both, and this page will be updated as things change.

- **Safari picks ES256 for security keys whenever it's offered.**
  A security key reports which algorithms it supports, but Safari (WebKit) doesn't read that list.
  If a request offers ES256 alongside a stronger algorithm (for example, ML-DSA-44 then ES256), Safari asks the key for ES256 only, and the user gets an ES256 passkey even when the key supports the RP's first choice.
  This is another reason to [never include ES256 in a refresh request](#algorithm-preference).
  Leave it out, and the refresh works as expected with security keys in Safari.
  Apple is working on a fix.
- **Credential managers can only create ES256 passkeys on Apple platforms.**
  The native API that credential managers use on Apple platforms only allows ES256.
  Even a credential manager that supports stronger algorithms elsewhere can't use them there, in any browser or app that goes through the native API.
  Fixing this requires an OS update.
  This only affects **creating** passkeys.
  Passkeys created with stronger algorithms on other platforms still work for sign-in through the native API on Apple platforms.

Due to the second issue, RPs may want to skip the refresh flow when the browser is a non-Chromium browser on macOS (e.g., Firefox, Safari).
Base this on the browser running the refresh, not on whether the user has an Apple device: a passkey refreshed on another platform keeps working when the user signs in on their Apple devices.

Skipped users keep signing in with their existing passkeys as usual, and can be offered the refresh on a later sign-in from another browser, or once fixes ship.

## Additional Information

- [Credential Manager Algorithm Support](/docs/reference/credential-managers/alg-support/): A continually updated list of algorithm support in credential managers and security keys
