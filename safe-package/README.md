# EQ DSP BMW M · 0.0.28 audio-only LAB

Status: **offline / simulated HMI validation only**. The package is published as an experimental LAB with a regular GitHub release label for MGU Store discovery, not a claim that the tile starts on ID7/ID8 hardware. There is deliberately no `mgu-repo.json` advertising it as installable.

The new build does not use the former general-purpose builder. It stages the app UI, fonts and a fixed set of JavaScript modules; the stock SDK is not packaged. In addition to the documented app-specific SDK/HMI startup services, the audio command interface is the standard AudioManager interface, restricted to one audio sink and eleven tone/scene/EQ properties. The adapter rejects other services, instances, methods, events, out-of-range values and non-allowlisted setters. No coding, vehicle diagnostics, gateway access table, other-car systems, native executable, root tool, or installer hook is included. Volume is a read-only raw MainSink value, not a percent. Active BMW group-volume and signal-tone reads are unavailable in this candidate; the ordinary EQ still works in simulation.

MGU Store documents SDK-free OAP releases: https://github.com/robertnisipeanu/mgu-store/blob/main/docs/PUBLISHING.md. UI launch on hardware may require application-specific HMI access supported by that firmware; **do not substitute broad wildcard permissions**. The store/vehicle must grant the required UI and audio access through its supported app mechanism. If it does not, the candidate remains unavailable, not a reason to grant arbitrary access. The original working private repository is unaffected.

## Offline verification

From the repository root:

```sh
python3 safe-package/build.py --lab --out /tmp/eq-candidate
node --test --test-concurrency=1 test/*.test.js safe-package/audio-access.test.js
mkdir -p /tmp/eq-candidate/e2e
tar -xzf /tmp/eq-candidate/getproger_eq_config_lab@0.0.28.tgz -C /tmp/eq-candidate/e2e
mv /tmp/eq-candidate/e2e/package /tmp/eq-candidate/e2e/source
node safe-package/test-package.js /tmp/eq-candidate/e2e
```

The package integration test uses a mock HMI and mock AudioManager; it checks that startup writes nothing, the UI renders, changing the 100 Hz band changes only that band, and Flat restores it. No hardware connection is made. The access-adapter test verifies denial of unsupported services, volume writes, other sinks, other properties and bad ranges.

Use a fresh output directory for each run. For a separate test identity, `python3 safe-package/build.py --lab --out /tmp/eq-candidate` creates `getproger_eq_config_lab@0.0.28.tgz`. The app identity, resource IDs, entry point and configuration are distinct from the installed main app. The mock HMI checks pass for both identities; coexistence on actual hardware is still unverified. A LAB build must not be presented as a production update.

Before any stable or vehicle-ready release: confirm startup/tile and supported app-specific permissions with ID7 and ID8 test units, audio readback and audible response on target equipment, safe uninstall and repeat launch. Do not mark the candidate as production-ready on the basis of simulator tests.

## 0.0.26 LAB recovery candidate — experimental pre-release

The owner reported a grey tile on physical ID8 with the previous release.
The test-only recovery restores the documented SDK lifecycle/HMI declarations
for both UI families and sends process ACTIVE even on a CONFIG_STATE launch.
The app's own AudioManager allowlist, icon, identity and RHMI layout are unchanged.
No proprietary SDK or vehicle diagnostics, profile access or system ACL patch is
included. Test on a parked personal ID8/head unit before any customer deployment.


## 0.0.27 LAB — cold tile and SDK acknowledgement recovery

Four old startup failures are reproducible using the actual shipped package and Node
8.16.2 with SDK-shaped test doubles. The candidate fixes lost cold taps, delayed
ACTIVE acknowledgement, temporary NOT_READY from initialized(), and a read-only
SDK logger. Scope-limited local breadcrumbs in the app-private data directory
distinguish the startup steps without recording vehicle identifiers or audio settings.
The original manifest, permissions and LAB entry-point UUID are preserved.

Rebuild and run `python3 safe-package/verify-cold-start.py --help` for the
offline regression runner (requires Node 8.16.2 x64 and a current Node).
The software matrix does not prove a native MGU21 Hmi8/MainApp launch; test only
while parked. Previous 0.0.26 artifacts are retained for rollback.


## 0.0.28 LAB — assigned ID8 entry point readiness

For an ID8 SDK exposing getEntryPoints, initialize the sole assigned point matching
our packaged UUID, map the screen and acknowledge availability before initialized.
The legacy path remains where this API is absent. Explicit denial, ambiguity and
foreign entry points stay blocked. These are app-local calls; no changes to
provisioning or permissions. No autostart was added.

A strict synthetic launcher, following the public MGU Store entry point contract,
reproduces 0.0.27's disabled tile, then 0.0.28's successful path. The QEMU x86
Open IVI lab verifies actual Weston 1.11 input and compositing with the test
double and exact shipped package. It does not contain genuine BMW MainApp, OAP,
or Hmi8. The previous 0.0.27 LAB is retained for rollback. Parked testing only.
