# EQ DSP BMW M 0.0.53 — M Performance

ID7 / ID8, SDK-free source release built on public 0.0.52. New M Performance interface, enlarged controls, back button, adaptive ID8 app-owned width, Stereo and Harman layouts. Optional M Spectrum displays a clearly marked **DEMO** animation if no verified real audio feed is available. Demo is decorative, not music-reactive and never emitted as a measured spectrum. Real Android Auto/CarPlay audio feed, licensed synchronized lyrics and actual instrument-cluster output remain unimplemented; lyrics page and cluster preview are placeholders. Volume display remains read-only. Native .53 launch has not been verified. No changes to the previously confirmed startup chain, DSP interfaces, manifest or permissions. See manifest.json for exact build input/output hashes.

Reproduce: `python3 build.py /path/to/getproger_eq_config@0.0.52.tgz getproger_eq_config@0.0.53.tgz`.
