# cloud-vps-egress-and-gpu-tco-formulas

Zero-dependency TypeScript FinOps formulas for **true cloud VPS TCO** (compute + bandwidth egress overages + static IPv4 surcharges + NVMe block storage), **GPU hourly-to-monthly utilization modeling**, **Managed Postgres**, **S3/R2/B2 object storage egress**, and **5-year domain renewal TCO**.

Powering the live cloud pricing benchmarks and calculators at [CloudBillChart](https://cloudbillchart.com/).

## Why Headline Cloud Compute Prices Mislead FinOps Teams

### 1. The Egress & Static IPv4 Multiplier
Comparing a 4 vCPU / 16 GB node strictly by list compute price hides up to 80% of the monthly invoice on bandwidth-heavy workloads:

```text
billableEgressGb = max(0, (totalEgressTb - includedEgressTbPerNode * nodeCount) * 1000)
egressUsd        = billableEgressGb * effectiveRegionalEgressRatePerGbUsd
ipv4Usd          = includeIpv4 ? ipv4MonthlyUsd * nodeCount : 0
totalMonthlyUsd  = computeUsd + extraStorageUsd + backupsUsd + egressUsd + ipv4Usd + loadBalancerUsd + postgresUsd
```

At **10 TB/month** of outbound transfer across 2 nodes (`US/EU`), hyperscalers like AWS EC2 (`$0.09/GB` after 100 GB free + `$3.65/mo` per public IPv4) add **~$890/mo** in egress and IPv4 surcharges alone, whereas value VPS and developer clouds (Hetzner EU 20 TB included, OVHcloud, Linode, DigitalOcean) keep bandwidth costs near `$0`.

### 2. GPU Hourly-to-Monthly Utilization & Reserved Break-Even
Cloud GPU clusters are billed per GPU-hour (`730 hours/month` for 24×7 availability). Committing to a 1-year reserved contract at discount `d` only beats on-demand if actual cluster utilization exceeds `(1 - d)`:

```text
onDemandMonthlyUsd      = hourlyUsd * gpuCount * activeHoursPerMonth
reserved1YrMonthlyUsd   = hourlyUsd * gpuCount * 730 * (1 - reservedDiscountPct / 100)
breakEvenUtilizationPct = (1 - reservedDiscountPct / 100) * 100
```

### 3. Managed Postgres Serverless Scaling vs. Provisioned HA
Serverless Postgres (e.g., Neon Scale) scales compute proportionally to active hours (`min(1, activeHoursPerMonth / 730)`), whereas provisioned databases (AWS RDS, DigitalOcean, Supabase) bill 100% of provisioned vCPU 24×7 plus High Availability multipliers (`1.4×–2.0×`) and internet egress.

### 4. Object Storage Egress & Free-Allowance Multipliers
Object storage bills combine raw TB-month storage, request operations (Class A PUT/LIST and Class B GET), and outbound transfer:
- **Cloudflare R2**: `$0.015/GB` storage, **`$0/GB` egress** globally.
- **Backblaze B2**: `$0.006/GB` storage, **3× stored volume free egress** (`$0.01/GB` beyond).
- **AWS S3 Standard**: `$0.023/GB` storage, **`$0.09/GB` egress** after minimal free tier.

### 5. Domain 5-Year Renewal Traps
Year-1 promo discounts frequently mask 60%–230% renewal hikes and unbundled ICANN fees (`$0.18–$0.20/yr` on gTLDs) or mandatory 2-year minimum terms (`.ai`):

```text
effectiveYears = max(requestedYears, tldMinYears)
totalUsd       = (firstYearOrTransferUsd + (effectiveYears - 1) * renewalUsd + effectiveYears * (icannFee + whoisPrivacy)) * domainCount
```

## Quick Start

Requires Node.js `>=22.6` (native TypeScript execution) or any TypeScript runtime (Bun, Deno, `tsx`). Zero runtime dependencies.

```bash
node examples/demo.ts
```

## Usage Example

```ts
import {
  calculateEgressComparison,
  calculateObjectStorageComparison,
  calculatePostgresComparison,
  compareGpuOffers,
  rankDomainRegistrars,
  rankVpsProvidersForWorkload,
} from "./src/index.ts";

// 1. Compare true VPS TCO for 2x 4 vCPU / 16 GB nodes pushing 10 TB egress
const vps = rankVpsProvidersForWorkload({
  nodeCount: 2,
  storageGbPerNode: 200,
  totalEgressTb: 10,
  regionProfile: "us-eu",
  includeIpv4: true,
});
console.log(vps[0].providerName, vps[0].totalMonthlyUsd);

// 2. Compare 4x NVIDIA H100 80GB at 60% utilization (on-demand vs 1-yr reserved)
const h100 = compareGpuOffers("H100", { gpuCount: 4, utilizationPct: 60 });
console.log(h100[0].offer.providerName, h100[0].totalOnDemandMonthlyUsd, h100[0].recommendedCommit);

// 3. Compare S3 vs Cloudflare R2 vs Backblaze B2 (5 TB stored, 20 TB egress)
const storage = calculateObjectStorageComparison({
  storageTb: 5,
  egressTb: 20,
  monthlyGetsMillions: 10,
  monthlyPutsMillions: 1,
});
console.table(storage.map((s) => ({ name: s.name, monthlyUsd: s.monthlyUsd, egressUsd: s.egressUsd })));

// 4. Compare 5-year .com renewal TCO across 8 registrars
const domains = rankDomainRegistrars({ tld: ".com", years: 5, domainCount: 10 });
console.log(domains[0].registrarName, domains[0].totalUsd);
```

## Interactive Tools & Live Benchmarks

- Live Cloud VPS & Compute Cost Matrix: [cloudbillchart.com](https://cloudbillchart.com/)
- Live Cloud GPU Pricing & Hourly/Monthly Comparator: [cloudbillchart.com/gpu](https://cloudbillchart.com/gpu)
- Interactive Cloud Bandwidth Egress Calculator: [cloudbillchart.com/calculators/egress-calculator](https://cloudbillchart.com/calculators/egress-calculator)
- 5-Year Domain Registrar Renewal TCO Tracker: [cloudbillchart.com/domains](https://cloudbillchart.com/domains)
- Residential & Datacenter Proxy Cost Benchmarks: [cloudbillchart.com/proxies](https://cloudbillchart.com/proxies)
- Head-to-Head Breakdown (AWS EC2 vs. Hetzner Cloud): [cloudbillchart.com/compare/aws-ec2-vs-hetzner](https://cloudbillchart.com/compare/aws-ec2-vs-hetzner)
- Pricing Normalization & Data Verification Methodology: [cloudbillchart.com/methodology](https://cloudbillchart.com/methodology)

## License

MIT © 2026 usoftglobal
