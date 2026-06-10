export function toSceneModel(projection) {
  const maxValue = Math.max(...projection.assets.map((asset) => asset.value), 1);
  const maxIncome = Math.max(...projection.assets.map((asset) => asset.value * asset.yieldRate), 1);

  return {
    waterLevel: projection.waterLevel,
    coverage: projection.coverage,
    shock: projection.shock,
    retirementReady: projection.retirementReady,
    assets: projection.assets.map((asset, index) => {
      const currentIncome = asset.value * asset.yieldRate * Math.pow(1 + asset.dividendGrowth, projection.years);
      const imbalance = (asset.value / maxValue) / Math.max(0.08, currentIncome / maxIncome);

      return {
        id: asset.id,
        name: asset.name,
        type: asset.type,
        index,
        height: scale(asset.value / maxValue, 0.65, 2.9),
        radius: scale(asset.value / maxValue, 0.32, 0.72),
        pipeWidth: scale(currentIncome / maxIncome, 0.04, 0.18),
        flowSpeed: scale(asset.dividendGrowth + 0.03, 0.3, 1.4),
        waveLevel: asset.cyclicality,
        foundationStrength: asset.fcfCoverage,
        glow: asset.valuationComfort,
        imbalance,
        currentIncome,
      };
    }),
  };
}

function scale(value, min, max) {
  const normalized = Math.sqrt(Math.max(0, Math.min(1, value)));
  return min + normalized * (max - min);
}
