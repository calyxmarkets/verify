#!/usr/bin/env node
/**
 * Checks the Calyx deployment on Robinhood Chain (4663) against its source: Shield, Private Perps and Privacy Baskets.
 *
 *   1. Build the contracts:   git clone https://github.com/calyxmarkets/contracts && cd contracts && npm ci && forge build
 *   2. Run this check:        node verify.mjs --out ../contracts/out [--rpc <url>]
 *
 * For every contract it fetches the runtime bytecode from the chain and compares it byte for byte with the build output.
 * Immutable values (addresses set in the constructor) are the only bytes masked, and only at the positions the compiler
 * reports for them. Then it reads those immutables and the pool's links from the chain and checks they point at each other.
 * No dependencies: Node 18 or newer.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const dep = JSON.parse(readFileSync(resolve(here, "deployment-4663.json"), "utf8"));
const out = resolve(arg("--out", resolve(here, "../contracts/out")));
const rpc = arg("--rpc", process.env.RPC_URL ?? dep.rpc);

let id = 0;
async function call(method, params, tries = 5) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(rpc, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }) });
      const j = await r.json();
      if (j.error) throw new Error(j.error.message);
      return j.result;
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((s) => setTimeout(s, 800 * i));
    }
  }
}
const read = async (to, selector) => call("eth_call", [{ to, data: selector }, "latest"]);
const asAddr = (word) => "0x" + word.slice(-40).toLowerCase();
const lc = (a) => a.toLowerCase();

let failed = 0;
const ok = (msg) => console.log(`  ✓ ${msg}`);
const bad = (msg) => { failed++; console.log(`  ✗ ${msg}`); };

if (!existsSync(out)) { console.error(`No build output at ${out}. Run "forge build" in the contracts repo first, or pass --out.`); process.exit(2); }
const chainId = parseInt(await call("eth_chainId", []), 16);
if (chainId !== dep.chainId) { console.error(`RPC is chain ${chainId}, expected ${dep.chainId}.`); process.exit(2); }
console.log(`Calyx on chain ${chainId}\n\nBytecode`);

const groups = [["Shield", dep.contracts], ["Private Perps", dep.privatePerps ?? {}], ["Privacy Baskets", dep.privacyBaskets ?? {}]];
for (const [group, list] of groups) {
console.log(`  ${group}`);
for (const [name, c] of Object.entries(list)) {
  const art = JSON.parse(readFileSync(resolve(out, c.artifact), "utf8"));
  const built = art.deployedBytecode.object.replace(/^0x/, "").toLowerCase();
  const chain = (await call("eth_getCode", [c.address, "latest"])).replace(/^0x/, "").toLowerCase();
  if (!chain.length) { bad(`${name} ${c.address}: no code on chain`); continue; }
  if (chain.length !== built.length) { bad(`${name}: ${chain.length / 2} bytes on chain, ${built.length / 2} bytes built`); continue; }
  const a = chain.split(""), b = built.split("");
  let masked = 0;
  for (const refs of Object.values(art.deployedBytecode.immutableReferences ?? {})) {
    for (const { start, length } of refs) {
      for (let i = start * 2; i < (start + length) * 2; i++) { a[i] = "0"; b[i] = "0"; }
      masked += length;
    }
  }
  if (a.join("") === b.join("")) ok(`${name} ${c.address}: ${chain.length / 2} bytes match${masked ? ` (${masked} immutable bytes masked)` : ""}`);
  else bad(`${name} ${c.address}: bytecode differs from the build`);
}
}

console.log("\nLinks");
const P = dep.contracts.CalyxShieldPool.address, X = dep.contracts.CalyxShieldExecutor.address;
const expect = async (label, to, sel, want) => {
  const got = asAddr(await read(to, sel));
  got === lc(want) ? ok(`${label} = ${want}`) : bad(`${label} is ${got}, expected ${want}`);
};
await expect("pool.executor()", P, "0xc34c08e5", X);
await expect("pool.verifier()", P, "0x2b7ac3f3", dep.contracts.JoinSplitVerifier.address);
await expect("pool.hasher2()", P, "0x0e821b75", dep.contracts.PoseidonT3.address);
await expect("pool.hasher3()", P, "0x6afdf048", dep.contracts.PoseidonT4.address);
await expect("pool.weth()", P, "0x3fc8cef3", dep.external.WETH);
await expect("pool.treasury()", P, "0x61d027b3", dep.external.Treasury);
await expect("executor.pool()", X, "0x16f0115b", P);
await expect("executor.weth()", X, "0x3fc8cef3", dep.external.WETH);
const fee = parseInt(await read(P, "0xbf333f2c"), 16);
fee === 10 ? ok("pool.FEE_BPS() = 10 (0.10 %)") : bad(`pool.FEE_BPS() is ${fee}, expected 10`);
const pairs = parseInt(await read(P, "0x173fd1db"), 16);
pairs >= 1 ? ok(`pool.pairCount() = ${pairs}`) : bad("no pair listed");

if (dep.privatePerps) {
  const pp = dep.privatePerps, roles = dep.privatePerpsRoles, Q = pp.CalyxPrivatePerps.address;
  await expect("perps.batchVerifier()", Q, "0x8e1012d5", pp.PerpBatchVerifier.address);
  await expect("perps.closeVerifier()", Q, "0xb959a020", pp.PerpCloseVerifier.address);
  await expect("perps.joinSplitVerifier()", Q, "0x5513ad03", dep.contracts.JoinSplitVerifier.address);
  await expect("perps.hasher2()", Q, "0x0e821b75", dep.contracts.PoseidonT3.address);
  await expect("perps.hasher3()", Q, "0x6afdf048", dep.contracts.PoseidonT4.address);
  await expect("perps.usdg()", Q, "0xf5b91b7b", dep.external.USDG);
  await expect("perps.admin()", Q, "0xf851a440", roles.admin);
  await expect("perps.operator()", Q, "0x570ca735", roles.operator);
  const markets = parseInt(await read(Q, "0xec979082"), 16);
  markets >= roles.markets ? ok(`perps.marketCount() = ${markets}`) : bad(`perps.marketCount() is ${markets}, expected ${roles.markets}`);
  for (const v of ["PerpBatchVerifier", "PerpCloseVerifier"]) {
    const dev = parseInt(await read(pp[v].address, "0xdd7afd63"), 16);
    dev === 0 ? ok(`${v}.DEVELOPMENT_KEY() = false (ceremony key)`) : bad(`${v} carries a development key`);
  }
}

if (dep.privacyBaskets) {
  const pb = dep.privacyBaskets, V = pb.PrivacyVault.address;
  await expect("vault.verifier()", V, "0x2b7ac3f3", pb.SpendPlonkVerifier.address);
  await expect("vault.hasher2()", V, "0x0e821b75", dep.contracts.PoseidonT3.address);
  await expect("vault.hasher3()", V, "0x6afdf048", dep.contracts.PoseidonT4.address);
  await expect("vault.factory()", V, "0xc45a0155", pb.PrivacyBasketFactory.address);
  await expect("vault.feeSink()", V, "0x4b38474d", pb.CalyxFeeSink.address);
  await expect("vault.admin()", V, "0xf851a440", pb.PublicBasketCreator.address);
  const baskets = Object.keys(pb).filter((k) => k.startsWith("Basket ")).length;
  const count = parseInt(await read(V, "0x4dab0576"), 16);
  count >= baskets ? ok(`vault.basketCount() = ${count}`) : bad(`vault.basketCount() is ${count}, expected ${baskets}`);
}

console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed: the chain runs exactly this source.");
process.exit(failed ? 1 : 0);
