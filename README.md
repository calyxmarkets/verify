<div align="center">

# Calyx · verify

**Prove that Robinhood Chain runs exactly the Calyx source: Shield, Private Perps and Privacy Baskets, 19 contracts. One script, no dependencies.**

[calyx.markets](https://calyx.markets) · [contracts](https://github.com/calyxmarkets/contracts)

</div>

---

```bash
git clone https://github.com/calyxmarkets/contracts && cd contracts && npm ci && forge build && cd ..
git clone https://github.com/calyxmarkets/verify && node verify/verify.mjs --out contracts/out
```

```
Calyx on chain 4663

Bytecode
  Shield
  ✓ CalyxShieldPool 0xf0017CBE8E6D4D760d3E9D923C4CD36823d9306a: 22142 bytes match (800 immutable bytes masked)
  ✓ CalyxShieldExecutor 0x6597d59ee34C44895669d23eff5189F7317f1664: 3658 bytes match (384 immutable bytes masked)
  ✓ JoinSplitVerifier 0x19C00CBe332Cf5e5e598131910347ab45417d572: 2947 bytes match
  ✓ PoseidonT4 0x9735E268Bc86931848BB9f7B8D8A29B8C708d993: 10528 bytes match
  ✓ PoseidonT3 0x30Bf4ff2a7918BCfBDc9F831f24c1A04356eD448: 7802 bytes match
  Private Perps
  ✓ CalyxPrivatePerps 0x740297941f1efc0c102D62a9beb01576F73D80E6: 22434 bytes match (736 immutable bytes masked)
  ✓ PerpBatchVerifier 0x225f1E3191629d82FdA612a9431e285dAB995A68: 11367 bytes match
  ✓ PerpCloseVerifier 0xbC22520df7049E3A48cC4F8619213f2630922713: 2576 bytes match
  Privacy Baskets
  ✓ PrivacyVault 0x1ABbEE31Ab1BC08E7BaD28D805B826003922B450: 19870 bytes match (1760 immutable bytes masked)
  ✓ PrivacyBasketFactory 0xFda8E993281894D0DF6237C601768e472fd9FA80: 13857 bytes match (192 immutable bytes masked)
  ✓ SpendPlonkVerifier 0xE1730F1d857d13C982Ec7d9d50cBb1700296d3d6: 6496 bytes match
  ✓ CalyxFeeSink 0xfc054cB816Ea53939A66d3213076ea6de776862C: 4140 bytes match (608 immutable bytes masked)
  ✓ PublicBasketCreator 0x1Af1e94aB31A03AfC4513e464EC30D89e9A09bA8: 7582 bytes match (384 immutable bytes masked)
  ✓ Basket CTECH 0x9Fe2305d8FE785a25a0eD9e8166E3E8600eCECCc: 8614 bytes match (512 immutable bytes masked)
  ...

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
2. **Links.** It reads those immutables and the wiring from the chain: Shield's executor, verifier, hashers, WETH,
   treasury, fee and pair; Private Perps' batch, close and JoinSplit verifiers, hashers, USDG, admin, operator, market
   count, and that both perps verifiers carry the ceremony key (`DEVELOPMENT_KEY() = false`); the Privacy Baskets
   vault's verifier, hashers, factory, fee sink, admin (the basket creator) and its basket count.

Options: `--out <path>` (default `../contracts/out`), `--rpc <url>` (default the public Robinhood Chain RPC, or `RPC_URL`).
Exit code `0` when everything passes, `1` otherwise.

MIT licensed.
