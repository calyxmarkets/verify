<div align="center">

# Calyx · verify

**Prove that Robinhood Chain runs exactly the Calyx Shield source. One script, no dependencies.**

[calyx.markets](https://calyx.markets) · [contracts](https://github.com/calyxmarkets/contracts)

</div>

---

```bash
git clone https://github.com/calyxmarkets/contracts && cd contracts && npm ci && forge build && cd ..
git clone https://github.com/calyxmarkets/verify && node verify/verify.mjs --out contracts/out
```

```
Calyx Shield on chain 4663

Bytecode
  ✓ CalyxShieldPool 0xf0017CBE8E6D4D760d3E9D923C4CD36823d9306a: 22142 bytes match (800 immutable bytes masked)
  ✓ CalyxShieldExecutor 0x6597d59ee34C44895669d23eff5189F7317f1664: 3658 bytes match (384 immutable bytes masked)
  ✓ JoinSplitVerifier 0x19C00CBe332Cf5e5e598131910347ab45417d572: 2947 bytes match
  ✓ PoseidonT4 0x9735E268Bc86931848BB9f7B8D8A29B8C708d993: 10528 bytes match
  ✓ PoseidonT3 0x30Bf4ff2a7918BCfBDc9F831f24c1A04356eD448: 7802 bytes match

Links
  ✓ pool.executor() = 0x6597d59ee34C44895669d23eff5189F7317f1664
  ✓ pool.verifier() = 0x19C00CBe332Cf5e5e598131910347ab45417d572
  ...
All checks passed: the chain runs exactly this source.
```

## What it checks

1. **Bytecode.** For every contract in [`deployment-4663.json`](deployment-4663.json) it fetches the runtime code with
   `eth_getCode` and compares it byte for byte with your build. The only masked bytes are immutables (addresses written
   by the constructor), at exactly the offsets the compiler reports in `immutableReferences`.
2. **Links.** It reads those immutables and the pool's wiring from the chain: executor, verifier, both Poseidon hashers,
   WETH, treasury, the 0.10% fee and the listed pair.

Options: `--out <path>` (default `../contracts/out`), `--rpc <url>` (default the public Robinhood Chain RPC, or `RPC_URL`).
Exit code `0` when everything passes, `1` otherwise.

MIT licensed.
