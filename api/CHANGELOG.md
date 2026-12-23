# Changelog

## [0.15.0](https://github.com/galaxy-io/alchemy/compare/api/v0.14.0...api/v0.15.0) (2026-12-23)


### Features

* **host:** budget sandbox disk per host ([#205](https://github.com/galaxy-io/alchemy/issues/205)) ([1be22ab](https://github.com/galaxy-io/alchemy/commit/1be22ab9fd58977c44456aea54d74cb678d1f13c))
* **sandboxes:** back up disks to the artifacts bucket after every stop ([#203](https://github.com/galaxy-io/alchemy/issues/203)) ([cb50b68](https://github.com/galaxy-io/alchemy/commit/cb50b68eac79a39e7a47dfd74169e2b02a16e3ef))
* **sandboxes:** start a sandbox from its backup when its host is gone ([#204](https://github.com/galaxy-io/alchemy/issues/204)) ([f3becaa](https://github.com/galaxy-io/alchemy/commit/f3becaa719b6266b8e7447fa7b648986395aa52c))

## [0.14.0](https://github.com/galaxy-io/alchemy/compare/api/v0.13.0...api/v0.14.0) (2026-12-22)


### Features

* **api:** annotate RPCs with Latchkey requirements ([#195](https://github.com/galaxy-io/alchemy/issues/195)) ([9520137](https://github.com/galaxy-io/alchemy/commit/95201370f0217b67a97e90df15717ee8a0ef6953))
* **server:** enforce Latchkey access checks ([#197](https://github.com/galaxy-io/alchemy/issues/197)) ([c970bee](https://github.com/galaxy-io/alchemy/commit/c970beeaf3d76d06be37db6e9feb498c55b3e69a))

## [0.13.0](https://github.com/galaxy-io/alchemy/compare/api/v0.12.0...api/v0.13.0) (2026-12-21)


### Features

* **sandboxes:** stop idle sandboxes ([#182](https://github.com/galaxy-io/alchemy/issues/182)) ([b1e468a](https://github.com/galaxy-io/alchemy/commit/b1e468a90e93b3382c70582191b84308cf7c1c8f))
* **server:** allow hosts scale to zero ([#187](https://github.com/galaxy-io/alchemy/issues/187)) ([87ba7a3](https://github.com/galaxy-io/alchemy/commit/87ba7a3afedf9575417ab88f882d02a8e772a55b))

## [0.12.0](https://github.com/galaxy-io/alchemy/compare/api/v0.11.0...api/v0.12.0) (2026-12-18)


### Features

* **sandboxes:** run terminals over one WebSocket ([#174](https://github.com/galaxy-io/alchemy/issues/174)) ([778be00](https://github.com/galaxy-io/alchemy/commit/778be00f3672f60fc076d65090c959bb0006e0d8))
* **server:** log events and serve them with ListEvents ([#170](https://github.com/galaxy-io/alchemy/issues/170)) ([6cec660](https://github.com/galaxy-io/alchemy/commit/6cec660e1bef7c2851604e814562f1dadca0fce3))
* **server:** record host metrics and serve host detail and filters ([#169](https://github.com/galaxy-io/alchemy/issues/169)) ([26eb290](https://github.com/galaxy-io/alchemy/commit/26eb2907a759f436f44208d2db1868cb0828113d))

## [0.11.0](https://github.com/galaxy-io/alchemy/compare/api/v0.10.0...api/v0.11.0) (2026-12-18)


### Features

* **host:** admit on memory and vCPU budgets detected from the cgroup ([#148](https://github.com/galaxy-io/alchemy/issues/148)) ([b3cef06](https://github.com/galaxy-io/alchemy/commit/b3cef062dc05850eab2058149d266bea9f239222))
* **scaling:** scale hosts on their busiest resource ([#150](https://github.com/galaxy-io/alchemy/issues/150)) ([930dab1](https://github.com/galaxy-io/alchemy/commit/930dab138a8210958f3d343d1ef0e27be7a8c968))
* **supervisor:** build drives from layer archives inside the guest ([#163](https://github.com/galaxy-io/alchemy/issues/163)) ([07a28fa](https://github.com/galaxy-io/alchemy/commit/07a28fa455cc79edc15faafe280fefc13cf352ab))


### Bug Fixes

* cap concurrency, request and log sizes; run functions as alchemy ([#154](https://github.com/galaxy-io/alchemy/issues/154)) ([6a29b9d](https://github.com/galaxy-io/alchemy/commit/6a29b9d2c872887a41cea958636b6f80f15e753c))

## [0.10.0](https://github.com/galaxy-io/alchemy/compare/api/v0.9.0...api/v0.10.0) (2026-12-10)


### Features

* **api:** make version optional to run the latest ([#137](https://github.com/galaxy-io/alchemy/issues/137)) ([5df7359](https://github.com/galaxy-io/alchemy/commit/5df7359c529553c4df3950ce1d669b3201d80d52))
* **contract:** let an Arrow function return any number of rows ([#142](https://github.com/galaxy-io/alchemy/issues/142)) ([dfc6115](https://github.com/galaxy-io/alchemy/commit/dfc61150d18d17808d6e00e54aeb26c3e84e602b))
* **sandbox:** record cpu, memory and disk usage as metrics ([#139](https://github.com/galaxy-io/alchemy/issues/139)) ([c1fcb0b](https://github.com/galaxy-io/alchemy/commit/c1fcb0bd29fa3a190f29240707859cb6ae817754))

## [0.9.0](https://github.com/galaxy-io/alchemy/compare/api/v0.8.0...api/v0.9.0) (2026-12-07)


### Features

* **host:** add a sandbox guest mode with a writable disk and exec ([#105](https://github.com/galaxy-io/alchemy/issues/105)) ([c8c9c65](https://github.com/galaxy-io/alchemy/commit/c8c9c65f2b619c0d57f8c0698f14607c78332c43))
* **secrets:** seal secret values to the receiving host ([#124](https://github.com/galaxy-io/alchemy/issues/124)) ([af7968f](https://github.com/galaxy-io/alchemy/commit/af7968f22d4ccd8209842cb02333ac0b916a7b72))

## [0.8.0](https://github.com/galaxy-io/alchemy/compare/api/v0.7.0...api/v0.8.0) (2026-12-02)


### Features

* **sdks:** add the python and typescript sdks ([#95](https://github.com/galaxy-io/alchemy/issues/95)) ([88f39e0](https://github.com/galaxy-io/alchemy/commit/88f39e07e36992c190dfae7ce81c06a5d57e0712))
