/**
 * cloud-vps-egress-and-gpu-tco-formulas
 *
 * Zero-dependency TypeScript FinOps formulas powering CloudBillChart (https://cloudbillchart.com):
 * 1. True monthly VPS TCO (compute + egress overage after free tier + static IPv4 + storage + backups)
 * 2. Cloud bandwidth egress comparator across hyperscalers, VPS hosts, and object stores
 * 3. GPU hourly-to-monthly utilization cost comparator & on-demand vs reserved break-even
 * 4. Managed Postgres TCO comparator (including serverless active-hour scaling and HA)
 * 5. S3 / R2 / B2 / Wasabi / Hetzner object storage + egress + request ops calculator
 * 6. Multi-year domain registration, renewal jump, and ICANN fee TCO comparator
 */

export const HOURS_PER_MONTH = 730;

// ============================================================================
// 1. VPS True Monthly TCO (Compute + Egress + IPv4 + Storage + Backups)
// ============================================================================

export type BillingTerm = "on-demand" | "1yr" | "3yr";
export type RegionProfile = "us-eu" | "apac";

export interface VpsPlanBenchmark {
  providerSlug: string;
  providerName: string;
  sku: string;
  vcpu: number;
  ramGb: number;
  includedStorageGb: number;
  extraStoragePerGbUsd: number;
  monthlyComputeUsd: number;
  oneYearDiscountPct: number;
  threeYearDiscountPct: number;
  includedEgressTbUsEu: number;
  includedEgressTbApac: number;
  egressPerGbUsdUsEu: number;
  egressPerGbUsdApac: number;
  ipv4MonthlyUsd: number;
  loadBalancerMonthlyUsd: number;
  managedPostgresMonthlyUsd: number;
}

export interface VpsWorkloadInput {
  nodeCount?: number;
  storageGbPerNode: number;
  totalEgressTb: number;
  regionProfile?: RegionProfile;
  billingTerm?: BillingTerm;
  includeIpv4?: boolean;
  includeBackups?: boolean;
  includeLoadBalancer?: boolean;
  includeManagedPostgres?: boolean;
}

export interface VpsTcoBreakdown {
  providerSlug: string;
  providerName: string;
  sku: string;
  nodeCount: number;
  appliedDiscountPct: number;
  computeUsd: number;
  extraStorageUsd: number;
  backupsUsd: number;
  includedEgressTb: number;
  billableEgressGb: number;
  effectiveEgressRatePerGbUsd: number;
  egressUsd: number;
  ipv4Usd: number;
  loadBalancerUsd: number;
  managedPostgresUsd: number;
  totalMonthlyUsd: number;
  totalAnnualUsd: number;
  effectiveHourlyUsd: number;
  egressShareOfBillPct: number;
}

/**
 * Representative 4 vCPU / 16 GB RAM benchmark SKUs synchronized with CloudBillChart's
 * verified cloud pricing baseline.
 */
