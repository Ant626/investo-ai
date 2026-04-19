export interface PropertyListing {
  id: string;
  source: 'zillow' | 'redfin' | 'both';
  address: string;
  listingPrice: number;
  zestimate?: number;
  rentZestimate?: number;
  beds: number;
  baths: number;
  sqft: number;
  annualTaxes?: number;
  monthlyHOA?: number;
  daysOnMarket?: number;
  propertyType?: string;
  imageUrl?: string;
  listingUrl?: string;
}

export interface InvestmentAssumptions {
  monthlyRent: number;
  vacancyRatePercent: number;
  monthlyOperatingExpenses: number;
  downPaymentPercent: number;
  mortgageRatePercent: number;
  loanTermYears: number;
}

export interface InvestmentAnalysis {
  capRate: number;
  noi: number;
  grm: number;
  onePercentRulePass: boolean;
  cashOnCashReturn: number;
  vacancyRate: number;
  annualDebtService: number;
  monthlyMortgagePayment: number;
  totalCashInvested: number;
  verdict: 'strong' | 'moderate' | 'weak';
}

export interface AnalysisRequest {
  property: PropertyListing;
  assumptions: InvestmentAssumptions;
}
