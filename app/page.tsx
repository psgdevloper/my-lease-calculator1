"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface LeaseInputs {
  leasePayment: number;
  leaseTerm: number;
  paymentFrequency: string;
  interestRate: number;
  commencementDate: string;
  fairValue: number;
  residualValue: number;
  initialDirectCosts: number;
  leaseType: string;
}

interface AmortizationRow {
  period: number;
  openingBalance: number;
  payment: number;
  interest: number;
  principal: number;
  closingBalance: number;
}

interface JournalEntry {
  date: string;
  account: string;
  debit: number;
  credit: number;
}

interface LesseeFinancialImpact {
  incomeStatement: {
    interestExpense: number;
    depreciationExpense: number;
    leaseExpense: number;
    totalExpense: number;
  };
  balanceSheet: {
    rouAsset: number;
    accumulatedDepreciation: number;
    netROUAsset: number;
    leaseLiability: number;
    currentLiability: number;
    nonCurrentLiability: number;
  };
  cashFlowStatement: {
    operatingActivities: number;
    financingActivities: number;
  };
}

interface LessorFinancialImpact {
  incomeStatement: {
    interestIncome: number;
    rentalIncome: number;
    depreciationExpense: number;
    gainOnSale: number;
    lossOnSale: number;
    totalIncome: number;
  };
  balanceSheet: {
    leaseReceivable: number;
    asset: number;
    accumulatedDepreciation: number;
    netAsset: number;
  };
  cashFlowStatement: {
    operatingActivities: number;
    investingActivities: number;
  };
}

