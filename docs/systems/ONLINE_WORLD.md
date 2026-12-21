# System 09 — Online Football World

- **Status:** `IN_PROGRESS`
- **Completed Protocol Foundation:** C++20 `engine/network/OnlineProtocol.{hpp,cpp}` (anti-cheat input packet validation, deterministic FNV world checksum, skill/region `Matchmaker` — verified in `make -C engine test`). Live cross-device networked play tests remain pending.
- **Target Architecture (`engine/network/`, Phase 12):** Authoritative server simulation sharing Mulberry32 `DeterministicRng` and `kFixedSimDt = 1/60s`, input validation, lag compensation, reconnection recovery, anti-cheat checks, ranked/casual matchmaking for 1v1, 5v5, and 11v11.
- **Verification Requirement:** Must be tested across separate devices and real network conditions before marking `COMPLETED`.
