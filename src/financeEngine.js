export const assetCatalog = [
  {
    id: "china-mobile",
    name: "中国移动",
    type: "稳定水塔",
    value: 180000,
    yieldRate: 0.068,
    dividendGrowth: 0.035,
    cyclicality: 0.12,
    fcfCoverage: 0.92,
    valuationComfort: 0.76,
  },
  {
    id: "yangtze-power",
    name: "长江电力",
    type: "稳定水塔",
    value: 150000,
    yieldRate: 0.043,
    dividendGrowth: 0.045,
    cyclicality: 0.08,
    fcfCoverage: 0.94,
    valuationComfort: 0.68,
  },
  {
    id: "midea",
    name: "美的集团",
    type: "成长工厂",
    value: 140000,
    yieldRate: 0.038,
    dividendGrowth: 0.085,
    cyclicality: 0.2,
    fcfCoverage: 0.82,
    valuationComfort: 0.7,
  },
  {
    id: "cosco",
    name: "中远海控",
    type: "周期间歇泉",
    value: 120000,
    yieldRate: 0.09,
    dividendGrowth: -0.02,
    cyclicality: 0.78,
    fcfCoverage: 0.48,
    valuationComfort: 0.54,
  },
  {
    id: "shop",
    name: "铺子",
    type: "租金岛",
    value: 900000,
    yieldRate: 0.034,
    dividendGrowth: 0.018,
    cyclicality: 0.18,
    fcfCoverage: 0.86,
    valuationComfort: 0.72,
  },
  {
    id: "cash",
    name: "现金池",
    type: "货币基金",
    value: 100000,
    yieldRate: 0.021,
    dividendGrowth: 0.005,
    cyclicality: 0.03,
    fcfCoverage: 1,
    valuationComfort: 0.92,
  },
];

export const riskCatalog = [
  { id: "dividend-cut", label: "分红下降 30%", dividendMultiplier: 0.7 },
  { id: "valuation-drop", label: "估值下跌 20%", valueMultiplier: 0.8 },
  { id: "vacancy", label: "租金空置 6 个月", rentMultiplier: 0.5 },
  { id: "salary-cut", label: "工资结余减少", savingMultiplier: 0.65 },
  { id: "cycle-down", label: "周期股利润回落", cycleMultiplier: 0.45 },
];

export function projectCashflow({ assets, years, monthlySaving, monthlyExpense, reinvest, activeRisks }) {
  const risk = composeRisk(activeRisks);
  let projectedAssets = assets.map((asset) => ({ ...asset }));
  let passiveIncome = 0;
  let totalValue = 0;
  const annualExpense = monthlyExpense * 12;
  const annualSaving = monthlySaving * 12 * risk.savingMultiplier;

  for (let year = 0; year <= years; year += 1) {
    passiveIncome = 0;
    totalValue = 0;

    projectedAssets = projectedAssets.map((asset) => {
      const isRent = asset.id === "shop";
      const isCycle = asset.id === "cosco";
      const incomeMultiplier = (isRent ? risk.rentMultiplier : risk.dividendMultiplier) * (isCycle ? risk.cycleMultiplier : 1);
      const yearYield = Math.max(0.002, asset.yieldRate * Math.pow(1 + asset.dividendGrowth, year));
      const income = asset.value * yearYield * incomeMultiplier;
      passiveIncome += income;
      totalValue += asset.value * risk.valueMultiplier;

      if (!reinvest || year === years) return asset;
      const growth = income + annualSaving / Math.max(1, projectedAssets.length);
      const stabilityDrag = 1 - asset.cyclicality * 0.08;
      return {
        ...asset,
        value: (asset.value + growth) * stabilityDrag,
      };
    });
  }

  const coverage = annualExpense > 0 ? passiveIncome / annualExpense : 1;
  const waterLevel = clamp(0.2 + coverage * 0.72 + years * 0.006, 0.08, 0.96);
  const retirementReady = coverage >= 1;

  return {
    years,
    assets: projectedAssets,
    passiveIncome,
    annualExpense,
    annualSaving,
    coverage,
    waterLevel,
    retirementReady,
    totalValue,
    shock: Math.max(...activeRisks.map((riskItem) => riskItem.id === "cycle-down" ? 0.75 : 0.45), 0),
  };
}

function composeRisk(activeRisks) {
  return activeRisks.reduce(
    (acc, item) => ({
      dividendMultiplier: acc.dividendMultiplier * (item.dividendMultiplier ?? 1),
      valueMultiplier: acc.valueMultiplier * (item.valueMultiplier ?? 1),
      rentMultiplier: acc.rentMultiplier * (item.rentMultiplier ?? 1),
      savingMultiplier: acc.savingMultiplier * (item.savingMultiplier ?? 1),
      cycleMultiplier: acc.cycleMultiplier * (item.cycleMultiplier ?? 1),
    }),
    {
      dividendMultiplier: 1,
      valueMultiplier: 1,
      rentMultiplier: 1,
      savingMultiplier: 1,
      cycleMultiplier: 1,
    },
  );
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
