// --- HELPER FUNCTIONS ---
function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function parseFormattedNumber(str) {
    return parseFloat(str.replace(/,/g, '')) || 0;
}

function formatInput(input) {
    let value = input.value.replace(/[^\d]/g, '');
    if (value) value = formatNumber(parseInt(value));
    input.value = value;
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// --- INPUT LISTENERS ---
document.getElementById('basicPay').addEventListener('input', function () { formatInput(this); });
document.getElementById('allowances').addEventListener('input', function () { formatInput(this); });
document.getElementById('deductions').addEventListener('input', function () { formatInput(this); });

// --- CALCULATION LOGIC ---
function calculatePAYE(taxableIncome, isResident, hasInsurance, hasDisability) {
    if (hasDisability && taxableIncome <= 150000) return 0;

    const personalRelief = isResident ? 2400 : 0;
    const insuranceRelief = hasInsurance ? 5000 : 0;

    let tax = 0;
    let income = taxableIncome;

    if (income > 800000) {
        tax += (income - 800000) * 0.35;
        income = 800000;
    }
    if (income > 500000) {
        tax += (income - 500000) * 0.325;
        income = 500000;
    }
    if (income > 32333) {
        tax += (income - 32333) * 0.30;
        income = 32333;
    }
    if (income > 24000) {
        tax += (income - 24000) * 0.25;
        income = 24000;
    }
    if (income > 0) {
        tax += income * 0.10;
    }

    return Math.max(0, tax - personalRelief - insuranceRelief);
}

function calculateNSSF(grossPay) {
    const tier1Max = 420;
    const tier2Max = 1740;
    if (grossPay <= 7000) return grossPay * 0.06;
    else if (grossPay <= 36000) return tier1Max + (grossPay - 7000) * 0.06;
    else return tier1Max + tier2Max;
}

function calculateSHIF(grossPay) {
    return Math.max(300, grossPay * 0.0275);
}

function calculateHousingLevy(grossPay) {
    return grossPay * 0.015;
}

// --- MAIN FORM HANDLER ---
document.getElementById('payrollForm').addEventListener('submit', async function (event) {
    event.preventDefault();

    // 1. Gather Inputs
    const employeeName = document.getElementById('employeeName').value.trim();
    const idNumber = document.getElementById('idNumber').value.trim();
    const month = document.getElementById('month').value;
    const year = parseInt(document.getElementById('year').value);
    const basicPay = parseFormattedNumber(document.getElementById('basicPay').value) || 0;
    const allowances = parseFormattedNumber(document.getElementById('allowances').value) || 0;
    const deductions = parseFormattedNumber(document.getElementById('deductions').value) || 0;
    const isResident = document.getElementById('isResident').checked;
    const hasInsurance = document.getElementById('hasInsurance').checked;
    const hasDisability = document.getElementById('hasDisability').checked;

    if (!employeeName || !idNumber) {
        showToast('Please enter Name and ID Number', 'error');
        return;
    }

    // 2. Calculate
    const grossPay = basicPay + allowances;
    const taxableIncome = Math.max(0, grossPay - deductions);

    const paye = calculatePAYE(taxableIncome, isResident, hasInsurance, hasDisability);
    const nssf = calculateNSSF(grossPay);
    const shif = calculateSHIF(grossPay);
    const housingLevy = calculateHousingLevy(grossPay);
    const totalDeductions = paye + nssf + shif + housingLevy + deductions;
    const netIncome = grossPay - totalDeductions;

    // 3. Update UI
    document.getElementById('employeeDisplay').textContent = `${employeeName} (#${idNumber})`;
    document.getElementById('grossIncome').textContent = `KES ${formatNumber(grossPay.toFixed(2))}`;
    document.getElementById('payeTax').textContent = `KES ${formatNumber(paye.toFixed(2))}`;
    document.getElementById('nssf').textContent = `KES ${formatNumber(nssf.toFixed(2))}`;
    document.getElementById('shif').textContent = `KES ${formatNumber(shif.toFixed(2))}`;
    document.getElementById('housingLevy').textContent = `KES ${formatNumber(housingLevy.toFixed(2))}`;
    document.getElementById('totalDeductions').textContent = `KES ${formatNumber(totalDeductions.toFixed(2))}`;
    document.getElementById('netIncome').textContent = `KES ${formatNumber(netIncome.toFixed(2))}`;

    const resultsCard = document.getElementById('resultsCard');
    resultsCard.classList.add('visible');

    // 4. Send to Backend
    const dataToSend = {
        name: employeeName,
        idNumber: idNumber,
        month: month,
        year: year,
        basicPay: basicPay,
        allowances: allowances,
        deductions: deductions,
        paye: paye,
        nssf: nssf,
        shif: shif,
        housingLevy: housingLevy,
        netIncome: netIncome
    };

    try {
        const response = await fetch('http://' + window.location.hostname + ':3000/api/save-calculation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataToSend)
        });

        const result = await response.json();

        if (result.success) {
            showToast('Calculation saved to database!', 'success');
        } else {
            showToast('Error: ' + result.message, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showToast('Could not connect to server. Is Node running?', 'error');
    }

    if (window.innerWidth < 1024) {
        resultsCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
});

// --- PDF GENERATION FUNCTION ---
function generatePDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // 1. Get Data
    const name = document.getElementById('employeeName').value;
    const id = document.getElementById('idNumber').value;
    const month = document.getElementById('month').value;
    const year = document.getElementById('year').value;

    const gross = document.getElementById('grossIncome').textContent;
    const paye = document.getElementById('payeTax').textContent;
    const nssf = document.getElementById('nssf').textContent;
    const shif = document.getElementById('shif').textContent;
    const housing = document.getElementById('housingLevy').textContent;
    const totalDed = document.getElementById('totalDeductions').textContent;
    const net = document.getElementById('netIncome').textContent;

    // 2. Check if calculated
    if (!name) {
        showToast('Please calculate first!', 'error');
        return;
    }

    // 3. Design PDF
    // Header
    doc.setFillColor(244, 114, 42);
    doc.rect(0, 0, 220, 40, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('KENYA PAYE TAX STATEMENT', 105, 20, { align: 'center' });

    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Period: ${month} ${year}`, 105, 30, { align: 'center' });

    // Body
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');

    let y = 60;
    doc.text(`Employee: ${name}`, 20, y);
    doc.text(`ID No: ${id}`, 150, y);

    y += 10;
    doc.setDrawColor(200, 200, 200);
    doc.line(20, y, 190, y);

    y += 15;
    doc.setFontSize(11);
    doc.setTextColor(100, 100, 100);
    doc.text('DESCRIPTION', 20, y);
    doc.text('AMOUNT (KES)', 150, y);

    y += 10;
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'normal');

    const printRow = (label, value, isBold = false, isRed = false) => {
        if (isBold) doc.setFont('helvetica', 'bold');
        else doc.setFont('helvetica', 'normal');

        if (isRed) doc.setTextColor(220, 38, 38);
        else doc.setTextColor(0, 0, 0);

        doc.text(label, 20, y);
        doc.text(value, 170, y, { align: 'right' });
        y += 10;
    };

    printRow('Gross Income', gross);
    printRow('PAYE Tax', paye, false, true);
    printRow('NSSF Contribution', nssf);
    printRow('SHIF (SHA)', shif);
    printRow('Housing Levy (1.5%)', housing);

    y += 5;
    doc.line(20, y, 190, y);

    y += 10;
    printRow('Total Deductions', totalDed, true, true);

    y += 5;
    doc.setFillColor(244, 114, 42);
    doc.rect(15, y - 5, 180, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text('NET INCOME', 20, y + 2);
    doc.text(net, 170, y + 2, { align: 'right' });

    // Footer
    y += 30;
    doc.setTextColor(150, 150, 150);
    doc.setFontSize(9);
    doc.text('Generated by Kenya PAYE Calculator', 105, y, { align: 'center' });
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 105, y + 5, { align: 'center' });

    // 4. Save
    doc.save(`${name}_Payslip_${month}_${year}.pdf`);
    showToast('PDF Downloaded!', 'success');
}

// Set current month on load
document.addEventListener('DOMContentLoaded', function () {
    const currentDate = new Date();
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    document.getElementById('month').value = monthNames[currentDate.getMonth()];
});