export default function LeaseAccountingCalculator() {
  const [inputs, setInputs] = useState<LeaseInputs>({
    leasePayment: 10000,
    leaseTerm: 60,
    paymentFrequency: "annually",
    interestRate: 5,
    commencementDate: new Date().toISOString().split("T")[0],
    fairValue: 500000,
    residualValue: 50000,
    initialDirectCosts: 5000,
    leaseType: "finance",
  });

  const [calculated, setCalculated] = useState(false);
  const [amortization, setAmortization] = useState<AmortizationRow[]>([]);
  const [lesseeJournals, setLesseeJournals] = useState<JournalEntry[]>([]);
  const [lessorJournals, setLessorJournals] = useState<JournalEntry[]>([]);
  const [lesseeFinancialImpact, setLesseeFinancialImpact] = useState<LesseeFinancialImpact | null>(null);
  const [lessorFinancialImpact, setLessorFinancialImpact] = useState<LessorFinancialImpact | null>(null);
  const [selectedYear, setSelectedYear] = useState<number>(1);
  const [amortizationPeriods, setAmortizationPeriods] = useState<number>(4);

  const handleInputChange = (field: keyof LeaseInputs, value: string | number) => {
    setInputs((prev) => ({
      ...prev,
      [field]: value,
    }));
    setCalculated(false);
  };

  const getPeriodsPerYear = (): number => {
    switch (inputs.paymentFrequency) {
      case "monthly":
        return 12;
      case "quarterly":
        return 4;
      case "halfyearly":
        return 2;
      case "annually":
        return 1;
      default:
        return 12;
    }
  };

  const calculatePresentValue = (): number => {
    const periodsPerYear = getPeriodsPerYear();
    const rate = inputs.interestRate / 100 / periodsPerYear;
    const periods = inputs.leaseTerm;
    const payment = inputs.leasePayment;

    let pv = 0;
    for (let i = 1; i <= periods; i++) {
      pv += payment / Math.pow(1 + rate, i);
    }

    return pv;
  };

  const generateAmortizationSchedule = (): AmortizationRow[] => {
    const periodsPerYear = getPeriodsPerYear();
    const rate = inputs.interestRate / 100 / periodsPerYear;
    const schedule: AmortizationRow[] = [];
    let balance = calculatePresentValue();

    for (let period = 1; period <= inputs.leaseTerm; period++) {
      const interest = balance * rate;
      const principal = inputs.leasePayment - interest;
      const closingBalance = balance - principal;

      schedule.push({
        period,
        openingBalance: balance,
        payment: inputs.leasePayment,
        interest,
        principal,
        closingBalance,
      });

      balance = closingBalance;
    }

    return schedule;
  };

  const generateLesseeJournals = (): JournalEntry[] => {
    const pv = calculatePresentValue();
    const journals: JournalEntry[] = [];
    const date = inputs.commencementDate;

    // Initial Recognition (Same for both IFRS 16 and US GAAP ASC 842)
    journals.push({
      date,
      account: "Right-of-Use Asset",
      debit: pv + inputs.initialDirectCosts,
      credit: 0,
    });
    journals.push({
      date,
      account: "Lease Liability",
      debit: 0,
      credit: pv,
    });
    journals.push({
      date,
      account: "Cash",
      debit: 0,
      credit: inputs.initialDirectCosts,
    });

    const periodInterest = amortization[0]?.interest || 0;
    const frequencyLabel = inputs.paymentFrequency.charAt(0).toUpperCase() + inputs.paymentFrequency.slice(1);

    // Subsequent Measurement differs between Finance and Operating leases under US GAAP
    if (inputs.leaseType === "finance") {
      // Finance Lease (US GAAP) / All leases (IFRS 16): Separate interest and depreciation
      const periodDepreciation = (pv + inputs.initialDirectCosts) / inputs.leaseTerm;

      journals.push({
        date: frequencyLabel,
        account: "Interest Expense",
        debit: periodInterest,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Lease Liability",
        debit: inputs.leasePayment - periodInterest,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Cash",
        debit: 0,
        credit: inputs.leasePayment,
      });

      journals.push({
        date: frequencyLabel,
        account: "Depreciation Expense",
        debit: periodDepreciation,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Accumulated Depreciation - ROU Asset",
        debit: 0,
        credit: periodDepreciation,
      });
    } else {
      // Operating Lease (US GAAP only): Single lease expense on straight-line basis
      const totalLeaseExpense = inputs.leasePayment;

      journals.push({
        date: frequencyLabel,
        account: "Lease Expense",
        debit: totalLeaseExpense,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Lease Liability",
        debit: inputs.leasePayment - periodInterest,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Right-of-Use Asset",
        debit: 0,
        credit: totalLeaseExpense - inputs.leasePayment,
      });
      journals.push({
        date: frequencyLabel,
        account: "Cash",
        debit: 0,
        credit: inputs.leasePayment,
      });
    }

    return journals;
  };

  const generateLessorJournals = (): JournalEntry[] => {
    const pv = calculatePresentValue();
    const journals: JournalEntry[] = [];
    const date = inputs.commencementDate;

    if (inputs.leaseType === "finance") {
      journals.push({
        date,
        account: "Lease Receivable",
        debit: pv,
        credit: 0,
      });
      journals.push({
        date,
        account: "Asset",
        debit: 0,
        credit: inputs.fairValue,
      });
      // Only recognize gain/loss if PV differs from fair value
      if (pv > inputs.fairValue) {
        journals.push({
          date,
          account: "Gain on Sale",
          debit: 0,
          credit: pv - inputs.fairValue,
        });
      } else if (pv < inputs.fairValue) {
        journals.push({
          date,
          account: "Loss on Sale",
          debit: inputs.fairValue - pv,
          credit: 0,
        });
      }

      const periodInterest = amortization[0]?.interest || 0;
      const frequencyLabel = inputs.paymentFrequency.charAt(0).toUpperCase() + inputs.paymentFrequency.slice(1);

      journals.push({
        date: frequencyLabel,
        account: "Cash",
        debit: inputs.leasePayment,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Lease Receivable",
        debit: 0,
        credit: inputs.leasePayment - periodInterest,
      });
      journals.push({
        date: frequencyLabel,
        account: "Interest Income",
        debit: 0,
        credit: periodInterest,
      });
    } else {
      const frequencyLabel = inputs.paymentFrequency.charAt(0).toUpperCase() + inputs.paymentFrequency.slice(1);
      journals.push({
        date: frequencyLabel,
        account: "Cash",
        debit: inputs.leasePayment,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Rental Income",
        debit: 0,
        credit: inputs.leasePayment,
      });

      const periodDepreciation = (inputs.fairValue - inputs.residualValue) / inputs.leaseTerm;

      journals.push({
        date: frequencyLabel,
        account: "Depreciation Expense",
        debit: periodDepreciation,
        credit: 0,
      });
      journals.push({
        date: frequencyLabel,
        account: "Accumulated Depreciation",
        debit: 0,
        credit: periodDepreciation,
      });
    }

    return journals;
  };

  const calculateLesseeFinancialImpact = (year: number): LesseeFinancialImpact => {
    const pv = calculatePresentValue();
    const initialROUAsset = pv + inputs.initialDirectCosts;
    
    const startPeriod = (year - 1) * getPeriodsPerYear();
    const endPeriod = year * getPeriodsPerYear();
    const yearInterest = amortization.slice(startPeriod, endPeriod).reduce((sum, row) => sum + row.interest, 0);
    const yearPrincipal = amortization.slice(startPeriod, endPeriod).reduce((sum, row) => sum + row.principal, 0);
    
    let incomeStatement;
    let cashFlowStatement;
    
    if (inputs.leaseType === "finance") {
      const annualDepreciation = initialROUAsset / inputs.leaseTerm * getPeriodsPerYear();
      
      incomeStatement = {
        interestExpense: yearInterest,
        depreciationExpense: annualDepreciation,
        leaseExpense: 0,
        totalExpense: yearInterest + annualDepreciation,
      };
      
      cashFlowStatement = {
        operatingActivities: -yearInterest,
        financingActivities: -yearPrincipal,
      };
    } else {
      const annualLeaseExpense = inputs.leasePayment * getPeriodsPerYear();
      
      incomeStatement = {
        interestExpense: 0,
        depreciationExpense: 0,
        leaseExpense: annualLeaseExpense,
        totalExpense: annualLeaseExpense,
      };
      
      cashFlowStatement = {
        operatingActivities: -annualLeaseExpense,
        financingActivities: 0,
      };
    }
    
    const periodsInYear = getPeriodsPerYear();
    const endOfYearLiability = amortization[endPeriod - 1]?.closingBalance || pv;
    
    const currentPortion = amortization
      .slice(endPeriod, endPeriod + getPeriodsPerYear())
      .reduce((sum, row) => sum + row.principal, 0);
    
    const accumulatedDep = inputs.leaseType === "finance" 
      ? (initialROUAsset / inputs.leaseTerm * endPeriod)
      : amortization.slice(0, endPeriod).reduce((sum, row) => sum + (inputs.leasePayment - row.interest), 0);
    
    return {
      incomeStatement,
      balanceSheet: {
        rouAsset: initialROUAsset,
        accumulatedDepreciation: accumulatedDep,
        netROUAsset: initialROUAsset - accumulatedDep,
        leaseLiability: endOfYearLiability,
        currentLiability: currentPortion,
        nonCurrentLiability: endOfYearLiability - currentPortion,
      },
      cashFlowStatement,
    };
  };

  const calculateLessorFinancialImpact = (year: number): LessorFinancialImpact => {
    const pv = calculatePresentValue();
    
    const startPeriod = (year - 1) * getPeriodsPerYear();
    const endPeriod = year * getPeriodsPerYear();
    const yearInterest = amortization.slice(startPeriod, endPeriod).reduce((sum, row) => sum + row.interest, 0);
    const yearPrincipal = amortization.slice(startPeriod, endPeriod).reduce((sum, row) => sum + row.principal, 0);
    
    let incomeStatement;
    let balanceSheet;
    let cashFlowStatement;
    
    if (inputs.leaseType === "finance") {
      const gainOnSale = pv > inputs.fairValue ? pv - inputs.fairValue : 0;
      const lossOnSale = pv < inputs.fairValue ? inputs.fairValue - pv : 0;
      
      incomeStatement = {
        interestIncome: yearInterest,
        rentalIncome: 0,
        depreciationExpense: 0,
        gainOnSale: year === 1 ? gainOnSale : 0,
        lossOnSale: year === 1 ? lossOnSale : 0,
        totalIncome: yearInterest + (year === 1 ? gainOnSale - lossOnSale : 0),
      };
      
      const endOfYearReceivable = amortization[endPeriod - 1]?.closingBalance || pv;
      
      balanceSheet = {
        leaseReceivable: endOfYearReceivable,
        asset: 0,
        accumulatedDepreciation: 0,
        netAsset: 0,
      };
      
      cashFlowStatement = {
        operatingActivities: yearInterest,
        investingActivities: yearPrincipal,
      };
    } else {
      const annualRentalIncome = inputs.leasePayment * getPeriodsPerYear();
      const annualDepreciation = (inputs.fairValue - inputs.residualValue) / inputs.leaseTerm * getPeriodsPerYear();
      const accumulatedDep = (inputs.fairValue - inputs.residualValue) / inputs.leaseTerm * endPeriod;
      
      incomeStatement = {
        interestIncome: 0,
        rentalIncome: annualRentalIncome,
        depreciationExpense: annualDepreciation,
        gainOnSale: 0,
        lossOnSale: 0,
        totalIncome: annualRentalIncome - annualDepreciation,
      };
      
      balanceSheet = {
        leaseReceivable: 0,
        asset: inputs.fairValue,
        accumulatedDepreciation: accumulatedDep,
        netAsset: inputs.fairValue - accumulatedDep,
      };
      
      cashFlowStatement = {
        operatingActivities: annualRentalIncome - annualDepreciation,
        investingActivities: 0,
      };
    }
    
    return {
      incomeStatement,
      balanceSheet,
      cashFlowStatement,
    };
  };

  const handleCalculate = () => {
    const schedule = generateAmortizationSchedule();
    setAmortization(schedule);

    const lesseeEntries = generateLesseeJournals();
    setLesseeJournals(lesseeEntries);

    const lessorEntries = generateLessorJournals();
    setLessorJournals(lessorEntries);

    const lesseeImpact = calculateLesseeFinancialImpact(selectedYear);
    setLesseeFinancialImpact(lesseeImpact);

    const lessorImpact = calculateLessorFinancialImpact(selectedYear);
    setLessorFinancialImpact(lessorImpact);

    setCalculated(true);
  };

  const handleYearChange = (year: number) => {
    setSelectedYear(year);
    if (calculated && amortization.length > 0) {
      const lesseeImpact = calculateLesseeFinancialImpact(year);
      setLesseeFinancialImpact(lesseeImpact);

      const lessorImpact = calculateLessorFinancialImpact(year);
      setLessorFinancialImpact(lessorImpact);
    }
  };

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-foreground">
            Lease Accounting Calculator
          </h1>
          <p className="text-muted-foreground text-lg">
            IFRS 16 & US GAAP ASC 842 Compliance
          </p>
          <p className="text-sm text-muted-foreground">
            Created by Pranab Sengupta
          </p>
        </div>

        <Card className="border-border">
          <CardHeader className="bg-muted">
            <CardTitle className="text-2xl text-foreground">Lease Input Details</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label htmlFor="leasePayment" className="text-foreground">
                  Lease Payment Amount
                </Label>
                <Input
                  id="leasePayment"
                  type="number"
                  value={inputs.leasePayment}
                  onChange={(e) =>
                    handleInputChange("leasePayment", parseFloat(e.target.value))
                  }
                  className="border-border"
                  placeholder="Enter payment amount"
                />
                <p className="text-xs text-muted-foreground">Per period payment based on selected frequency</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="leaseTerm" className="text-foreground">
                  Lease Term (Periods)
                </Label>
                <Input
                  id="leaseTerm"
                  type="number"
                  value={inputs.leaseTerm}
                  onChange={(e) =>
                    handleInputChange("leaseTerm", parseInt(e.target.value))
                  }
                  className="border-border"
                  placeholder="Number of periods"
                />
                <p className="text-xs text-muted-foreground">Total number of payment periods</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="paymentFrequency" className="text-foreground">
                  Payment Frequency
                </Label>
                <Select
                  value={inputs.paymentFrequency}
                  onValueChange={(value) => handleInputChange("paymentFrequency", value)}
                >
                  <SelectTrigger className="border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="halfyearly">Half-Yearly</SelectItem>
                    <SelectItem value="annually">Annually</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="interestRate" className="text-foreground">
                  Incremental Borrowing Rate (%)
                </Label>
                <Input
                  id="interestRate"
                  type="number"
                  step="0.01"
                  value={inputs.interestRate}
                  onChange={(e) =>
                    handleInputChange("interestRate", parseFloat(e.target.value))
                  }
                  className="border-border"
                  placeholder="e.g., 6.00"
                />
                <p className="text-xs text-muted-foreground">Annual rate used for discounting lease payments</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="commencementDate" className="text-foreground">
                  Commencement Date
                </Label>
                <Input
                  id="commencementDate"
                  type="date"
                  value={inputs.commencementDate}
                  onChange={(e) => handleInputChange("commencementDate", e.target.value)}
                  className="border-border"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fairValue" className="text-foreground">
                  Fair Value of Underlying Asset
                </Label>
                <Input
                  id="fairValue"
                  type="number"
                  value={inputs.fairValue}
                  onChange={(e) =>
                    handleInputChange("fairValue", parseFloat(e.target.value))
                  }
                  className="border-border"
                  placeholder="Market value at commencement"
                />
                <p className="text-xs text-muted-foreground">Required for lessor accounting</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="residualValue" className="text-foreground">
                  Guaranteed Residual Value
                </Label>
                <Input
                  id="residualValue"
                  type="number"
                  value={inputs.residualValue}
                  onChange={(e) =>
                    handleInputChange("residualValue", parseFloat(e.target.value))
                  }
                  className="border-border"
                  placeholder="Expected value at end of lease"
                />
                <p className="text-xs text-muted-foreground">Estimated value at lease end (use 0 if none)</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="initialDirectCosts" className="text-foreground">
                  Initial Direct Costs
                </Label>
                <Input
                  id="initialDirectCosts"
                  type="number"
                  value={inputs.initialDirectCosts}
                  onChange={(e) =>
                    handleInputChange("initialDirectCosts", parseFloat(e.target.value))
                  }
                  className="border-border"
                  placeholder="Costs incurred at inception"
                />
                <p className="text-xs text-muted-foreground">Capitalized costs (e.g., legal fees, commissions)</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="leaseType" className="text-foreground">
                  Lease Classification
                </Label>
                <Select
                  value={inputs.leaseType}
                  onValueChange={(value) => handleInputChange("leaseType", value)}
                >
                  <SelectTrigger className="border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="finance">Finance Lease (Capital Lease)</SelectItem>
                    <SelectItem value="operating">Operating Lease</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Classification affects lessor and US GAAP treatment</p>
              </div>
            </div>

            <div className="mt-6">
              <Button
                onClick={handleCalculate}
                className="w-full md:w-auto bg-blue-600 text-white hover:bg-blue-700"
                size="lg"
              >
                Calculate Accounting Treatment
              </Button>
            </div>
          </CardContent>
        </Card>

        {calculated && (
          <>
            <Card className="border-border">
              <CardHeader className="bg-muted">
                <CardTitle className="text-2xl text-foreground">
                  Key Lease Metrics
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground font-medium">Present Value (PV)</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {formatCurrency(calculatePresentValue())}
                    </p>
                    <p className="text-xs text-muted-foreground">Initial lease liability</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground font-medium">Total Payments</p>
                    <p className="text-2xl font-bold text-foreground">
                      {formatCurrency(inputs.leasePayment * inputs.leaseTerm)}
                    </p>
                    <p className="text-xs text-muted-foreground">Sum of all lease payments</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground font-medium">Total Interest Cost</p>
                    <p className="text-2xl font-bold text-orange-600">
                      {formatCurrency(
                        inputs.leasePayment * inputs.leaseTerm - calculatePresentValue()
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">Finance charge over lease term</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground font-medium">Initial ROU Asset</p>
                    <p className="text-2xl font-bold text-green-600">
                      {formatCurrency(calculatePresentValue() + inputs.initialDirectCosts)}
                    </p>
                    <p className="text-xs text-muted-foreground">PV + initial direct costs</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Tabs defaultValue="lessee" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="lessee" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                  Lessee Accounting
                </TabsTrigger>
                <TabsTrigger value="lessor" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                  Lessor Accounting
                </TabsTrigger>
              </TabsList>

              <TabsContent value="lessee">
                <Card className="border-border">
                  <CardHeader className="bg-muted">
                    <CardTitle className="text-2xl text-foreground">
                      Lessee Accounting - IFRS 16 & US GAAP ASC 842
                      {inputs.leaseType === "operating" && (
                        <span className="text-sm font-normal text-muted-foreground ml-2">
                          (Operating Lease - US GAAP Only)
                        </span>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      <div className="mb-4 p-4 bg-blue-50 border-l-4 border-blue-600 rounded">
                        <p className="text-sm text-foreground">
                          <strong>Note:</strong> Under IFRS 16, all leases follow the same treatment. 
                          Under US GAAP ASC 842, {inputs.leaseType === "finance" ? "finance leases use this method" : "operating leases use simplified straight-line expense recognition"}.
                        </p>
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-foreground mb-3">
                          Initial Recognition Journal Entries
                        </h3>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-border">
                            <thead>
                              <tr className="bg-muted">
                                <th className="border border-border px-4 py-3 text-left text-foreground">
                                  Date
                                </th>
                                <th className="border border-border px-4 py-3 text-left text-foreground">
                                  Account
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Debit
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Credit
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {lesseeJournals.map((entry, idx) => (
                                <tr key={idx} className="hover:bg-muted/50">
                                  <td className="border border-border px-4 py-3 text-foreground">
                                    {entry.date}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-foreground">
                                    {entry.account}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {entry.debit > 0 ? formatCurrency(entry.debit) : "-"}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {entry.credit > 0 ? formatCurrency(entry.credit) : "-"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="mt-6">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-lg font-semibold text-foreground">
                            Lease Liability Amortization Schedule
                          </h3>
                          <div className="flex items-center gap-4">
                            <Label htmlFor="periodRange" className="text-foreground text-sm">
                              Show Periods: {amortizationPeriods}
                            </Label>
                            <input
                              id="periodRange"
                              type="range"
                              min="1"
                              max={inputs.leaseTerm}
                              value={amortizationPeriods}
                              onChange={(e) => setAmortizationPeriods(parseInt(e.target.value))}
                              className="w-48"
                            />
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-border">
                            <thead>
                              <tr className="bg-muted">
                                <th className="border border-border px-4 py-3 text-center text-foreground">
                                  Period
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Opening Balance
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Payment
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Interest
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Principal
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Closing Balance
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {amortization.slice(0, amortizationPeriods).map((row) => (
                                <tr key={row.period} className="hover:bg-muted/50">
                                  <td className="border border-border px-4 py-3 text-center text-foreground">
                                    {row.period}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {formatCurrency(row.openingBalance)}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {formatCurrency(row.payment)}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {formatCurrency(row.interest)}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {formatCurrency(row.principal)}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {formatCurrency(row.closingBalance)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="mt-6">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-lg font-semibold text-foreground">
                            Right-of-Use Asset Schedule {inputs.leaseType === "finance" ? "- Straight-Line Depreciation" : "- Amortization (Plug)"}
                          </h3>
                          <div className="flex items-center gap-4">
                            <Label className="text-foreground text-sm">
                              Show Periods: {amortizationPeriods}
                            </Label>
                            <input
                              type="range"
                              min="1"
                              max={inputs.leaseTerm}
                              value={amortizationPeriods}
                              onChange={(e) => setAmortizationPeriods(parseInt(e.target.value))}
                              className="w-48"
                            />
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-border">
                            <thead>
                              <tr className="bg-muted">
                                <th className="border border-border px-4 py-3 text-center text-foreground">
                                  Period
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Opening Balance
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  {inputs.leaseType === "finance" ? "Depreciation" : "Amortization"}
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Accumulated {inputs.leaseType === "finance" ? "Depreciation" : "Amortization"}
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Net Book Value
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {amortization.slice(0, amortizationPeriods).map((row) => {
                                const initialROUAsset = calculatePresentValue() + inputs.initialDirectCosts;
                                let periodDepreciation;
                                
                                if (inputs.leaseType === "finance") {
                                  // Finance Lease: Straight-line depreciation over lease term
                                  periodDepreciation = initialROUAsset / inputs.leaseTerm;
                                } else {
                                  // Operating Lease (US GAAP): ROU amortization = Lease Expense - Interest
                                  // This achieves straight-line total lease expense
                                  periodDepreciation = inputs.leasePayment - row.interest;
                                }
                                
                                const accumulatedDepreciation = periodDepreciation * row.period;
                                const netBookValue = initialROUAsset - accumulatedDepreciation;
                                
                                return (
                                  <tr key={row.period} className="hover:bg-muted/50">
                                    <td className="border border-border px-4 py-3 text-center text-foreground">
                                      {row.period}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(initialROUAsset)}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(periodDepreciation)}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(accumulatedDepreciation)}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(netBookValue)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="lessor">
                <Card className="border-border">
                  <CardHeader className="bg-muted">
                    <CardTitle className="text-2xl text-foreground">
                      Lessor Accounting - IFRS 16 & US GAAP ASC 842
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      <div className="mb-4 p-4 bg-accent rounded-lg">
                        <p className="text-sm text-accent-foreground">
                          <strong>Lease Classification:</strong>{" "}
                          {inputs.leaseType === "finance"
                            ? "Finance Lease (IFRS 16) / Sales-Type Lease (US GAAP)"
                            : "Operating Lease"}
                        </p>
                      </div>

                      <div>
                        <h3 className="text-lg font-semibold text-foreground mb-3">
                          Journal Entries
                        </h3>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-border">
                            <thead>
                              <tr className="bg-muted">
                                <th className="border border-border px-4 py-3 text-left text-foreground">
                                  Date
                                </th>
                                <th className="border border-border px-4 py-3 text-left text-foreground">
                                  Account
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Debit
                                </th>
                                <th className="border border-border px-4 py-3 text-right text-foreground">
                                  Credit
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {lessorJournals.map((entry, idx) => (
                                <tr key={idx} className="hover:bg-muted/50">
                                  <td className="border border-border px-4 py-3 text-foreground">
                                    {entry.date}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-foreground">
                                    {entry.account}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {entry.debit > 0 ? formatCurrency(entry.debit) : "-"}
                                  </td>
                                  <td className="border border-border px-4 py-3 text-right text-foreground">
                                    {entry.credit > 0 ? formatCurrency(entry.credit) : "-"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {inputs.leaseType === "finance" && (
                        <div className="mt-6">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-lg font-semibold text-foreground">
                              Lease Receivable Amortization
                            </h3>
                            <div className="flex items-center gap-4">
                              <Label className="text-foreground text-sm">
                                Show Periods: {amortizationPeriods}
                              </Label>
                              <input
                                type="range"
                                min="1"
                                max={inputs.leaseTerm}
                                value={amortizationPeriods}
                                onChange={(e) => setAmortizationPeriods(parseInt(e.target.value))}
                                className="w-48"
                              />
                            </div>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse border border-border">
                              <thead>
                                <tr className="bg-muted">
                                  <th className="border border-border px-4 py-3 text-center text-foreground">
                                    Period
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Opening Balance
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Payment Received
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Interest Income
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Principal
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Closing Balance
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {amortization.slice(0, amortizationPeriods).map((row) => (
                                  <tr key={row.period} className="hover:bg-muted/50">
                                    <td className="border border-border px-4 py-3 text-center text-foreground">
                                      {row.period}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(row.openingBalance)}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(row.payment)}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(row.interest)}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(row.principal)}
                                    </td>
                                    <td className="border border-border px-4 py-3 text-right text-foreground">
                                      {formatCurrency(row.closingBalance)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {inputs.leaseType === "operating" && (
                        <div className="mt-6">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-lg font-semibold text-foreground">
                              Lessor Asset Depreciation Schedule
                            </h3>
                            <div className="flex items-center gap-4">
                              <Label className="text-foreground text-sm">
                                Show Periods: {amortizationPeriods}
                              </Label>
                              <input
                                type="range"
                                min="1"
                                max={inputs.leaseTerm}
                                value={amortizationPeriods}
                                onChange={(e) => setAmortizationPeriods(parseInt(e.target.value))}
                                className="w-48"
                              />
                            </div>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse border border-border">
                              <thead>
                                <tr className="bg-muted">
                                  <th className="border border-border px-4 py-3 text-center text-foreground">
                                    Period
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Asset Cost
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Depreciation Expense
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Accumulated Depreciation
                                  </th>
                                  <th className="border border-border px-4 py-3 text-right text-foreground">
                                    Net Book Value
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {amortization.slice(0, amortizationPeriods).map((row) => {
                                  const periodDepreciation = (inputs.fairValue - inputs.residualValue) / inputs.leaseTerm;
                                  const accumulatedDepreciation = periodDepreciation * row.period;
                                  const netBookValue = inputs.fairValue - accumulatedDepreciation;
                                  
                                  return (
                                    <tr key={row.period} className="hover:bg-muted/50">
                                      <td className="border border-border px-4 py-3 text-center text-foreground">
                                        {row.period}
                                      </td>
                                      <td className="border border-border px-4 py-3 text-right text-foreground">
                                        {formatCurrency(inputs.fairValue)}
                                      </td>
                                      <td className="border border-border px-4 py-3 text-right text-foreground">
                                        {formatCurrency(periodDepreciation)}
                                      </td>
                                      <td className="border border-border px-4 py-3 text-right text-foreground">
                                        {formatCurrency(accumulatedDepreciation)}
                                      </td>
                                      <td className="border border-border px-4 py-3 text-right text-foreground">
                                        {formatCurrency(netBookValue)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            <Tabs defaultValue="lessee-impact" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="lessee-impact" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                  Lessee Financial Impact
                </TabsTrigger>
                <TabsTrigger value="lessor-impact" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">
                  Lessor Financial Impact
                </TabsTrigger>
              </TabsList>

              <TabsContent value="lessee-impact">
                {lesseeFinancialImpact && (
                  <Card className="border-border">
                    <CardHeader className="bg-muted">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-2xl text-foreground">
                          Lessee Financial Statement Impact
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          <Label htmlFor="yearSelectLessee" className="text-foreground text-sm">
                            Select Year:
                          </Label>
                          <Select
                            value={selectedYear.toString()}
                            onValueChange={(value) => handleYearChange(parseInt(value))}
                          >
                            <SelectTrigger className="w-32 border-border">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Array.from({ length: Math.ceil(inputs.leaseTerm / getPeriodsPerYear()) }, (_, i) => (
                                <SelectItem key={i + 1} value={(i + 1).toString()}>
                                  Year {i + 1}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <Card className="border-border shadow-sm">
                          <CardHeader className="bg-gradient-to-r from-blue-50 to-blue-100">
                            <CardTitle className="text-lg text-foreground flex items-center gap-2">
                              <span className="text-blue-600">📊</span> Income Statement Impact
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4">
                            <div className="space-y-3">
                              {inputs.leaseType === "finance" ? (
                                <>
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Interest Expense</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      {formatCurrency(lesseeFinancialImpact.incomeStatement.interestExpense)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Depreciation Expense</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      {formatCurrency(lesseeFinancialImpact.incomeStatement.depreciationExpense)}
                                    </span>
                                  </div>
                                </>
                              ) : (
                                <div className="flex justify-between border-b border-border pb-2">
                                  <span className="text-sm text-muted-foreground">Lease Expense</span>
                                  <span className="text-sm font-semibold text-foreground">
                                    {formatCurrency(lesseeFinancialImpact.incomeStatement.leaseExpense)}
                                  </span>
                                </div>
                              )}
                              <div className="flex justify-between pt-2">
                                <span className="text-sm font-bold text-foreground">Total Expense</span>
                                <span className="text-sm font-bold text-destructive">
                                  ({formatCurrency(lesseeFinancialImpact.incomeStatement.totalExpense)})
                                </span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="border-border shadow-sm">
                          <CardHeader className="bg-gradient-to-r from-green-50 to-green-100">
                            <CardTitle className="text-lg text-foreground flex items-center gap-2">
                              <span className="text-green-600">📈</span> Balance Sheet Impact
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4">
                            <div className="space-y-3">
                              <div className="border-b border-border pb-2">
                                <p className="text-xs font-semibold text-muted-foreground mb-2">Assets</p>
                                <div className="flex justify-between text-sm">
                                  <span className="text-muted-foreground">ROU Asset</span>
                                  <span className="font-semibold text-foreground">
                                    {formatCurrency(lesseeFinancialImpact.balanceSheet.rouAsset)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-muted-foreground">Accumulated Depreciation</span>
                                  <span className="font-semibold text-foreground">
                                    ({formatCurrency(lesseeFinancialImpact.balanceSheet.accumulatedDepreciation)})
                                  </span>
                                </div>
                                <div className="flex justify-between text-sm font-bold pt-1">
                                  <span className="text-foreground">Net ROU Asset</span>
                                  <span className="text-foreground">
                                    {formatCurrency(lesseeFinancialImpact.balanceSheet.netROUAsset)}
                                  </span>
                                </div>
                              </div>
                              <div className="pt-2">
                                <p className="text-xs font-semibold text-muted-foreground mb-2">Liabilities</p>
                                <div className="flex justify-between text-sm">
                                  <span className="text-muted-foreground">Current Liability</span>
                                  <span className="font-semibold text-foreground">
                                    {formatCurrency(lesseeFinancialImpact.balanceSheet.currentLiability)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-muted-foreground">Non-Current Liability</span>
                                  <span className="font-semibold text-foreground">
                                    {formatCurrency(lesseeFinancialImpact.balanceSheet.nonCurrentLiability)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-sm font-bold pt-1">
                                  <span className="text-foreground">Total Lease Liability</span>
                                  <span className="text-foreground">
                                    {formatCurrency(lesseeFinancialImpact.balanceSheet.leaseLiability)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="border-border shadow-sm">
                          <CardHeader className="bg-gradient-to-r from-purple-50 to-purple-100">
                            <CardTitle className="text-lg text-foreground flex items-center gap-2">
                              <span className="text-purple-600">💰</span> Cash Flow Impact
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4">
                            <div className="space-y-3">
                              {inputs.leaseType === "finance" ? (
                                <>
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Operating Activities</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      {formatCurrency(lesseeFinancialImpact.cashFlowStatement.operatingActivities)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Financing Activities</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      {formatCurrency(lesseeFinancialImpact.cashFlowStatement.financingActivities)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between pt-2">
                                    <span className="text-sm font-bold text-foreground">Net Cash Impact</span>
                                    <span className="text-sm font-bold text-destructive">
                                      ({formatCurrency(
                                        Math.abs(lesseeFinancialImpact.cashFlowStatement.operatingActivities + 
                                        lesseeFinancialImpact.cashFlowStatement.financingActivities)
                                      )})
                                    </span>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Operating Activities</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      {formatCurrency(lesseeFinancialImpact.cashFlowStatement.operatingActivities)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between pt-2">
                                    <span className="text-sm font-bold text-foreground">Net Cash Impact</span>
                                    <span className="text-sm font-bold text-destructive">
                                      ({formatCurrency(Math.abs(lesseeFinancialImpact.cashFlowStatement.operatingActivities))})
                                    </span>
                                  </div>
                                </>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="lessor-impact">
                {lessorFinancialImpact && (
                  <Card className="border-border">
                    <CardHeader className="bg-muted">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-2xl text-foreground">
                          Lessor Financial Statement Impact
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          <Label htmlFor="yearSelectLessor" className="text-foreground text-sm">
                            Select Year:
                          </Label>
                          <Select
                            value={selectedYear.toString()}
                            onValueChange={(value) => handleYearChange(parseInt(value))}
                          >
                            <SelectTrigger className="w-32 border-border">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Array.from({ length: Math.ceil(inputs.leaseTerm / getPeriodsPerYear()) }, (_, i) => (
                                <SelectItem key={i + 1} value={(i + 1).toString()}>
                                  Year {i + 1}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <Card className="border-border shadow-sm">
                          <CardHeader className="bg-gradient-to-r from-blue-50 to-blue-100">
                            <CardTitle className="text-lg text-foreground flex items-center gap-2">
                              <span className="text-blue-600">📊</span> Income Statement Impact
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4">
                            <div className="space-y-3">
                              {inputs.leaseType === "finance" ? (
                                <>
                                  {lessorFinancialImpact.incomeStatement.gainOnSale > 0 && (
                                    <div className="flex justify-between border-b border-border pb-2">
                                      <span className="text-sm text-muted-foreground">Gain on Sale</span>
                                      <span className="text-sm font-semibold text-green-600">
                                        {formatCurrency(lessorFinancialImpact.incomeStatement.gainOnSale)}
                                      </span>
                                    </div>
                                  )}
                                  {lessorFinancialImpact.incomeStatement.lossOnSale > 0 && (
                                    <div className="flex justify-between border-b border-border pb-2">
                                      <span className="text-sm text-muted-foreground">Loss on Sale</span>
                                      <span className="text-sm font-semibold text-destructive">
                                        ({formatCurrency(lessorFinancialImpact.incomeStatement.lossOnSale)})
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Interest Income</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      {formatCurrency(lessorFinancialImpact.incomeStatement.interestIncome)}
                                    </span>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Rental Income</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      {formatCurrency(lessorFinancialImpact.incomeStatement.rentalIncome)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between border-b border-border pb-2">
                                    <span className="text-sm text-muted-foreground">Depreciation Expense</span>
                                    <span className="text-sm font-semibold text-foreground">
                                      ({formatCurrency(lessorFinancialImpact.incomeStatement.depreciationExpense)})
                                    </span>
                                  </div>
                                </>
                              )}
                              <div className="flex justify-between pt-2">
                                <span className="text-sm font-bold text-foreground">Total Income</span>
                                <span className="text-sm font-bold text-green-600">
                                  {formatCurrency(lessorFinancialImpact.incomeStatement.totalIncome)}
                                </span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="border-border shadow-sm">
                          <CardHeader className="bg-gradient-to-r from-green-50 to-green-100">
                            <CardTitle className="text-lg text-foreground flex items-center gap-2">
                              <span className="text-green-600">📈</span> Balance Sheet Impact
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4">
                            <div className="space-y-3">
                              {inputs.leaseType === "finance" ? (
                                <div>
                                  <p className="text-xs font-semibold text-muted-foreground mb-2">Assets</p>
                                  <div className="flex justify-between text-sm font-bold">
                                    <span className="text-foreground">Lease Receivable</span>
                                    <span className="text-foreground">
                                      {formatCurrency(lessorFinancialImpact.balanceSheet.leaseReceivable)}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <p className="text-xs font-semibold text-muted-foreground mb-2">Assets</p>
                                  <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Leased Asset (Cost)</span>
                                    <span className="font-semibold text-foreground">
                                      {formatCurrency(lessorFinancialImpact.balanceSheet.asset)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Accumulated Depreciation</span>
                                    <span className="font-semibold text-foreground">
                                      ({formatCurrency(lessorFinancialImpact.balanceSheet.accumulatedDepreciation)})
                                    </span>
                                  </div>
                                  <div className="flex justify-between text-sm font-bold pt-1">
                                    <span className="text-foreground">Net Asset Value</span>
                                    <span className="text-foreground">
                                      {formatCurrency(lessorFinancialImpact.balanceSheet.netAsset)}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="border-border shadow-sm">
                          <CardHeader className="bg-gradient-to-r from-purple-50 to-purple-100">
                            <CardTitle className="text-lg text-foreground flex items-center gap-2">
                              <span className="text-purple-600">💰</span> Cash Flow Impact
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4">
                            <div className="space-y-3">
                              <div className="flex justify-between border-b border-border pb-2">
                                <span className="text-sm text-muted-foreground">Operating Activities</span>
                                <span className="text-sm font-semibold text-foreground">
                                  {formatCurrency(lessorFinancialImpact.cashFlowStatement.operatingActivities)}
                                </span>
                              </div>
                              {inputs.leaseType === "finance" && (
                                <div className="flex justify-between border-b border-border pb-2">
                                  <span className="text-sm text-muted-foreground">Investing Activities</span>
                                  <span className="text-sm font-semibold text-foreground">
                                    {formatCurrency(lessorFinancialImpact.cashFlowStatement.investingActivities)}
                                  </span>
                                </div>
                              )}
                              <div className="flex justify-between pt-2">
                                <span className="text-sm font-bold text-foreground">Net Cash Impact</span>
                                <span className="text-sm font-bold text-green-600">
                                  {formatCurrency(
                                    lessorFinancialImpact.cashFlowStatement.operatingActivities + 
                                    lessorFinancialImpact.cashFlowStatement.investingActivities
                                  )}
                                </span>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            </Tabs>

            <Card className="border-border bg-accent">
              <CardHeader>
                <CardTitle className="text-xl text-accent-foreground">
                  Accounting Standards Reference
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-accent-foreground">
                  <div className="border-l-4 border-blue-600 pl-4">
                    <h4 className="font-bold mb-2 text-foreground">IFRS 16 - Leases (Lessee)</h4>
                    <p className="text-sm text-accent-foreground">
                      <strong>Single Model Approach:</strong> All leases are recognized on the balance sheet. 
                      Lessees recognize a right-of-use asset and lease liability at commencement. 
                      Subsequently, interest expense on the lease liability (effective interest method) and 
                      depreciation on the ROU asset (straight-line) are recognized separately in profit or loss.
                    </p>
                  </div>
                  <div className="border-l-4 border-green-600 pl-4">
                    <h4 className="font-bold mb-2 text-foreground">US GAAP ASC 842 - Leases (Lessee)</h4>
                    <p className="text-sm text-accent-foreground">
                      <strong>Dual Model Approach:</strong> Both lease types recognize ROU asset and lease liability.
                      <br/><br/>
                      <strong>Finance Lease:</strong> Similar to IFRS 16 - separate recognition of interest expense 
                      (effective interest method) and amortization expense (straight-line).
                      <br/><br/>
                      <strong>Operating Lease:</strong> Single lease expense on straight-line basis. The ROU asset 
                      is amortized as a "plug" figure (Lease Expense - Interest Expense) to achieve constant 
                      total expense each period.
                    </p>
                  </div>
                  <div className="border-l-4 border-purple-600 pl-4">
                    <h4 className="font-bold mb-2 text-foreground">Lessor Accounting</h4>
                    <p className="text-sm text-accent-foreground">
                      <strong>Finance Lease:</strong> Derecognize the asset and recognize lease receivable. 
                      Recognize selling profit/loss at commencement and interest income over the lease term.
                      <br/><br/>
                      <strong>Operating Lease:</strong> Continue to recognize the leased asset. Record rental 
                      income on straight-line basis and depreciate the asset over its useful life.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
