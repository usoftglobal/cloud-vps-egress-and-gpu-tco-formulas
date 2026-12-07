import {
  calculateEgressComparison,
  calculateObjectStorageComparison,
  calculatePostgresComparison,
  compareGpuOffers,
  rankDomainRegistrars,
  rankVpsProvidersForWorkload,
} from "../src/index.ts";

console.log("=== 1. True Monthly VPS TCO (2x 4 vCPU / 16 GB, 200 GB NVMe/node, 10 TB egress, IPv4) ===");
const vpsRanking = rankVpsProvidersForWorkload({
  nodeCount: 2,
  storageGbPerNode: 200,
  totalEgressTb: 10,
  regionProfile: "us-eu",
  billingTerm: "on-demand",
  includeIpv4: true,
});
console.table(
  vpsRanking.map((r) => ({
    provider: r.providerName,
    sku: r.sku,
    computeUsd: r.computeUsd,
    storageUsd: r.extraStorageUsd,
    egressUsd: r.egressUsd,
    ipv4Usd: r.ipv4Usd,
    totalMonthlyUsd: r.totalMonthlyUsd,
    egressSharePct: `${r.egressShareOfBillPct}%`,
  }))
);

console.log("\n=== 2. Standalone Cloud Bandwidth Egress (25 TB/mo, US/EU vs APAC) ===");
const egressUs = calculateEgressComparison(25, false);
console.table(
  egressUs.map((r) => ({
    provider: r.name,
    freeGb: r.freeAllowanceGb,
    ratePerGbUsd: r.activeRatePerGbUsd,
    monthlyUsd: r.monthlyUsd,
    annualUsd: r.annualUsd,
  }))
);

console.log("\n=== 3. GPU Utilization Comparator (4x NVIDIA H100 80GB @ 60% Monthly Utilization) ===");
const h100 = compareGpuOffers("H100", {
  gpuCount: 4,
  utilizationPct: 60,
  attachedStorageGb: 1000,
});
console.table(
  h100.map((r) => ({
    provider: r.offer.providerName,
    hourlyClusterUsd: r.onDemandHourlyClusterUsd,
    onDemandMonthlyUsd: r.totalOnDemandMonthlyUsd,
    reserved1YrMonthlyUsd: r.totalReservedMonthlyUsd,
    recommendation: r.recommendedCommit,
    breakEvenUtilPct: `${r.breakEvenUtilizationPct}%`,
  }))
);

console.log("\n=== 4. Managed Postgres TCO (4 vCPU, 200 GB storage, 1 TB egress, 300 active hrs/mo) ===");
const pgRows = calculatePostgresComparison({
  vcpu: 4,
  storageGb: 200,
  egressGb: 1000,
  highAvailability: false,
  activeHoursPerMonth: 300,
});
console.table(
  pgRows.map((r) => ({
    provider: r.name,
    computeUsd: r.computeUsd,
    storageUsd: r.storageUsd,
    egressUsd: r.egressUsd,
    monthlyUsd: r.monthlyUsd,
  }))
);

console.log("\n=== 5. Object Storage TCO (5 TB stored, 20 TB egress, 10M GETs, 1M PUTs) ===");
const storageRows = calculateObjectStorageComparison({
  storageTb: 5,
  egressTb: 20,
  monthlyGetsMillions: 10,
  monthlyPutsMillions: 1,
});
console.table(
  storageRows.map((r) => ({
    provider: r.name,
    storageUsd: r.storageUsd,
    egressUsd: r.egressUsd,
    opsUsd: r.opsUsd,
    monthlyUsd: r.monthlyUsd,
  }))
);

console.log("\n=== 6. 5-Year .com Domain Renewal TCO (10-Domain Portfolio) ===");
const domainRows = rankDomainRegistrars({
  tld: ".com",
  years: 5,
  mode: "new",
  domainCount: 10,
});
console.table(
  domainRows.map((r) => ({
    registrar: r.registrarName,
    year1Usd: r.year1Usd,
    renewalUsd: r.renewalUsd,
    renewalJumpPct: `${r.renewalJumpPct}%`,
    fiveYearTotalUsd: r.totalUsd,
    savingsVsMaxUsd: r.savingsVsMaxUsd,
  }))
);
