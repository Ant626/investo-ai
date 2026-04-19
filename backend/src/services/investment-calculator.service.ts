import { PropertyListing, InvestmentAssumptions, InvestmentAnalysis } from '../types';

export function calculateInvestment(
  property: PropertyListing,
  assumptions: InvestmentAssumptions
): InvestmentAnalysis {
  const {
    monthlyRent,
    vacancyRatePercent,
    monthlyOperatingExpenses,
    downPaymentPercent,
    mortgageRatePercent,
    loanTermYears,
  } = assumptions;

  const { listingPrice, annualTaxes = 0, monthlyHOA = 0 } = property;

  const vacancyRate = vacancyRatePercent / 100;
  const annualGrossRent = monthlyRent * 12;
  const annualVacancyLoss = annualGrossRent * vacancyRate;
  const annualOperatingExpenses =
    monthlyOperatingExpenses * 12 + annualTaxes + monthlyHOA * 12;

  const noi = annualGrossRent - annualVacancyLoss - annualOperatingExpenses;
  const capRate = listingPrice > 0 ? (noi / listingPrice) * 100 : 0;
  const grm = annualGrossRent > 0 ? listingPrice / annualGrossRent : 0;
  const onePercentRulePass = monthlyRent >= listingPrice * 0.01;

  // Mortgage calculation
  const downPayment = listingPrice * (downPaymentPercent / 100);
  const loanAmount = listingPrice - downPayment;
  const monthlyRate = mortgageRatePercent / 100 / 12;
  const numPayments = loanTermYears * 12;

  let monthlyMortgagePayment = 0;
  if (monthlyRate > 0 && loanAmount > 0) {
    monthlyMortgagePayment =
      (loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, numPayments))) /
      (Math.pow(1 + monthlyRate, numPayments) - 1);
  }

  const annualDebtService = monthlyMortgagePayment * 12;
  const annualCashFlow = noi - annualDebtService;
  const totalCashInvested = downPayment + listingPrice * 0.03; // down + ~3% closing costs
  const cashOnCashReturn =
    totalCashInvested > 0 ? (annualCashFlow / totalCashInvested) * 100 : 0;

  const verdict: 'strong' | 'moderate' | 'weak' =
    capRate >= 8 ? 'strong' : capRate >= 5 ? 'moderate' : 'weak';

  return {
    capRate: parseFloat(capRate.toFixed(2)),
    noi: parseFloat(noi.toFixed(2)),
    grm: parseFloat(grm.toFixed(2)),
    onePercentRulePass,
    cashOnCashReturn: parseFloat(cashOnCashReturn.toFixed(2)),
    vacancyRate: vacancyRatePercent,
    annualDebtService: parseFloat(annualDebtService.toFixed(2)),
    monthlyMortgagePayment: parseFloat(monthlyMortgagePayment.toFixed(2)),
    totalCashInvested: parseFloat(totalCashInvested.toFixed(2)),
    verdict,
  };
}
