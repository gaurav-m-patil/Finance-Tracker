/**
 * Mathematical Engine & Normalization Utilities
 */
window.FinMath = (function() {
    const monthMap = { 
        "JAN":1, "FEB":2, "MAR":3, "APR":4, "MAY":5, "JUN":6, "JUL":7, "AUG":8, "SEP":9, "OCT":10, "NOV":11, "DEC":12,
        "JANUARY":1, "FEBRUARY":2, "MARCH":3, "APRIL":4, "MAY":5, "JUNE":6, "JULY":7, "AUGUST":8, "SEPTEMBER":9, "OCTOBER":10, "NOVEMBER":11, "DECEMBER":12 
    };

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

    function parseDateInfo(str) {
        if (!str) return { m: 0, y: 0 };
        let s = String(str).trim().toUpperCase().replace(/['"]/g, '');
        let parts = s.split(/[-/\s]+/);
        let m = 0, y = 0;
        for (let p of parts) {
            if (monthMap[p]) { m = monthMap[p]; } 
            else if (!isNaN(p) && p.length === 4) { y = parseInt(p, 10); } 
            else if (!isNaN(p) && p.length === 2 && parseInt(p, 10) > 12) { y = 2000 + parseInt(p, 10); }
        }
        if (m === 0 || y === 0) {
            for (let key in monthMap) { if (s.includes(key)) { m = monthMap[key]; break; } }
            let yearMatch = s.match(/\d{2,4}/g);
            if (yearMatch) {
                let yr = yearMatch[yearMatch.length - 1];
                y = yr.length === 2 ? 2000 + parseInt(yr, 10) : parseInt(yr, 10);
            }
        }
        return { m, y };
    }

    function getSortValue(str) { 
        let { m, y } = parseDateInfo(str); 
        return m === 0 ? 0 : (y * 100) + m; 
    }

    function formatShortDate(str) {
        let { m, y } = parseDateInfo(str); 
        if (m === 0) return "N/A";
        let mName = Object.keys(monthMap).find(key => monthMap[key] === m && key.length === 3) || "MON";
        return `${mName} '${String(y).slice(-2)}`;
    }

    // Historical EPFO Annual Interest Rates
    function getAnnualInterestRate(str) {
        let { m, y } = parseDateInfo(str); 
        if (m === 0 || isNaN(y)) return 0.0825;
        let fyStartYear = (m >= 4) ? y : y - 1;
        if (fyStartYear >= 2023) return 0.0825; // FY 2023-24, 2024-25, 2025-26: 8.25%
        if (fyStartYear === 2022) return 0.0815; // FY 2022-23: 8.15%
        if (fyStartYear === 2021) return 0.0810; // FY 2021-22: 8.10%
        if (fyStartYear === 2020) return 0.0850; // FY 2020-21: 8.50%
        return 0.0825;
    }

    /**
     * Corrected EPF Corpus & Financial Year Compounding
     * Statutary EPS Capping:
     * - Statutory Basic ceiling is ₹15,000 (12% = ₹1,800).
     * - EPS (8.33% of Basic) is strictly capped at ₹1,250.
     * - When empPF >= 1800, EPS is ₹1,250 and remainder goes to Employer PF.
     * - When empPF < 1800, EPS is empPF * (8.33 / 12), remainder to Employer PF.
     *
     * Correct Annual March Compounding:
     * - Interest accrues monthly on opening balance plus monthly additions.
     * - At March close (or end of recorded history), accrued interest compounds into balance.
     */
    function calculateSalaryInsights(salaryData) {
        if (!salaryData || salaryData.length === 0) {
            return {
                totalInHand: 0,
                totalPFCorpus: 0,
                totalEmpPF: 0,
                totalEmployerPF: 0,
                totalInterestEarned: 0,
                totalPensionEPS: 0,
                totalTax: 0,
                latestGratuity: 0,
                recordRange: "NO DATA",
                monthCount: 0
            };
        }

        let sorted = [...salaryData].sort((a, b) => getSortValue(a.monthYear) - getSortValue(b.monthYear));
        let totalInHand = 0, totalEmpPF = 0, totalEmployerPF = 0, totalPensionEPS = 0;
        let runningBalance = 0, accumulatedInterest = 0, totalLifetimeInterest = 0, totalTax = 0;

        sorted.forEach(row => {
            const earnings = Number(row.totalEarnings) || 0;
            const deductions = Number(row.totalDeductions) || 0;
            const tax = Number(row.taxDeduction) || 0;
            const empPF = Number(row.employeePF) || 0;
            const { m } = parseDateInfo(row.monthYear);

            totalInHand += (earnings - deductions);
            totalTax += tax;

            if (empPF > 0) {
                // Correct Statutory EPS formula
                let epsCut = (empPF >= 1800) ? 1250 : Math.round(empPF * (8.33 / 12));
                let employerPF = empPF - epsCut;

                totalEmpPF += empPF;
                totalEmployerPF += employerPF;
                totalPensionEPS += epsCut;

                // Monthly interest calculated on current month's opening balance
                const annualRate = getAnnualInterestRate(row.monthYear);
                accumulatedInterest += runningBalance * (annualRate / 12);

                // Add this month's EPF contributions (Employee + Employer share)
                runningBalance += (empPF + employerPF);
            }

            // At Financial Year Close (March), credit accumulated interest into running balance
            if (m === 3) {
                runningBalance += accumulatedInterest;
                totalLifetimeInterest += accumulatedInterest;
                accumulatedInterest = 0;
            }
        });

        // Add any remaining uncompounded interest for ongoing fiscal year
        const totalPFCorpus = runningBalance + accumulatedInterest;
        const totalInterestEarned = totalLifetimeInterest + accumulatedInterest;

        const startRecord = formatShortDate(sorted[0].monthYear);
        const endRecord = formatShortDate(sorted[sorted.length - 1].monthYear);

        return {
            totalInHand: Math.round(totalInHand),
            totalPFCorpus: Math.round(totalPFCorpus),
            totalEmpPF: Math.round(totalEmpPF),
            totalEmployerPF: Math.round(totalEmployerPF),
            totalInterestEarned: Math.round(totalInterestEarned),
            totalPensionEPS: Math.round(totalPensionEPS),
            totalTax: Math.round(totalTax),
            latestGratuity: Math.round(Number(sorted[sorted.length - 1].gratuity) || 0),
            recordRange: `${startRecord} to ${endRecord}`,
            monthCount: sorted.length
        };
    }

    /**
     * TVS Jupiter Ghost Baseline & Mileage Math
     * Guards against:
     * 1. Skipped refuels / out of order logs
     * 2. Zero F-Trip (refueling before reserve warning)
     * 3. Volume calculation from Rate & Amount
     */
    function calculateFuelMileage(fuelRecords, targetMonthYear = null) {
        if (!fuelRecords || fuelRecords.length < 2) {
            return { avgMileage: 0, totalFuelSpend: 0, totalDistance: 0, totalLiters: 0 };
        }

        const sorted = [...fuelRecords].sort((a, b) => a.odo - b.odo);
        let totalDistance = 0;
        let totalLiters = 0;
        let totalSpend = 0;

        for (let i = 1; i < sorted.length; i++) {
            const curr = sorted[i];
            const prev = sorted[i - 1];

            // If targetMonthYear is provided, filter calculations to that specific month
            if (targetMonthYear && curr.monthYear !== targetMonthYear) {
                continue;
            }

            totalSpend += (curr.amount || 0);

            const currFTrip = Number(curr.fTrip) || 0;
            const prevFTrip = Number(prev.fTrip) || 0;
            const prevAmount = Number(prev.amount) || 0;
            const prevRate = Number(prev.rate) || 0;

            let prevLiters = 0;
            if (prevAmount > 0 && prevRate > 0) {
                prevLiters = prevAmount / prevRate;
            }

            // True reserve = (Main Odo - F-Trip)
            const currentTrueReserve = curr.odo - currFTrip;
            const lastTrueReserve = prev.odo - prevFTrip;
            const distance = currentTrueReserve - lastTrueReserve;

            // Invariant guard: Distance must be realistic (positive, < 500km per tank)
            if (distance > 0 && distance < 500 && prevLiters > 0 && curr.odo > prev.odo) {
                totalDistance += distance;
                totalLiters += prevLiters;
            }
        }

        const avgMileage = totalLiters > 0 ? (totalDistance / totalLiters) : 0;
        return {
            avgMileage: Number(avgMileage.toFixed(1)),
            totalFuelSpend: totalSpend,
            totalDistance: Math.round(totalDistance),
            totalLiters: Number(totalLiters.toFixed(2))
        };
    }

    return {
        monthMap,
        monthNames,
        parseDateInfo,
        getSortValue,
        formatShortDate,
        getAnnualInterestRate,
        calculateSalaryInsights,
        calculateFuelMileage
    };
})();
