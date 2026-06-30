export function computeCtr(clicks: number, impressions: number): number {
  return impressions > 0 ? clicks / impressions : 0;
}

export function computeCpc(spend: number, clicks: number): number {
  return clicks > 0 ? spend / clicks : 0;
}

export function computeRoas(conversionValue: number, spend: number): number {
  return spend > 0 ? conversionValue / spend : 0;
}