export const VPS_4VCPU_16GB_BENCHMARKS: VpsPlanBenchmark[] = [
  {
    providerSlug: "hetzner",
    providerName: "Hetzner Cloud",
    sku: "CCX23",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 160,
    extraStoragePerGbUsd: 0.048,
    monthlyComputeUsd: 27.02,
    oneYearDiscountPct: 0,
    threeYearDiscountPct: 0,
    includedEgressTbUsEu: 20,
    includedEgressTbApac: 1,
    egressPerGbUsdUsEu: 0.0011,
    egressPerGbUsdApac: 0.0055,
    ipv4MonthlyUsd: 0.54,
    loadBalancerMonthlyUsd: 5.9,
    managedPostgresMonthlyUsd: 35,
  },
  {
    providerSlug: "ovhcloud",
    providerName: "OVHcloud",
    sku: "b3-16",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 100,
    extraStoragePerGbUsd: 0.08,
    monthlyComputeUsd: 51.1,
    oneYearDiscountPct: 15,
    threeYearDiscountPct: 30,
    includedEgressTbUsEu: 100,
    includedEgressTbApac: 5,
    egressPerGbUsdUsEu: 0.0,
    egressPerGbUsdApac: 0.01,
    ipv4MonthlyUsd: 0.0,
    loadBalancerMonthlyUsd: 10.0,
    managedPostgresMonthlyUsd: 62,
  },
  {
    providerSlug: "vultr",
    providerName: "Vultr",
    sku: "vhf-4c-16gb",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 384,
    extraStoragePerGbUsd: 0.1,
    monthlyComputeUsd: 96.0,
    oneYearDiscountPct: 0,
    threeYearDiscountPct: 0,
    includedEgressTbUsEu: 5.12,
    includedEgressTbApac: 5.12,
    egressPerGbUsdUsEu: 0.01,
    egressPerGbUsdApac: 0.025,
    ipv4MonthlyUsd: 0.0,
    loadBalancerMonthlyUsd: 10.0,
    managedPostgresMonthlyUsd: 60,
  },
  {
    providerSlug: "digitalocean",
    providerName: "DigitalOcean",
    sku: "g-4vcpu-16gb",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 50,
    extraStoragePerGbUsd: 0.1,
    monthlyComputeUsd: 126.0,
    oneYearDiscountPct: 0,
    threeYearDiscountPct: 0,
    includedEgressTbUsEu: 5.0,
    includedEgressTbApac: 5.0,
    egressPerGbUsdUsEu: 0.01,
    egressPerGbUsdApac: 0.01,
    ipv4MonthlyUsd: 0.0,
    loadBalancerMonthlyUsd: 12.0,
    managedPostgresMonthlyUsd: 60,
  },
  {
    providerSlug: "linode",
    providerName: "Linode / Akamai Cloud",
    sku: "g8-dedicated-16-4",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 164,
    extraStoragePerGbUsd: 0.1,
    monthlyComputeUsd: 153.3,
    oneYearDiscountPct: 0,
    threeYearDiscountPct: 0,
    includedEgressTbUsEu: 5.0,
    includedEgressTbApac: 5.0,
    egressPerGbUsdUsEu: 0.005,
    egressPerGbUsdApac: 0.005,
    ipv4MonthlyUsd: 0.0,
    loadBalancerMonthlyUsd: 10.0,
    managedPostgresMonthlyUsd: 60,
  },
  {
    providerSlug: "aws-ec2",
    providerName: "AWS EC2",
    sku: "m7g.xlarge",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 0,
    extraStoragePerGbUsd: 0.08,
    monthlyComputeUsd: 119.14,
    oneYearDiscountPct: 36,
    threeYearDiscountPct: 58,
    includedEgressTbUsEu: 0.1,
    includedEgressTbApac: 0.1,
    egressPerGbUsdUsEu: 0.09,
    egressPerGbUsdApac: 0.12,
    ipv4MonthlyUsd: 3.65,
    loadBalancerMonthlyUsd: 16.43,
    managedPostgresMonthlyUsd: 95,
  },
  {
    providerSlug: "google-cloud",
    providerName: "Google Cloud Compute Engine",
    sku: "e2-standard-4",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 0,
    extraStoragePerGbUsd: 0.1,
    monthlyComputeUsd: 97.83,
    oneYearDiscountPct: 37,
    threeYearDiscountPct: 55,
    includedEgressTbUsEu: 0.2,
    includedEgressTbApac: 0.2,
    egressPerGbUsdUsEu: 0.11,
    egressPerGbUsdApac: 0.12,
    ipv4MonthlyUsd: 3.65,
    loadBalancerMonthlyUsd: 18.25,
    managedPostgresMonthlyUsd: 105,
  },
  {
    providerSlug: "azure-vm",
    providerName: "Microsoft Azure VM",
    sku: "Standard_D4ps_v5",
    vcpu: 4,
    ramGb: 16,
    includedStorageGb: 0,
    extraStoragePerGbUsd: 0.095,
    monthlyComputeUsd: 112.42,
    oneYearDiscountPct: 38,
    threeYearDiscountPct: 60,
    includedEgressTbUsEu: 0.1,
    includedEgressTbApac: 0.1,
    egressPerGbUsdUsEu: 0.087,
    egressPerGbUsdApac: 0.12,
    ipv4MonthlyUsd: 3.65,
    loadBalancerMonthlyUsd: 18.25,
    managedPostgresMonthlyUsd: 100,
  },
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateVpsTco(
  plan: VpsPlanBenchmark,
  input: VpsWorkloadInput
): VpsTcoBreakdown {
  const nodeCount = Math.max(1, Math.min(500, Math.round(input.nodeCount ?? 1)));
  const regionProfile: RegionProfile = input.regionProfile ?? "us-eu";
  const term: BillingTerm = input.billingTerm ?? "on-demand";
  const includeIpv4 = input.includeIpv4 ?? true;
  const includeBackups = input.includeBackups ?? false;
  const includeLoadBalancer = input.includeLoadBalancer ?? false;
  const includeManagedPostgres = input.includeManagedPostgres ?? false;

  const appliedDiscountPct =
    term === "1yr"
      ? plan.oneYearDiscountPct
      : term === "3yr"
        ? plan.threeYearDiscountPct
        : 0;

  const unitComputeUsd = plan.monthlyComputeUsd * (1 - appliedDiscountPct / 100);
  const computeUsd = unitComputeUsd * nodeCount;

  const extraStoragePerNodeGb =
    input.storageGbPerNode > 0
      ? Math.max(0, input.storageGbPerNode - plan.includedStorageGb)
      : 0;
  const extraStorageUsd =
    extraStoragePerNodeGb * plan.extraStoragePerGbUsd * nodeCount;

  const backupsUsd = includeBackups ? (computeUsd + extraStorageUsd) * 0.2 : 0;

  const perNodeIncludedTb =
    regionProfile === "apac"
      ? plan.includedEgressTbApac
      : plan.includedEgressTbUsEu;
  const includedEgressTb = perNodeIncludedTb * nodeCount;
  const effectiveEgressRatePerGbUsd =
    regionProfile === "apac"
      ? plan.egressPerGbUsdApac
      : plan.egressPerGbUsdUsEu;

  const billableEgressGb = Math.max(
    0,
    (Math.max(0, input.totalEgressTb) - includedEgressTb) * 1000
  );
  const egressUsd = billableEgressGb * effectiveEgressRatePerGbUsd;

  const ipv4Usd = includeIpv4 ? plan.ipv4MonthlyUsd * nodeCount : 0;
  const loadBalancerUsd = includeLoadBalancer ? plan.loadBalancerMonthlyUsd : 0;
  const managedPostgresUsd = includeManagedPostgres
    ? plan.managedPostgresMonthlyUsd
    : 0;

  const totalMonthlyUsd =
    computeUsd +
    extraStorageUsd +
    backupsUsd +
    egressUsd +
    ipv4Usd +
    loadBalancerUsd +
    managedPostgresUsd;

  return {
    providerSlug: plan.providerSlug,
    providerName: plan.providerName,
    sku: plan.sku,
    nodeCount,
    appliedDiscountPct,
    computeUsd: round2(computeUsd),
    extraStorageUsd: round2(extraStorageUsd),
    backupsUsd: round2(backupsUsd),
    includedEgressTb: round2(includedEgressTb),
    billableEgressGb: round2(billableEgressGb),
    effectiveEgressRatePerGbUsd,
    egressUsd: round2(egressUsd),
    ipv4Usd: round2(ipv4Usd),
    loadBalancerUsd: round2(loadBalancerUsd),
    managedPostgresUsd: round2(managedPostgresUsd),
    totalMonthlyUsd: round2(totalMonthlyUsd),
    totalAnnualUsd: round2(totalMonthlyUsd * 12),
    effectiveHourlyUsd: Math.round((totalMonthlyUsd / HOURS_PER_MONTH) * 10000) / 10000,
    egressShareOfBillPct:
      totalMonthlyUsd > 0 ? round2((egressUsd / totalMonthlyUsd) * 100) : 0,
  };
}

export function rankVpsProvidersForWorkload(
  input: VpsWorkloadInput,
  plans: VpsPlanBenchmark[] = VPS_4VCPU_16GB_BENCHMARKS
): VpsTcoBreakdown[] {
  return plans
    .map((p) => calculateVpsTco(p, input))
    .sort((a, b) => a.totalMonthlyUsd - b.totalMonthlyUsd);
}

// ============================================================================
// 2. Cloud Egress Fee Comparator
// ============================================================================

export interface EgressProviderRate {
  slug: string;
  name: string;
  category: "Object Storage" | "Value VPS" | "Developer Cloud" | "Hyperscaler";
  freeAllowanceGb: number;
  ratePerGbUsd: number;
  apacRatePerGbUsd: number;
  note: string;
}

export const EGRESS_CALCULATOR_PROVIDERS: EgressProviderRate[] = [
  {
    slug: "cloudflare-r2",
    name: "Cloudflare R2",
    category: "Object Storage",
    freeAllowanceGb: 0,
    ratePerGbUsd: 0.0,
    apacRatePerGbUsd: 0.0,
    note: "Zero egress fees globally ($0/GB)",
  },
  {
    slug: "hetzner",
    name: "Hetzner Cloud (EU)",
    category: "Value VPS",
    freeAllowanceGb: 20_000,
    ratePerGbUsd: 0.0011,
    apacRatePerGbUsd: 0.0055,
    note: "20 TB included in EU (1 TB SG / 2 TB US)",
  },
  {
    slug: "linode",
    name: "Linode / Akamai Cloud",
    category: "Developer Cloud",
    freeAllowanceGb: 5_000,
    ratePerGbUsd: 0.005,
    apacRatePerGbUsd: 0.005,
    note: "Pooled 4-16 TB included, $5/TB flat",
  },
  {
    slug: "backblaze-b2",
    name: "Backblaze B2 (Direct)",
    category: "Object Storage",
    freeAllowanceGb: 3_000,
    ratePerGbUsd: 0.01,
    apacRatePerGbUsd: 0.01,
    note: "3x stored volume free (or $0 via Cloudflare Bandwidth Alliance)",
  },
  {
    slug: "digitalocean",
    name: "DigitalOcean",
    category: "Developer Cloud",
    freeAllowanceGb: 5_000,
    ratePerGbUsd: 0.01,
    apacRatePerGbUsd: 0.01,
    note: "Pooled Droplet transfer, $10/TB flat",
  },
  {
    slug: "vultr",
    name: "Vultr",
    category: "Developer Cloud",
    freeAllowanceGb: 4_000,
    ratePerGbUsd: 0.01,
    apacRatePerGbUsd: 0.025,
    note: "$10/TB US/EU; $25/TB APAC",
  },
  {
    slug: "azure-vm",
    name: "Microsoft Azure",
    category: "Hyperscaler",
    freeAllowanceGb: 100,
    ratePerGbUsd: 0.087,
    apacRatePerGbUsd: 0.12,
    note: "100 GB free, then $87/TB US/EU ($120/TB APAC)",
  },
  {
    slug: "aws-ec2",
    name: "AWS EC2 / S3",
    category: "Hyperscaler",
    freeAllowanceGb: 100,
    ratePerGbUsd: 0.09,
    apacRatePerGbUsd: 0.12,
    note: "100 GB free, then $90/TB US/EU ($120/TB APAC)",
  },
  {
    slug: "google-cloud",
    name: "Google Cloud (Premium)",
    category: "Hyperscaler",
    freeAllowanceGb: 1,
    ratePerGbUsd: 0.11,
    apacRatePerGbUsd: 0.12,
    note: "Premium Tier $110-$120/TB (Standard Tier $85/TB)",
  },
];

export interface EgressComparisonRow extends EgressProviderRate {
  activeRatePerGbUsd: number;
  billableGb: number;
  monthlyUsd: number;
  annualUsd: number;
}

export function calculateEgressComparison(
  egressTb: number,
  isApac = false,
  providers: EgressProviderRate[] = EGRESS_CALCULATOR_PROVIDERS
): EgressComparisonRow[] {
  const egressGb = Math.max(0, egressTb) * 1000;
  return providers
    .map((p) => {
      const activeRatePerGbUsd = isApac ? p.apacRatePerGbUsd : p.ratePerGbUsd;
      const billableGb = Math.max(0, egressGb - p.freeAllowanceGb);
      const monthlyUsd = round2(billableGb * activeRatePerGbUsd);
      return {
        ...p,
        activeRatePerGbUsd,
        billableGb: round2(billableGb),
        monthlyUsd,
        annualUsd: round2(monthlyUsd * 12),
      };
    })
    .sort((a, b) => a.monthlyUsd - b.monthlyUsd);
}

// ============================================================================
// 3. GPU Hourly-to-Monthly Utilization Cost Comparator
// ============================================================================

export type GpuPricingTier = "on-demand" | "spot" | "reserved";

export interface GpuOfferBenchmark {
  gpuModel: string;
  vramGb: number;
  memoryType: string;
  providerSlug: string;
  providerName: string;
  tier: GpuPricingTier;
  hourlyUsd: number;
  reserved1YrDiscountPct?: number;
}

export const GPU_OFFER_BENCHMARKS: GpuOfferBenchmark[] = [
  { gpuModel: "NVIDIA H100 80GB", vramGb: 80, memoryType: "HBM3", providerSlug: "hyperstack", providerName: "Hyperstack", tier: "on-demand", hourlyUsd: 1.9, reserved1YrDiscountPct: 22 },
  { gpuModel: "NVIDIA H100 80GB", vramGb: 80, memoryType: "HBM3", providerSlug: "runpod-community", providerName: "RunPod Community", tier: "on-demand", hourlyUsd: 1.99, reserved1YrDiscountPct: 20 },
  { gpuModel: "NVIDIA H100 80GB", vramGb: 80, memoryType: "HBM3", providerSlug: "crusoe", providerName: "Crusoe", tier: "on-demand", hourlyUsd: 2.45, reserved1YrDiscountPct: 25 },
  { gpuModel: "NVIDIA H100 80GB", vramGb: 80, memoryType: "HBM3", providerSlug: "lambda-labs", providerName: "Lambda", tier: "on-demand", hourlyUsd: 2.49, reserved1YrDiscountPct: 24 },
  { gpuModel: "NVIDIA H100 80GB", vramGb: 80, memoryType: "HBM3", providerSlug: "coreweave", providerName: "CoreWeave", tier: "on-demand", hourlyUsd: 2.69, reserved1YrDiscountPct: 28 },
  { gpuModel: "NVIDIA H200 141GB", vramGb: 141, memoryType: "HBM3e", providerSlug: "hyperstack", providerName: "Hyperstack", tier: "on-demand", hourlyUsd: 3.1, reserved1YrDiscountPct: 22 },
  { gpuModel: "NVIDIA H200 141GB", vramGb: 141, memoryType: "HBM3e", providerSlug: "digitalocean", providerName: "DigitalOcean", tier: "on-demand", hourlyUsd: 3.44, reserved1YrDiscountPct: 20 },
  { gpuModel: "NVIDIA H200 141GB", vramGb: 141, memoryType: "HBM3e", providerSlug: "lambda-labs", providerName: "Lambda", tier: "on-demand", hourlyUsd: 3.79, reserved1YrDiscountPct: 25 },
  { gpuModel: "NVIDIA B200 192GB", vramGb: 192, memoryType: "HBM3e", providerSlug: "shadeform", providerName: "Shadeform", tier: "on-demand", hourlyUsd: 4.5138, reserved1YrDiscountPct: 20 },
  { gpuModel: "NVIDIA B200 192GB", vramGb: 192, memoryType: "HBM3e", providerSlug: "crusoe", providerName: "Crusoe", tier: "on-demand", hourlyUsd: 5.25, reserved1YrDiscountPct: 25 },
  { gpuModel: "NVIDIA B200 192GB", vramGb: 192, memoryType: "HBM3e", providerSlug: "lambda-labs", providerName: "Lambda", tier: "on-demand", hourlyUsd: 5.99, reserved1YrDiscountPct: 25 },
  { gpuModel: "NVIDIA A100 80GB", vramGb: 80, memoryType: "HBM2e", providerSlug: "vast-ai", providerName: "Vast.ai", tier: "on-demand", hourlyUsd: 0.8689, reserved1YrDiscountPct: 15 },
  { gpuModel: "NVIDIA A100 80GB", vramGb: 80, memoryType: "HBM2e", providerSlug: "runpod-community", providerName: "RunPod Community", tier: "on-demand", hourlyUsd: 1.19, reserved1YrDiscountPct: 20 },
  { gpuModel: "NVIDIA A100 80GB", vramGb: 80, memoryType: "HBM2e", providerSlug: "lambda-labs", providerName: "Lambda", tier: "on-demand", hourlyUsd: 1.29, reserved1YrDiscountPct: 22 },
  { gpuModel: "NVIDIA L40S 48GB", vramGb: 48, memoryType: "GDDR6", providerSlug: "shadeform", providerName: "Shadeform", tier: "on-demand", hourlyUsd: 0.69, reserved1YrDiscountPct: 18 },
  { gpuModel: "NVIDIA L40S 48GB", vramGb: 48, memoryType: "GDDR6", providerSlug: "runpod-community", providerName: "RunPod Community", tier: "on-demand", hourlyUsd: 0.79, reserved1YrDiscountPct: 20 },
  { gpuModel: "NVIDIA RTX 5090 32GB", vramGb: 32, memoryType: "GDDR7", providerSlug: "vast-ai", providerName: "Vast.ai", tier: "on-demand", hourlyUsd: 0.6241, reserved1YrDiscountPct: 15 },
  { gpuModel: "NVIDIA RTX 4090 24GB", vramGb: 24, memoryType: "GDDR6X", providerSlug: "runpod-community", providerName: "RunPod Community", tier: "on-demand", hourlyUsd: 0.34, reserved1YrDiscountPct: 15 },
  { gpuModel: "AMD MI300X 192GB", vramGb: 192, memoryType: "HBM3", providerSlug: "digitalocean", providerName: "DigitalOcean", tier: "on-demand", hourlyUsd: 1.99, reserved1YrDiscountPct: 20 },
  { gpuModel: "AMD MI300X 192GB", vramGb: 192, memoryType: "HBM3", providerSlug: "runpod-secure", providerName: "RunPod Secure", tier: "on-demand", hourlyUsd: 2.39, reserved1YrDiscountPct: 20 },
];

export interface GpuUtilizationInput {
  gpuCount?: number;
  /** Utilization percentage of a 730-hour month (0..100). Ignored if activeHoursPerMonth is supplied. */
  utilizationPct?: number;
  /** Explicit active GPU hours per month (0..730). */
  activeHoursPerMonth?: number;
  /** Optional attached NVMe/object storage in GB (billed at storagePerGbMonthlyUsd). */
  attachedStorageGb?: number;
  storagePerGbMonthlyUsd?: number;
}

export interface GpuUtilizationCostResult {
  offer: GpuOfferBenchmark;
  gpuCount: number;
  totalVramGb: number;
  activeHoursPerMonth: number;
  utilizationPct: number;
  onDemandHourlyClusterUsd: number;
  onDemandMonthlyUsd: number;
  fullTime24x7MonthlyUsd: number;
  reserved1YrMonthlyUsd: number;
  attachedStorageMonthlyUsd: number;
  totalOnDemandMonthlyUsd: number;
  totalReservedMonthlyUsd: number;
  recommendedCommit: "on-demand" | "reserved-1yr";
  breakEvenHoursPerMonth: number;
  breakEvenUtilizationPct: number;
  costPerVramGbHourUsd: number;
}

export function calculateGpuUtilizationCost(
  offer: GpuOfferBenchmark,
  input: GpuUtilizationInput
): GpuUtilizationCostResult {
  const gpuCount = Math.max(1, Math.round(input.gpuCount ?? 1));
  const activeHoursPerMonth =
    typeof input.activeHoursPerMonth === "number"
      ? Math.max(0, Math.min(HOURS_PER_MONTH, input.activeHoursPerMonth))
      : HOURS_PER_MONTH * (Math.max(0, Math.min(100, input.utilizationPct ?? 100)) / 100);
  const utilizationPct = (activeHoursPerMonth / HOURS_PER_MONTH) * 100;

  const onDemandHourlyClusterUsd = offer.hourlyUsd * gpuCount;
  const onDemandMonthlyUsd = onDemandHourlyClusterUsd * activeHoursPerMonth;
  const fullTime24x7MonthlyUsd = onDemandHourlyClusterUsd * HOURS_PER_MONTH;

  const reservedDiscount = Math.max(0, Math.min(80, offer.reserved1YrDiscountPct ?? 25)) / 100;
  // Reserved instances commit to 730 hours/month at the discounted hourly rate regardless of idle time
  const reserved1YrMonthlyUsd = fullTime24x7MonthlyUsd * (1 - reservedDiscount);

  const attachedStorageMonthlyUsd =
    Math.max(0, input.attachedStorageGb ?? 0) * (input.storagePerGbMonthlyUsd ?? 0.1);

  const totalOnDemandMonthlyUsd = onDemandMonthlyUsd + attachedStorageMonthlyUsd;
  const totalReservedMonthlyUsd = reserved1YrMonthlyUsd + attachedStorageMonthlyUsd;

  const breakEvenHoursPerMonth = HOURS_PER_MONTH * (1 - reservedDiscount);
  const breakEvenUtilizationPct = (1 - reservedDiscount) * 100;
  const totalVramGb = offer.vramGb * gpuCount;

  return {
    offer,
    gpuCount,
    totalVramGb,
    activeHoursPerMonth: round2(activeHoursPerMonth),
    utilizationPct: round2(utilizationPct),
    onDemandHourlyClusterUsd: Math.round(onDemandHourlyClusterUsd * 10000) / 10000,
    onDemandMonthlyUsd: round2(onDemandMonthlyUsd),
    fullTime24x7MonthlyUsd: round2(fullTime24x7MonthlyUsd),
    reserved1YrMonthlyUsd: round2(reserved1YrMonthlyUsd),
    attachedStorageMonthlyUsd: round2(attachedStorageMonthlyUsd),
    totalOnDemandMonthlyUsd: round2(totalOnDemandMonthlyUsd),
    totalReservedMonthlyUsd: round2(totalReservedMonthlyUsd),
    recommendedCommit:
      totalReservedMonthlyUsd < totalOnDemandMonthlyUsd ? "reserved-1yr" : "on-demand",
    breakEvenHoursPerMonth: round2(breakEvenHoursPerMonth),
    breakEvenUtilizationPct: round2(breakEvenUtilizationPct),
    costPerVramGbHourUsd:
      totalVramGb > 0 ? Math.round((onDemandHourlyClusterUsd / totalVramGb) * 10000) / 10000 : 0,
  };
}

export function compareGpuOffers(
  gpuModelQuery: string,
  input: GpuUtilizationInput,
  offers: GpuOfferBenchmark[] = GPU_OFFER_BENCHMARKS
): GpuUtilizationCostResult[] {
  const q = gpuModelQuery.trim().toLowerCase();
  const filtered = q
    ? offers.filter((o) => o.gpuModel.toLowerCase().includes(q))
    : offers;
  return filtered
    .map((o) => calculateGpuUtilizationCost(o, input))
    .sort((a, b) => a.totalOnDemandMonthlyUsd - b.totalOnDemandMonthlyUsd);
}

// ============================================================================
// 4. Managed Postgres TCO Comparator
// ============================================================================

export interface PostgresProviderModel {
  slug: string;
  name: string;
  type: "Self-Hosted VPS" | "Managed Developer Cloud" | "Serverless / BaaS" | "Managed Hyperscaler";
  baseFeeUsd: number;
  perVcpuMonthlyUsd: number;
  storagePerGbUsd: number;
  egressPerGbUsd: number;
  includedEgressGb: number;
  haMultiplier: number;
  scalesToZero: boolean;
  note: string;
}

export const POSTGRES_PROVIDERS: PostgresProviderModel[] = [
  {
    slug: "self-hosted-hetzner",
    name: "Self-Hosted VPS Postgres (Hetzner)",
    type: "Self-Hosted VPS",
    baseFeeUsd: 1.5,
    perVcpuMonthlyUsd: 2.25,
    storagePerGbUsd: 0.048,
    egressPerGbUsd: 0.0011,
    includedEgressGb: 20_000,
    haMultiplier: 2.0,
    scalesToZero: false,
    note: "CX/CCX NVMe node + automated pgBackRest to R2 (no managed DBA)",
  },
  {
    slug: "digitalocean-db",
    name: "DigitalOcean Managed Postgres",
    type: "Managed Developer Cloud",
    baseFeeUsd: 10,
    perVcpuMonthlyUsd: 25.0,
    storagePerGbUsd: 0.15,
    egressPerGbUsd: 0.01,
    includedEgressGb: 2_000,
    haMultiplier: 1.9,
    scalesToZero: false,
    note: "Automated failover, backups & connection pooling included",
  },
  {
    slug: "supabase",
    name: "Supabase Pro",
    type: "Serverless / BaaS",
    baseFeeUsd: 25,
    perVcpuMonthlyUsd: 30.0,
    storagePerGbUsd: 0.125,
    egressPerGbUsd: 0.09,
    includedEgressGb: 250,
    haMultiplier: 1.85,
    scalesToZero: false,
    note: "Includes Auth, PostgREST, Realtime & 250 GB egress",
  },
  {
    slug: "neon",
    name: "Neon Scale (Serverless)",
    type: "Serverless / BaaS",
    baseFeeUsd: 19,
    perVcpuMonthlyUsd: 38.0,
    storagePerGbUsd: 0.35,
    egressPerGbUsd: 0.09,
    includedEgressGb: 100,
    haMultiplier: 1.4,
    scalesToZero: true,
    note: "Scales to zero when idle; billed by active CU-hours",
  },
  {
    slug: "aws-rds",
    name: "AWS RDS PostgreSQL",
    type: "Managed Hyperscaler",
    baseFeeUsd: 12,
    perVcpuMonthlyUsd: 36.0,
    storagePerGbUsd: 0.115,
    egressPerGbUsd: 0.09,
    includedEgressGb: 100,
    haMultiplier: 2.0,
    scalesToZero: false,
    note: "Single-AZ / Multi-AZ gp3 + backup storage + internet egress",
  },
];

export interface PostgresWorkloadInput {
  vcpu: number;
  storageGb: number;
  egressGb: number;
  highAvailability: boolean;
  activeHoursPerMonth: number;
}

export interface PostgresCostRow extends PostgresProviderModel {
  computeUsd: number;
  storageUsd: number;
  egressUsd: number;
  monthlyUsd: number;
  annualUsd: number;
}

export function calculatePostgresComparison(
  input: PostgresWorkloadInput,
  providers: PostgresProviderModel[] = POSTGRES_PROVIDERS
): PostgresCostRow[] {
  return providers
    .map((p) => {
      const computeScale = p.scalesToZero
        ? Math.min(1, Math.max(0, input.activeHoursPerMonth) / HOURS_PER_MONTH)
        : 1;
      const computeUsd =
        (p.baseFeeUsd + Math.max(1, input.vcpu) * p.perVcpuMonthlyUsd * computeScale) *
        (input.highAvailability ? p.haMultiplier : 1);
      const storageUsd =
        Math.max(0, input.storageGb) *
        p.storagePerGbUsd *
        (input.highAvailability ? 2 : 1);
      const billableEgress = Math.max(0, input.egressGb - p.includedEgressGb);
      const egressUsd = billableEgress * p.egressPerGbUsd;
      const monthlyUsd = computeUsd + storageUsd + egressUsd;
      return {
        ...p,
        computeUsd: round2(computeUsd),
        storageUsd: round2(storageUsd),
        egressUsd: round2(egressUsd),
        monthlyUsd: round2(monthlyUsd),
        annualUsd: round2(monthlyUsd * 12),
      };
    })
    .sort((a, b) => a.monthlyUsd - b.monthlyUsd);
}

// ============================================================================
// 5. Object Storage (S3 vs R2 vs B2 vs Wasabi vs Hetzner) Calculator
// ============================================================================

export interface ObjectStorageModel {
  slug: string;
  name: string;
  storagePerGbUsd: number;
  egressPerGbUsd: number;
  freeEgressMultiplierOfStorage: number;
  classAPerMillionUsd: number;
  classBPerMillionUsd: number;
  minimumStorageTb: number;
  note: string;
}

export const OBJECT_STORAGE_PROVIDERS: ObjectStorageModel[] = [
  {
    slug: "cloudflare-r2",
    name: "Cloudflare R2",
    storagePerGbUsd: 0.015,
    egressPerGbUsd: 0.0,
    freeEgressMultiplierOfStorage: 999,
    classAPerMillionUsd: 4.5,
    classBPerMillionUsd: 0.36,
    minimumStorageTb: 0,
    note: "$0 egress globally; 10 GB free storage",
  },
  {
    slug: "hetzner-object",
    name: "Hetzner Object Storage",
    storagePerGbUsd: 0.0055,
    egressPerGbUsd: 0.0011,
    freeEgressMultiplierOfStorage: 1,
    classAPerMillionUsd: 0,
    classBPerMillionUsd: 0,
    minimumStorageTb: 1,
    note: "$5.50/mo base includes 1 TB storage + 1 TB egress",
  },
  {
    slug: "backblaze-b2",
    name: "Backblaze B2",
    storagePerGbUsd: 0.006,
    egressPerGbUsd: 0.01,
    freeEgressMultiplierOfStorage: 3,
    classAPerMillionUsd: 0,
    classBPerMillionUsd: 0.4,
    minimumStorageTb: 0,
    note: "$6/TB storage + 3x free egress ($0 via Cloudflare Bandwidth Alliance)",
  },
  {
    slug: "wasabi",
    name: "Wasabi Hot Cloud",
    storagePerGbUsd: 0.00699,
    egressPerGbUsd: 0.0,
    freeEgressMultiplierOfStorage: 1,
    classAPerMillionUsd: 0,
    classBPerMillionUsd: 0,
    minimumStorageTb: 1,
    note: "$6.99/TB flat, $0 egress (fair-use egress <= stored volume, 90-day min)",
  },
  {
    slug: "aws-s3",
    name: "AWS S3 Standard",
    storagePerGbUsd: 0.023,
    egressPerGbUsd: 0.09,
    freeEgressMultiplierOfStorage: 0,
    classAPerMillionUsd: 5.0,
    classBPerMillionUsd: 0.4,
    minimumStorageTb: 0,
    note: "$23/TB storage + $90/TB internet egress + request fees",
  },
];

export interface ObjectStorageInput {
  storageTb: number;
  egressTb: number;
  monthlyGetsMillions: number;
  monthlyPutsMillions: number;
}

export interface ObjectStorageCostRow extends ObjectStorageModel {
  billableStorageTb: number;
  billableEgressTb: number;
  storageUsd: number;
  egressUsd: number;
  opsUsd: number;
  monthlyUsd: number;
  annualUsd: number;
}

export function calculateObjectStorageComparison(
  input: ObjectStorageInput,
  providers: ObjectStorageModel[] = OBJECT_STORAGE_PROVIDERS
): ObjectStorageCostRow[] {
  return providers
    .map((p) => {
      const billableStorageTb = Math.max(Math.max(0, input.storageTb), p.minimumStorageTb);
      const storageUsd = billableStorageTb * 1000 * p.storagePerGbUsd;
      const freeEgressTb = billableStorageTb * p.freeEgressMultiplierOfStorage;
      const billableEgressTb = Math.max(0, Math.max(0, input.egressTb) - freeEgressTb);
      const egressUsd = billableEgressTb * 1000 * p.egressPerGbUsd;
      const opsUsd =
        Math.max(0, input.monthlyPutsMillions) * p.classAPerMillionUsd +
        Math.max(0, input.monthlyGetsMillions) * p.classBPerMillionUsd;
      const monthlyUsd = storageUsd + egressUsd + opsUsd;
      return {
        ...p,
        billableStorageTb: round2(billableStorageTb),
        billableEgressTb: round2(billableEgressTb),
        storageUsd: round2(storageUsd),
        egressUsd: round2(egressUsd),
        opsUsd: round2(opsUsd),
        monthlyUsd: round2(monthlyUsd),
        annualUsd: round2(monthlyUsd * 12),
      };
    })
    .sort((a, b) => a.monthlyUsd - b.monthlyUsd);
}

// ============================================================================
// 6. Domain 5-Year (Multi-Year) Renewal TCO Calculator
// ============================================================================

export type DomainTld = ".com" | ".net" | ".org" | ".io" | ".ai" | ".dev" | ".co" | ".app";

export interface TldRule {
  tld: DomainTld;
  category: "gTLD" | "ccTLD";
  minYears: number;
  icannApplies: boolean;
}

export interface TldPricePair {
  firstYearUsd: number;
  renewalUsd: number;
  transferUsd: number;
}

export interface DomainRegistrarModel {
  slug: string;
  name: string;
  pricingModel: string;
  whoisPrivacyUsd: number;
  icannFeeUsd: number;
  icannFeeIncluded: boolean;
  tlds: Record<DomainTld, TldPricePair>;
}

export const DOMAIN_TLD_RULES: Record<DomainTld, TldRule> = {
  ".com": { tld: ".com", category: "gTLD", minYears: 1, icannApplies: true },
  ".net": { tld: ".net", category: "gTLD", minYears: 1, icannApplies: true },
  ".org": { tld: ".org", category: "gTLD", minYears: 1, icannApplies: true },
  ".io": { tld: ".io", category: "ccTLD", minYears: 1, icannApplies: false },
  ".ai": { tld: ".ai", category: "ccTLD", minYears: 2, icannApplies: false },
  ".dev": { tld: ".dev", category: "gTLD", minYears: 1, icannApplies: true },
  ".co": { tld: ".co", category: "ccTLD", minYears: 1, icannApplies: false },
  ".app": { tld: ".app", category: "gTLD", minYears: 1, icannApplies: true },
};

export const DOMAIN_REGISTRARS: DomainRegistrarModel[] = [
  {
    slug: "cloudflare",
    name: "Cloudflare Registrar",
    pricingModel: "At-Cost Wholesale",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.18,
    icannFeeIncluded: true,
    tlds: {
      ".com": { firstYearUsd: 10.44, renewalUsd: 10.44, transferUsd: 10.44 },
      ".net": { firstYearUsd: 11.84, renewalUsd: 11.84, transferUsd: 11.84 },
      ".org": { firstYearUsd: 10.11, renewalUsd: 10.11, transferUsd: 10.11 },
      ".io": { firstYearUsd: 45, renewalUsd: 45, transferUsd: 45 },
      ".ai": { firstYearUsd: 70, renewalUsd: 70, transferUsd: 70 },
      ".dev": { firstYearUsd: 12.18, renewalUsd: 12.18, transferUsd: 12.18 },
      ".co": { firstYearUsd: 25.5, renewalUsd: 25.5, transferUsd: 25.5 },
      ".app": { firstYearUsd: 14.18, renewalUsd: 14.18, transferUsd: 14.18 },
    },
  },
  {
    slug: "spaceship",
    name: "Spaceship",
    pricingModel: "Low-Margin Flat",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.18,
    icannFeeIncluded: true,
    tlds: {
      ".com": { firstYearUsd: 9.08, renewalUsd: 10.18, transferUsd: 9.68 },
      ".net": { firstYearUsd: 10.98, renewalUsd: 11.98, transferUsd: 11.48 },
      ".org": { firstYearUsd: 7.98, renewalUsd: 10.58, transferUsd: 9.98 },
      ".io": { firstYearUsd: 39.98, renewalUsd: 46.98, transferUsd: 42.98 },
      ".ai": { firstYearUsd: 68.98, renewalUsd: 73.98, transferUsd: 71.98 },
      ".dev": { firstYearUsd: 11.98, renewalUsd: 12.98, transferUsd: 12.48 },
      ".co": { firstYearUsd: 11.98, renewalUsd: 26.98, transferUsd: 25.98 },
      ".app": { firstYearUsd: 13.98, renewalUsd: 15.98, transferUsd: 14.98 },
    },
  },
  {
    slug: "porkbun",
    name: "Porkbun",
    pricingModel: "Low-Margin Transparent",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.18,
    icannFeeIncluded: true,
    tlds: {
      ".com": { firstYearUsd: 11.06, renewalUsd: 11.06, transferUsd: 11.06 },
      ".net": { firstYearUsd: 12.52, renewalUsd: 12.52, transferUsd: 12.52 },
      ".org": { firstYearUsd: 10.74, renewalUsd: 10.74, transferUsd: 10.74 },
      ".io": { firstYearUsd: 42.98, renewalUsd: 47.48, transferUsd: 42.98 },
      ".ai": { firstYearUsd: 72.4, renewalUsd: 74.9, transferUsd: 72.4 },
      ".dev": { firstYearUsd: 12.87, renewalUsd: 12.87, transferUsd: 12.87 },
      ".co": { firstYearUsd: 11.5, renewalUsd: 26.5, transferUsd: 25.5 },
      ".app": { firstYearUsd: 14.87, renewalUsd: 14.87, transferUsd: 14.87 },
    },
  },
  {
    slug: "dynadot",
    name: "Dynadot",
    pricingModel: "Portfolio Flat",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.18,
    icannFeeIncluded: true,
    tlds: {
      ".com": { firstYearUsd: 10.88, renewalUsd: 10.88, transferUsd: 10.88 },
      ".net": { firstYearUsd: 12.88, renewalUsd: 12.88, transferUsd: 12.88 },
      ".org": { firstYearUsd: 10.99, renewalUsd: 10.99, transferUsd: 10.99 },
      ".io": { firstYearUsd: 41.99, renewalUsd: 48.99, transferUsd: 44.99 },
      ".ai": { firstYearUsd: 72.99, renewalUsd: 76.99, transferUsd: 74.99 },
      ".dev": { firstYearUsd: 12.99, renewalUsd: 13.99, transferUsd: 12.99 },
      ".co": { firstYearUsd: 12.99, renewalUsd: 27.99, transferUsd: 26.99 },
      ".app": { firstYearUsd: 14.99, renewalUsd: 15.99, transferUsd: 14.99 },
    },
  },
  {
    slug: "namecheap",
    name: "Namecheap",
    pricingModel: "Year-1 Promo + Standard Renewal",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.18,
    icannFeeIncluded: false,
    tlds: {
      ".com": { firstYearUsd: 10.28, renewalUsd: 16.98, transferUsd: 10.98 },
      ".net": { firstYearUsd: 12.98, renewalUsd: 17.98, transferUsd: 13.48 },
      ".org": { firstYearUsd: 9.98, renewalUsd: 15.98, transferUsd: 10.98 },
      ".io": { firstYearUsd: 39.98, renewalUsd: 59.98, transferUsd: 46.98 },
      ".ai": { firstYearUsd: 79.98, renewalUsd: 94.98, transferUsd: 84.98 },
      ".dev": { firstYearUsd: 14.98, renewalUsd: 17.98, transferUsd: 15.98 },
      ".co": { firstYearUsd: 11.98, renewalUsd: 32.98, transferUsd: 27.98 },
      ".app": { firstYearUsd: 15.98, renewalUsd: 19.98, transferUsd: 16.98 },
    },
  },
  {
    slug: "hover",
    name: "Hover",
    pricingModel: "Retail Full-Service",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.18,
    icannFeeIncluded: true,
    tlds: {
      ".com": { firstYearUsd: 16.99, renewalUsd: 17.99, transferUsd: 15.99 },
      ".net": { firstYearUsd: 17.99, renewalUsd: 18.99, transferUsd: 16.99 },
      ".org": { firstYearUsd: 16.99, renewalUsd: 17.99, transferUsd: 15.99 },
      ".io": { firstYearUsd: 49.99, renewalUsd: 59.99, transferUsd: 54.99 },
      ".ai": { firstYearUsd: 89.99, renewalUsd: 94.99, transferUsd: 89.99 },
      ".dev": { firstYearUsd: 18.99, renewalUsd: 19.99, transferUsd: 18.99 },
      ".co": { firstYearUsd: 29.99, renewalUsd: 34.99, transferUsd: 29.99 },
      ".app": { firstYearUsd: 19.99, renewalUsd: 21.99, transferUsd: 19.99 },
    },
  },
  {
    slug: "squarespace",
    name: "Squarespace Domains",
    pricingModel: "Flat Retail",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.18,
    icannFeeIncluded: true,
    tlds: {
      ".com": { firstYearUsd: 14, renewalUsd: 20, transferUsd: 20 },
      ".net": { firstYearUsd: 20, renewalUsd: 20, transferUsd: 20 },
      ".org": { firstYearUsd: 14, renewalUsd: 20, transferUsd: 20 },
      ".io": { firstYearUsd: 60, renewalUsd: 60, transferUsd: 60 },
      ".ai": { firstYearUsd: 90, renewalUsd: 90, transferUsd: 90 },
      ".dev": { firstYearUsd: 14, renewalUsd: 14, transferUsd: 14 },
      ".co": { firstYearUsd: 30, renewalUsd: 30, transferUsd: 30 },
      ".app": { firstYearUsd: 14, renewalUsd: 14, transferUsd: 14 },
    },
  },
  {
    slug: "godaddy",
    name: "GoDaddy",
    pricingModel: "Heavy Year-1 Promo + High Renewal",
    whoisPrivacyUsd: 0,
    icannFeeUsd: 0.2,
    icannFeeIncluded: false,
    tlds: {
      ".com": { firstYearUsd: 11.99, renewalUsd: 21.99, transferUsd: 11.99 },
      ".net": { firstYearUsd: 14.99, renewalUsd: 24.99, transferUsd: 14.99 },
      ".org": { firstYearUsd: 9.99, renewalUsd: 22.99, transferUsd: 11.99 },
      ".io": { firstYearUsd: 44.99, renewalUsd: 69.99, transferUsd: 54.99 },
      ".ai": { firstYearUsd: 79.99, renewalUsd: 99.99, transferUsd: 89.99 },
      ".dev": { firstYearUsd: 16.99, renewalUsd: 24.99, transferUsd: 18.99 },
      ".co": { firstYearUsd: 11.99, renewalUsd: 39.99, transferUsd: 29.99 },
      ".app": { firstYearUsd: 19.99, renewalUsd: 26.99, transferUsd: 20.99 },
    },
  },
];

export interface DomainTcoInput {
  tld: DomainTld;
  years?: number;
  mode?: "new" | "transfer";
  domainCount?: number;
}

export interface DomainTcoResult {
  registrarSlug: string;
  registrarName: string;
  tld: DomainTld;
  effectiveYears: number;
  domainCount: number;
  year1Usd: number;
  renewalUsd: number;
  icannAnnualUsd: number;
  privacyAnnualUsd: number;
  totalUsd: number;
  effectiveAnnualUsd: number;
  renewalJumpPct: number;
  savingsVsMaxUsd: number;
}

export function rankDomainRegistrars(
  input: DomainTcoInput,
  registrars: DomainRegistrarModel[] = DOMAIN_REGISTRARS
): DomainTcoResult[] {
  const rule = DOMAIN_TLD_RULES[input.tld];
  const effectiveYears = Math.max(rule.minYears, Math.round(input.years ?? 5));
  const domainCount = Math.max(1, Math.round(input.domainCount ?? 1));
  const mode = input.mode ?? "new";

  const rows = registrars.map((reg) => {
    const prices = reg.tlds[input.tld];
    const icannAnnualUsd =
      rule.icannApplies && !reg.icannFeeIncluded ? reg.icannFeeUsd : 0;
    const privacyAnnualUsd = reg.whoisPrivacyUsd;
    const firstYearBase =
      mode === "transfer" ? prices.transferUsd : prices.firstYearUsd;
    const renewalYears = Math.max(0, effectiveYears - 1);

    const singleDomainTotal =
      firstYearBase +
      renewalYears * prices.renewalUsd +
      effectiveYears * (icannAnnualUsd + privacyAnnualUsd);

    const totalUsd = singleDomainTotal * domainCount;
    const effectiveAnnualUsd = totalUsd / effectiveYears;
    const renewalJumpPct =
      prices.firstYearUsd > 0
        ? ((prices.renewalUsd - prices.firstYearUsd) / prices.firstYearUsd) * 100
        : 0;

    return {
      registrarSlug: reg.slug,
      registrarName: reg.name,
      tld: input.tld,
      effectiveYears,
      domainCount,
      year1Usd: round2(prices.firstYearUsd + icannAnnualUsd),
      renewalUsd: round2(prices.renewalUsd + icannAnnualUsd),
      icannAnnualUsd: round2(icannAnnualUsd),
      privacyAnnualUsd: round2(privacyAnnualUsd),
      totalUsd: round2(totalUsd),
      effectiveAnnualUsd: round2(effectiveAnnualUsd),
      renewalJumpPct: round2(renewalJumpPct),
      savingsVsMaxUsd: 0,
    };
  });

  rows.sort((a, b) => a.totalUsd - b.totalUsd || a.renewalUsd - b.renewalUsd);
  const maxTotal = rows[rows.length - 1]?.totalUsd ?? 0;
  return rows.map((row) => ({
    ...row,
    savingsVsMaxUsd: round2(Math.max(0, maxTotal - row.totalUsd)),
  }));
}
