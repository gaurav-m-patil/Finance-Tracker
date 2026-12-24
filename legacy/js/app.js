/**
 * Financial Command Center - Application Controller (FinApp)
 * Seamlessly manages UI interactions, Reactive Live State, Form Controls, Drag-and-Drop, and Modals
 */
window.FinApp = (function() {
    let currentExpMonth = new Date().getMonth() + 1;
    let currentExpYear = new Date().getFullYear();
    let activeSettleRow = null;
    let sortableInstances = {};

    function hapticTap() { if (navigator.vibrate) navigator.vibrate(30); }
    function hapticSuccess() { if (navigator.vibrate) navigator.vibrate([50, 50, 50]); }
    function hapticError() { if (navigator.vibrate) navigator.vibrate([150, 50, 150]); }

        // Modern Floating Toast Engine
    function showToast(message, icon = "check_circle", type = "success") {
        const container = document.getElementById("toastContainer");
        if (!container) return;
        const toast = document.createElement("div");
        toast.className = "app-toast";
        const iconColor = type === "success" ? "var(--success)" : (type === "error" ? "var(--danger)" : "var(--primary)");
        toast.innerHTML = <span class="material-icons" style="font-size: 18px; color:  + iconColor + ;"> + icon + </span><span> + message + </span>;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateY(-10px)";
            toast.style.transition = "all 0.25s ease";
            setTimeout(() => toast.remove(), 250);
        }, 2200);
    }

    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    // Dynamic Theme Engine
    function initTheme() {
        const savedTheme = localStorage.getItem(FinConfig.STORAGE_KEYS.THEME) || 'light';
        document.documentElement.setAttribute('data-bs-theme', savedTheme);
        const icon = document.getElementById('themeIcon');
        if (icon) icon.innerText = savedTheme === 'dark' ? 'light_mode' : 'dark_mode';
    }

    function toggleTheme() {
        hapticTap();
        const current = document.documentElement.getAttribute('data-bs-theme') || 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-bs-theme', next);
        localStorage.setItem(FinConfig.STORAGE_KEYS.THEME, next);
        const icon = document.getElementById('themeIcon');
        if (icon) icon.innerText = next === 'dark' ? 'light_mode' : 'dark_mode';
    }

    // Tab Navigation
    function toggleSalarySubTab(view) {
        hapticTap();
        document.getElementById('salary-entry-pane').style.display = view === 'entry' ? 'block' : 'none';
        document.getElementById('salary-insights-pane').style.display = view === 'insights' ? 'block' : 'none';
        if (view === 'insights') renderSalaryInsights();
    }

    function toggleExpenseSubTab(view) {
        hapticTap();
        document.getElementById('expense-daily-pane').style.display = view === 'daily' ? 'block' : 'none';
        document.getElementById('expense-obl-pane').style.display = view === 'obl' ? 'block' : 'none';
        document.getElementById('expense-fuel-pane').style.display = view === 'fuel' ? 'block' : 'none';
        document.getElementById('expense-insights-pane').style.display = view === 'insights' ? 'block' : 'none';

        const monthNav = document.getElementById('global-exp-month-nav');
        if (view === 'insights') {
            const filter = document.getElementById('insightsFilter').value;
            monthNav.style.display = filter === 'all' ? 'none' : 'flex';
            renderExpenseInsights();
        } else {
            monthNav.style.display = 'flex';
            if (view === 'fuel') prepareFuelUI();
        }
    }

    function handleInsightsFilterChange() {
        hapticTap();
        const filter = document.getElementById('insightsFilter').value;
        const monthNav = document.getElementById('global-exp-month-nav');
        if (monthNav) monthNav.style.display = (filter === 'all') ? 'none' : 'flex';
        renderExpenseInsights();
    }

    async function changeExpMonth(offset) {
        hapticTap();
        currentExpMonth += offset;
        if (currentExpMonth > 12) { currentExpMonth = 1; currentExpYear++; }
        else if (currentExpMonth < 1) { currentExpMonth = 12; currentExpYear--; }

        updateExpMonthLabel();
        renderExpenses();
        renderObligations();
        if (document.getElementById('view-exp-insights') && document.getElementById('view-exp-insights').checked) {
            renderExpenseInsights();
        }
    }

    function updateExpMonthLabel() {
        const el = document.getElementById('expMonthLabel');
        if (el) el.innerText = `${FinMath.monthNames[currentExpMonth - 1]} ${currentExpYear}`;
    }

    function getActiveIsoMonth() {
        return `${currentExpYear}-${String(currentExpMonth).padStart(2, '0')}`;
    }

    function getActiveLegacyMonthYear() {
        return `${currentExpYear}-${currentExpMonth}`;
    }

    // SortableJS Lifecycle Manager (Fixes destroyed DOM listener leaks)
    function attachSortable(containerId, onEndCallback) {
        const el = document.getElementById(containerId);
        if (!el || typeof Sortable === 'undefined') return;

        // Destroy existing instance on this container if present
        if (sortableInstances[containerId]) {
            try { sortableInstances[containerId].destroy(); } catch (e) {}
            delete sortableInstances[containerId];
        }

        sortableInstances[containerId] = Sortable.create(el, {
            handle: '.drag-handle',
            animation: 150,
            ghostClass: 'sortable-ghost',
            fallbackTolerance: 3,
            onEnd: onEndCallback
        });
    }

    function initAllSortables() {
        ['Home', 'Misc'].forEach(cat => {
            attachSortable(`expense-list-${cat}`, () => debouncedAutoSaveExpenses());
        });
        ['EMI', 'Borrowed', 'Lent'].forEach(cat => {
            attachSortable(`expense-list-${cat}`, () => debouncedAutoSaveObligations());
        });
    }

    // Salary Insights Rendering
    function renderSalaryInsights() {
        const salaries = FinDB.getState('Salary');
        const metrics = FinMath.calculateSalaryInsights(salaries);

        document.getElementById("displayRecordRange").innerText = metrics.recordRange;
        document.getElementById("displayMonthCount").innerText = `${metrics.monthCount} Months Tracked`;
        document.getElementById("displayInHand").innerText = "₹ " + metrics.totalInHand.toLocaleString("en-IN");
        document.getElementById("displayTotalPF").innerText = "₹ " + metrics.totalPFCorpus.toLocaleString("en-IN");
        document.getElementById("displayEmpPF").innerText = "₹" + metrics.totalEmpPF.toLocaleString("en-IN");
        document.getElementById("displayEmployerPF").innerText = "₹" + metrics.totalEmployerPF.toLocaleString("en-IN");
        document.getElementById("displayInterestEarned").innerText = "₹" + metrics.totalInterestEarned.toLocaleString("en-IN");
        document.getElementById("displayPension").innerText = "₹" + metrics.totalPensionEPS.toLocaleString("en-IN");
        document.getElementById("displayTotalTax").innerText = "₹ " + metrics.totalTax.toLocaleString("en-IN");
        document.getElementById("displayGratuity").innerText = "₹ " + metrics.latestGratuity.toLocaleString("en-IN");
    }

    // Salary Form Auto-Fill & Submit
    async function handleSalaryDateInput() {
        const m = (document.getElementById("monthPart").value || "").toUpperCase().trim();
        const y = (document.getElementById("yearPart").value || "").trim();

        if (m.length === 3 && y.length === 4) {
            const salaries = FinDB.getState('Salary');
            const targetVal = FinMath.getSortValue(`${m}-${y}`);
            let prior = null;
            let maxPrior = 0;

            salaries.forEach(r => {
                const v = FinMath.getSortValue(r.monthYear);
                if (v < targetVal && v > maxPrior) {
                    maxPrior = v;
                    prior = r;
                }
            });

            if (!prior && salaries.length > 0) {
                const sorted = [...salaries].sort((a, b) => FinMath.getSortValue(a.monthYear) - FinMath.getSortValue(b.monthYear));
                prior = sorted[sorted.length - 1];
            }

            if (prior) {
                applyFetchedValue("empNumber", prior.empNumber);
                applyFetchedValue("bankName", prior.bankName);
                applyFetchedValue("bankAccount", prior.bankAccount);
                applyFetchedValue("grade", prior.grade);
                applyFetchedValue("uan", prior.uan);
                applyFetchedValue("taxRegime", prior.taxRegime || "New");
            }
        }
    }

    function applyFetchedValue(id, val) {
        const el = document.getElementById(id);
        if (!el) return;
        if (val) {
            el.value = val;
            el.classList.add('is-fetched');
        } else {
            el.value = "";
            el.classList.remove('is-fetched');
        }
    }

    function resetSalaryForm() {
        hapticTap();
        document.getElementById("salaryForm").reset();
        document.querySelectorAll('.is-fetched').forEach(el => el.classList.remove('is-fetched'));
        document.getElementById('monthPart').focus();
    }

    // Row Element Generator with Escape Injection Prevention
    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function createRowHtml(item) {
        const desc = item.desc || "";
        const amt = item.amt !== undefined && item.amt !== "" ? item.amt : "";
        const dateStr = item.date || "";
        const isDone = !!item.isDone;
        const category = item.category || "Misc";
        const isObligation = !!item.isObligation;
        const origin = item.origin || "";
        const isCarriedOver = !!item.isCarriedOver;
        const itemId = item.id || `item_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

        const row = document.createElement('div');
        row.className = `exp-row ${isDone ? 'is-done' : ''}`;
        row.setAttribute('data-id', itemId);
        row.setAttribute('data-category', category);
        row.setAttribute('data-origin', origin);
        if (isCarriedOver) row.setAttribute('data-carried-over', 'true');

        let btnHtml = '';
        if (isObligation && (category === 'Lent' || category === 'Borrowed')) {
            if (isDone) {
                btnHtml = `<button class="exp-checkbox btn-settle-done" onclick="FinApp.toggleOblDone(this)" type="button"><span class="material-icons" style="font-size: 16px;">check</span></button>`;
            } else {
                btnHtml = `<button class="btn-settle" onclick="FinApp.openSettleModal(this)" type="button">₹</button>`;
            }
        } else {
            const checkFunc = isObligation ? `FinApp.toggleOblDone(this)` : `FinApp.toggleExpDone(this)`;
            btnHtml = `<button class="exp-checkbox" onclick="${checkFunc}" type="button"><span class="material-icons" style="font-size: 16px;">check</span></button>`;
        }

        const dupeFunc = isObligation ? `FinApp.checkDuplicateRow(this, true)` : `FinApp.checkDuplicateRow(this, false)`;
        const uncheckFunc = isObligation ? `FinApp.smartUncheck(this, true)` : `FinApp.smartUncheck(this, false)`;
        const saveFunc = isObligation ? `FinApp.debouncedAutoSaveObligations()` : `FinApp.debouncedAutoSaveExpenses()`;
        const dateFunc = isObligation ? `FinApp.handleDateAutoFormat(this, event, true)` : `FinApp.handleDateAutoFormat(this, event, false)`;
        const calcFunc = isObligation ? `FinApp.calcObligationTotal()` : `FinApp.calcExpenseTotal()`;
        const dragHtml = isDone ? `<div style="flex: 0 0 24px;"></div>` : `<div class="drag-handle"><span class="material-icons" style="font-size: 18px;">drag_indicator</span></div>`;

        row.innerHTML = `
            ${btnHtml}
            <input type="text" class="exp-input exp-desc" placeholder="Item" style="flex: 2;" value="${escapeHtml(desc)}" onchange="${dupeFunc}; ${saveFunc}" oninput="${uncheckFunc}; ${saveFunc}">
            <input type="number" class="exp-input exp-amt" placeholder="₹0" style="width: 85px; text-align: right; padding-right: 4px; flex-shrink: 0;" value="${amt}" onchange="${dupeFunc}; ${saveFunc}" oninput="${uncheckFunc}; ${calcFunc}; ${saveFunc}" inputmode="numeric">
            <input type="text" class="exp-input exp-date" placeholder="DD-MMM" style="flex: 1.2; text-align: center;" value="${escapeHtml(dateStr)}" inputmode="numeric" oninput="${dateFunc}">
            ${dragHtml}
        `;
        return row;
    }

    // Render Daily Expenses for Active Month
    function renderExpenses() {
        updateExpMonthLabel();
        const activeIso = getActiveIsoMonth();
        const activeLegacy = getActiveLegacyMonthYear();
        const allExp = FinDB.getState('Expenses');

        const currentMonthItems = allExp.filter(item => {
            const m = item.isoMonth || item.monthYear;
            return m === activeIso || m === activeLegacy;
        });

        const cats = ['Home', 'Misc'];
        cats.forEach(cat => {
            const container = document.getElementById(`expense-list-${cat}`);
            const compContainer = document.getElementById(`expense-completed-${cat}`);
            if (!container || !compContainer) return;

            container.innerHTML = '';
            compContainer.innerHTML = '';

            const catItems = currentMonthItems.filter(item => (item.category || 'Misc') === cat);
            const pending = catItems.filter(item => !item.isDone);
            const completed = catItems.filter(item => item.isDone);

            if (pending.length === 0) {
                container.appendChild(createRowHtml({ category: cat, isObligation: false }));
            } else {
                pending.forEach(item => container.appendChild(createRowHtml({ ...item, isObligation: false })));
                const last = pending[pending.length - 1];
                if (last.desc || last.amt || last.date) {
                    container.appendChild(createRowHtml({ category: cat, isObligation: false }));
                }
            }

            let compTotal = 0;
            completed.forEach(item => {
                compTotal += parseFloat(item.amt) || 0;
                compContainer.appendChild(createRowHtml({ ...item, isObligation: false }));
            });

            const doneBadge = document.getElementById(`done-${cat}`);
            if (doneBadge) doneBadge.innerText = Math.round(compTotal).toLocaleString("en-IN");
        });

        calcExpenseTotal();
        attachSortable('expense-list-Home', () => debouncedAutoSaveExpenses());
        attachSortable('expense-list-Misc', () => debouncedAutoSaveExpenses());
    }

    // Render Obligations with Robust Carried-Over Identification
    function renderObligations() {
        const activeIso = getActiveIsoMonth();
        const activeLegacy = getActiveLegacyMonthYear();
        const allObls = FinDB.getState('Obligations');

        const currentMonthItems = allObls.filter(item => {
            const m = item.isoMonth || item.monthYear;
            return m === activeIso || m === activeLegacy;
        });

        // Resolve carried-over pending debts from historical months
        const currentSortVal = (currentExpYear * 100) + currentExpMonth;
        const carriedItems = [];

        allObls.forEach(item => {
            const m = item.isoMonth || item.monthYear || "";
            const parts = m.includes('_') ? m.split('_') : m.split('-');
            const y = parseInt(parts[0], 10) || parseInt(parts[1], 10);
            const mon = parseInt(parts[parts.length - 1], 10);
            const itemSortVal = (y * 100) + mon;

            if (itemSortVal < currentSortVal && !item.isDone && (item.category === 'Lent' || item.category === 'Borrowed')) {
                // Ensure duplicate names don't wipe each other: identification uses exact unique ID
                const alreadyIncluded = carriedItems.some(c => c.id === item.id);
                if (!alreadyIncluded) {
                    carriedItems.push({
                        ...item,
                        isCarriedOver: true,
                        origin: item.monthYear || item.isoMonth
                    });
                }
            }
        });

        const cats = ['EMI', 'Borrowed', 'Lent'];
        cats.forEach(cat => {
            const container = document.getElementById(`expense-list-${cat}`);
            const compContainer = document.getElementById(`expense-completed-${cat}`);
            if (!container || !compContainer) return;

            container.innerHTML = '';
            compContainer.innerHTML = '';

            const catCurrent = currentMonthItems.filter(item => item.category === cat);
            const catCarried = carriedItems.filter(item => item.category === cat);

            const pendingCurrent = catCurrent.filter(item => !item.isDone);
            const completedCurrent = catCurrent.filter(item => item.isDone);

            catCarried.forEach(item => container.appendChild(createRowHtml({ ...item, isObligation: true })));
            pendingCurrent.forEach(item => container.appendChild(createRowHtml({ ...item, isObligation: true })));

            const last = pendingCurrent[pendingCurrent.length - 1];
            if (!last || last.desc || last.amt || last.date) {
                container.appendChild(createRowHtml({ category: cat, isObligation: true }));
            }

            let compTotal = 0;
            completedCurrent.forEach(item => {
                compTotal += parseFloat(item.amt) || 0;
                compContainer.appendChild(createRowHtml({ ...item, isObligation: true }));
            });

            const doneBadge = document.getElementById(`done-${cat}`);
            if (doneBadge) doneBadge.innerText = Math.round(compTotal).toLocaleString("en-IN");
        });

        calcObligationTotal();
        attachSortable('expense-list-EMI', () => debouncedAutoSaveObligations());
        attachSortable('expense-list-Borrowed', () => debouncedAutoSaveObligations());
        attachSortable('expense-list-Lent', () => debouncedAutoSaveObligations());
    }

    // Totals Calculation
    function calcExpenseTotal() {
        let grandTotal = 0, pendingTotal = 0;
        let pendingCat = { "Home": 0, "Misc": 0 };

        document.querySelectorAll('#expense-daily-pane .exp-row').forEach(row => {
            const amt = parseFloat(row.querySelector('.exp-amt').value);
            const isDone = row.classList.contains('is-done');
            const cat = row.getAttribute('data-category');
            if (!isNaN(amt) && amt > 0) {
                grandTotal += amt;
                if (!isDone) {
                    pendingTotal += amt;
                    if (pendingCat[cat] !== undefined) pendingCat[cat] += amt;
                }
            }
        });

        document.getElementById('trackedDailyTotal').innerText = Math.round(grandTotal).toLocaleString("en-IN");
        document.getElementById('pendingDailyTotal').innerText = Math.round(pendingTotal).toLocaleString("en-IN");
        document.getElementById('headerSum-Home').innerText = Math.round(pendingCat["Home"]).toLocaleString("en-IN");
        document.getElementById('headerSum-Misc').innerText = Math.round(pendingCat["Misc"]).toLocaleString("en-IN");
    }

    function calcObligationTotal() {
        let grandTotal = 0, pendingTotal = 0;
        let pendingCat = { "EMI": 0, "Lent": 0, "Borrowed": 0 };

        document.querySelectorAll('#expense-obl-pane .exp-row').forEach(row => {
            const amt = parseFloat(row.querySelector('.exp-amt').value);
            const isDone = row.classList.contains('is-done');
            const cat = row.getAttribute('data-category');
            if (!isNaN(amt) && amt > 0) {
                grandTotal += amt;
                if (!isDone) {
                    pendingTotal += amt;
                    if (pendingCat[cat] !== undefined) pendingCat[cat] += amt;
                }
            }
        });

        document.getElementById('trackedOblTotal').innerText = Math.round(grandTotal).toLocaleString("en-IN");
        document.getElementById('pendingOblTotal').innerText = Math.round(pendingTotal).toLocaleString("en-IN");
        document.getElementById('headerSum-EMI').innerText = Math.round(pendingCat["EMI"]).toLocaleString("en-IN");
        document.getElementById('headerSum-Borrowed').innerText = Math.round(pendingCat["Borrowed"]).toLocaleString("en-IN");
        document.getElementById('headerSum-Lent').innerText = Math.round(pendingCat["Lent"]).toLocaleString("en-IN");
    }

    // Save Handlers directly to Firestore with Offline Guarantee
    async function autoSaveExpenses() {
        const activeIso = getActiveIsoMonth();
        const activeLegacy = getActiveLegacyMonthYear();

        const rows = document.querySelectorAll('#expense-daily-pane .exp-row');
        let order = 0;
        for (const row of rows) {
            const desc = row.querySelector('.exp-desc').value.trim();
            const amtStr = row.querySelector('.exp-amt').value.trim();
            const amt = amtStr ? parseFloat(amtStr) : 0;
            const date = row.querySelector('.exp-date').value.trim();
            const isDone = row.classList.contains('is-done');
            const category = row.getAttribute('data-category');
            let docId = row.getAttribute('data-id');

            if (desc || amtStr || date) {
                order++;
                if (!docId || docId.startsWith('item_')) {
                    docId = `exp_${activeIso}_${Date.now()}_${order}`;
                    row.setAttribute('data-id', docId);
                }
                const data = {
                    desc,
                    amt,
                    date,
                    isDone,
                    category,
                    monthYear: activeLegacy,
                    isoMonth: activeIso,
                    sortOrder: order
                };
                await FinDB.setItem('Expenses', docId, data);
            }
        }
    }

    async function autoSaveObligations() {
        const activeIso = getActiveIsoMonth();
        const activeLegacy = getActiveLegacyMonthYear();

        const rows = document.querySelectorAll('#expense-obl-pane .exp-row');
        let order = 0;
        for (const row of rows) {
            const desc = row.querySelector('.exp-desc').value.trim();
            const amtStr = row.querySelector('.exp-amt').value.trim();
            const amt = amtStr ? parseFloat(amtStr) : 0;
            const date = row.querySelector('.exp-date').value.trim();
            const isDone = row.classList.contains('is-done');
            const category = row.getAttribute('data-category');
            const isCarriedOver = row.getAttribute('data-carried-over') === 'true';
            const origin = row.getAttribute('data-origin') || activeLegacy;
            let docId = row.getAttribute('data-id');

            if (desc || amtStr || date) {
                order++;
                if (!docId || docId.startsWith('item_')) {
                    docId = `obl_${activeIso}_${Date.now()}_${order}`;
                    row.setAttribute('data-id', docId);
                }
                const data = {
                    desc,
                    amt,
                    date,
                    isDone,
                    category,
                    monthYear: isCarriedOver ? origin : activeLegacy,
                    isoMonth: isCarriedOver ? origin : activeIso,
                    originMonthYear: origin,
                    sortOrder: order
                };
                await FinDB.setItem('Obligations', docId, data);
            }
        }
    }

    const debouncedAutoSaveExpenses = debounce(autoSaveExpenses, 400);
    const debouncedAutoSaveObligations = debounce(autoSaveObligations, 400);

    // Auto-Row and Format Helpers
    function handleDateOnlyFormat(elem, event) {
        const isBackspace = event && event.inputType === 'deleteContentBackward';
        let val = elem.value.replace(/[^0-9-A-Z]/gi, '');
        if (isBackspace) return;
        let numVal = val.replace(/[^0-9]/g, '');
        if (numVal.length > 2) numVal = numVal.slice(0, 2);
        if (numVal.length === 2 && val.length <= 2) {
            const activeMonthShort = Object.keys(FinMath.monthMap).find(key => FinMath.monthMap[key] === currentExpMonth && key.length === 3) || "NOV";
            elem.value = `${numVal}-${activeMonthShort}`;
            setTimeout(() => elem.setSelectionRange(elem.value.length, elem.value.length), 0);
        }
    }

    function handleDateAutoFormat(elem, event, isObligation = false) {
        const isBackspace = event && event.inputType === 'deleteContentBackward';
        let val = elem.value.replace(/[^0-9-A-Z]/gi, '');

        if (isBackspace) {
            smartUncheck(elem, isObligation);
            if (isObligation) debouncedAutoSaveObligations(); else debouncedAutoSaveExpenses();
            return;
        }

        let numVal = val.replace(/[^0-9]/g, '');
        if (numVal.length > 2) numVal = numVal.slice(0, 2);

        if (numVal.length === 2 && val.length <= 2) {
            const activeMonthShort = Object.keys(FinMath.monthMap).find(key => FinMath.monthMap[key] === currentExpMonth && key.length === 3) || "NOV";
            elem.value = `${numVal}-${activeMonthShort}`;
            handleAutoRow(elem, isObligation);
            setTimeout(() => elem.setSelectionRange(elem.value.length, elem.value.length), 0);
        }

        smartUncheck(elem, isObligation);
        if (isObligation) debouncedAutoSaveObligations(); else debouncedAutoSaveExpenses();
    }

    function handleAutoRow(elem, isObligation) {
        const val = elem.value.trim();
        const row = elem.closest('.exp-row');
        const nextRow = row.nextElementSibling;
        const category = row.getAttribute('data-category');

        if (val.length >= 5 && !nextRow) {
            row.parentNode.appendChild(createRowHtml({ category, isObligation }));
        }
    }

    function smartUncheck(elem, isObligation = false) {
        const row = elem.closest('.exp-row');
        if (row && row.classList.contains('is-done')) {
            row.classList.remove('is-done');
            hapticTap();
            const btn = row.querySelector('.exp-checkbox');
            if (btn && btn.classList.contains('btn-settle-done')) {
                btn.classList.remove('btn-settle-done');
                btn.className = 'btn-settle';
                btn.innerHTML = '₹';
                btn.setAttribute('onclick', 'FinApp.openSettleModal(this)');
            }
        }
    }

    function checkDuplicateRow(elem, isObligation = false) {
        const row = elem.closest('.exp-row');
        const desc = row.querySelector('.exp-desc').value.trim().toLowerCase();
        const amt = parseFloat(row.querySelector('.exp-amt').value);
        const isDone = row.classList.contains('is-done');

        if (!desc || isNaN(amt) || isDone) return;
        const contextPaneId = isObligation ? '#expense-obl-pane' : '#expense-daily-pane';
        const allRows = Array.from(document.querySelectorAll(`${contextPaneId} .exp-row`));
        let duplicateFound = false;

        for (let r of allRows) {
            if (r === row) continue;
            const rDesc = r.querySelector('.exp-desc').value.trim().toLowerCase();
            const rAmt = parseFloat(r.querySelector('.exp-amt').value);
            const rIsDone = r.classList.contains('is-done');
            if (rDesc === desc && rAmt === amt && !rIsDone) {
                duplicateFound = true;
                break;
            }
        }

        if (duplicateFound) {
            hapticError();
            alert(`Duplicate Notice: A pending item for "${desc}" of ₹${amt} is already logged.`);
        }
    }

    async function toggleExpDone(btn) {
        hapticTap();
        btn.closest('.exp-row').classList.toggle('is-done');
        calcExpenseTotal();
        await autoSaveExpenses();
    }

    async function toggleOblDone(btn) {
        hapticTap();
        btn.closest('.exp-row').classList.toggle('is-done');
        calcObligationTotal();
        await autoSaveObligations();
    }

    // Modal Settlement
    function openSettleModal(btn) {
        hapticTap();
        activeSettleRow = btn.closest('.exp-row');
        const desc = activeSettleRow.querySelector('.exp-desc').value.trim();
        const amt = parseFloat(activeSettleRow.querySelector('.exp-amt').value);

        if (!desc || isNaN(amt)) return;

        document.getElementById('settleTitle').innerText = `Settle: ${desc}`;
        document.getElementById('settleAmt').value = '';
        document.getElementById('settleAmt').placeholder = `Max: ${amt}`;
        document.getElementById('settleDate').value = "";

        const modalElement = document.getElementById('settleModal');
        const modal = bootstrap.Modal.getOrCreateInstance(modalElement);
        modal.show();
    }

    async function confirmSettlement() {
        if (!activeSettleRow) return;

        const originalAmt = parseFloat(activeSettleRow.querySelector('.exp-amt').value);
        const paidAmtStr = document.getElementById('settleAmt').value;
        const paidAmt = paidAmtStr ? parseFloat(paidAmtStr) : 0;
        let settleDate = document.getElementById('settleDate').value.trim();
        const desc = activeSettleRow.querySelector('.exp-desc').value.trim();

        if (isNaN(paidAmt) || paidAmt <= 0) {
            alert("Please enter a valid amount.");
            return;
        }

        if (!confirm(`Confirm repayment log of ₹${paidAmt} for "${desc}"?`)) return;

        const category = activeSettleRow.getAttribute('data-category');
        const modalElement = document.getElementById('settleModal');
        bootstrap.Modal.getInstance(modalElement).hide();

        if (paidAmt >= originalAmt) {
            activeSettleRow.classList.add('is-done');
            if (settleDate) activeSettleRow.querySelector('.exp-date').value = settleDate;
        } else {
            const remaining = originalAmt - paidAmt;
            activeSettleRow.querySelector('.exp-amt').value = remaining;

            const receiptDesc = `Repaid: ${desc}`;
            const receiptDate = settleDate || "DONE";
            const receiptItem = {
                desc: receiptDesc,
                amt: paidAmt,
                date: receiptDate,
                isDone: true,
                category,
                isObligation: true
            };
            const receiptRow = createRowHtml(receiptItem);
            activeSettleRow.parentNode.insertBefore(receiptRow, activeSettleRow.nextSibling);
        }

        hapticSuccess();
        calcObligationTotal();
        await autoSaveObligations();
        renderObligations();
    }

    // Fuel Module UI & Live Baseline Mileage Calculation
    function prepareFuelUI() {
        const fuelData = FinDB.getState('Fuel');
        if (fuelData && fuelData.length > 0) {
            const sorted = [...fuelData].sort((a, b) => a.odo - b.odo);
            const last = sorted[sorted.length - 1];
            document.getElementById('fuelLastOdo').innerText = last.odo;
        }
    }

    function calcFuelLive() {
        const amt = parseFloat(document.getElementById('fuelAmount').value) || 0;
        const rate = parseFloat(document.getElementById('fuelRate').value) || 0;
        const currentOdo = parseFloat(document.getElementById('fuelOdo').value) || 0;
        const currentFTrip = parseFloat(document.getElementById('fuelFTrip').value) || 0;

        let liters = 0;
        if (amt > 0 && rate > 0) liters = amt / rate;
        document.getElementById('fuelLiveLiters').innerText = liters.toFixed(2) + " L";

        const fuelData = FinDB.getState('Fuel');
        if (fuelData.length > 0 && currentOdo > 0) {
            const sorted = [...fuelData].sort((a, b) => a.odo - b.odo);
            const lastEntry = sorted[sorted.length - 1];

            const lastOdo = lastEntry.odo || 0;
            const lastFTrip = lastEntry.fTrip || 0;
            const lastAmount = lastEntry.amount || 0;
            const lastRate = lastEntry.rate || 0;

            let lastLiters = 0;
            if (lastAmount > 0 && lastRate > 0) lastLiters = lastAmount / lastRate;

            const currentTrueReserve = currentOdo - currentFTrip;
            const lastTrueReserve = lastOdo - lastFTrip;
            const distance = currentTrueReserve - lastTrueReserve;

            if (distance > 0 && distance < 500 && lastLiters > 0 && currentOdo > lastOdo) {
                document.getElementById('fuelLiveMileage').innerText = (distance / lastLiters).toFixed(1) + " km/l";
            } else {
                document.getElementById('fuelLiveMileage').innerText = "-- km/l";
            }
        } else {
            document.getElementById('fuelLiveMileage').innerText = "-- km/l";
        }
    }

    const debouncedCalcFuelLive = debounce(calcFuelLive, 150);

    function resetFuelForm() {
        hapticTap();
        document.getElementById("fuelForm").reset();
        document.getElementById('fuelDate').value = "";
        document.getElementById('fuelLiveLiters').innerText = "0.0 L";
        document.getElementById('fuelLiveMileage').innerText = "-- km/l";
    }

    // Expense Insights Aggregator
    function renderExpenseInsights() {
        const filter = document.getElementById('insightsFilter').value;
        const allExp = FinDB.getState('Expenses');
        const allObl = FinDB.getState('Obligations');
        const allFuel = FinDB.getState('Fuel');

        const activeIso = getActiveIsoMonth();
        const activeLegacy = getActiveLegacyMonthYear();

        let rawExpData = [];
        let rawOblData = [];

        if (filter === 'all') {
            rawExpData = allExp;
            rawOblData = allObl;
        } else {
            rawExpData = allExp.filter(item => (item.isoMonth === activeIso || item.monthYear === activeLegacy));
            rawOblData = allObl.filter(item => (item.isoMonth === activeIso || item.monthYear === activeLegacy));
        }

        let catTotals = { "Fixed": 0, "Variable": 0, "LentPending": 0, "BorrowedPending": 0 };
        rawExpData.forEach(item => {
            const amt = parseFloat(item.amt) || 0;
            if (item.category === "Home" || item.category === "Misc") catTotals.Variable += amt;
        });

        rawOblData.forEach(item => {
            const amt = parseFloat(item.amt) || 0;
            if (item.category === "EMI") catTotals.Fixed += amt;
            else if (item.category === "Lent" && !item.isDone) catTotals.LentPending += amt;
            else if (item.category === "Borrowed" && !item.isDone) catTotals.BorrowedPending += amt;
        });

        const fuelMetrics = FinMath.calculateFuelMileage(allFuel, filter === 'all' ? null : activeLegacy);

        document.getElementById('insExpTitle').innerText = filter === 'all' ? "All-Time Liabilities vs Spend" : "Month Liabilities vs Spend";
        document.getElementById('insFuelTitle').innerText = filter === 'all' ? "All-Time Fuel Spent" : "Month Fuel Spent";

        document.getElementById('insTotalOutflow').innerText = "₹ " + Math.round(catTotals.Fixed + catTotals.Variable).toLocaleString("en-IN");
        document.getElementById('insTotalFuel').innerText = "₹ " + Math.round(fuelMetrics.totalFuelSpend).toLocaleString("en-IN");
        document.getElementById('insCatFixed').innerText = Math.round(catTotals.Fixed).toLocaleString("en-IN");
        document.getElementById('insCatVar').innerText = Math.round(catTotals.Variable).toLocaleString("en-IN");
        document.getElementById('insLent').innerText = "₹ " + Math.round(catTotals.LentPending).toLocaleString("en-IN");
        document.getElementById('insBorrowed').innerText = "₹ " + Math.round(catTotals.BorrowedPending).toLocaleString("en-IN");

        const tot = (catTotals.Fixed + catTotals.Variable) || 1;
        document.getElementById('barLiab').style.width = (catTotals.Fixed / tot * 100) + "%";
        document.getElementById('barVar').style.width = (catTotals.Variable / tot * 100) + "%";

        const milPrefix = filter === 'all' ? "Avg Lifetime Mileage: " : "Avg Month Mileage: ";
        if (fuelMetrics.avgMileage > 0) {
            document.getElementById('insAvgMileage').innerText = `${milPrefix}${fuelMetrics.avgMileage} km/l`;
        } else {
            document.getElementById('insAvgMileage').innerText = `${milPrefix}-- km/l`;
        }
    }

    // Cloud Synchronization Action
    async function forceSyncAll() {
        hapticTap();
        const btn = document.getElementById("syncDataBtn");
        const orig = btn.innerHTML;
        btn.innerHTML = `<span class="material-icons" style="font-size: 20px; animation: spin 1s linear infinite;">sync</span>`;

        await autoSaveExpenses();
        await autoSaveObligations();
        renderExpenses();
        renderObligations();
        renderSalaryInsights();

        setTimeout(() => {
            btn.innerHTML = orig;
            hapticSuccess();
        }, 800);
    }

    // Safe App Update (Clears service worker caches without destroying offline database)
    async function forceAppUpdate() {
        hapticTap();
        const btn = document.getElementById("updateAppBtn");
        btn.innerHTML = `<span class="material-icons" style="animation: spin 1s linear infinite;">sync</span>`;

        if ('caches' in window) {
            const names = await caches.keys();
            await Promise.all(names.map(name => caches.delete(name)));
        }
        if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.unregister()));
        }

        setTimeout(() => window.location.reload(true), 500);
    }

    // App Initialization
    async function init() {
        initTheme();
        updateExpMonthLabel();

        // Listen for data changes from Cloud Firestore & local persistence
        FinDB.subscribe((colKey) => {
            if (colKey === 'Salary' || colKey === 'ALL') renderSalaryInsights();
            if (colKey === 'Expenses' || colKey === 'ALL') renderExpenses();
            if (colKey === 'Obligations' || colKey === 'ALL') renderObligations();
            if (colKey === 'Fuel' || colKey === 'ALL') prepareFuelUI();
            if (document.getElementById('view-exp-insights') && document.getElementById('view-exp-insights').checked) {
                renderExpenseInsights();
            }
        });

        // Initialize Database
        await FinDB.init();

        renderSalaryInsights();
        renderExpenses();
        renderObligations();
        prepareFuelUI();

        // Register Service Worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js').catch(err => console.log('SW registration notice:', err));
        }

        // Setup Form Event Listeners
        setupEventListeners();
    }

    function setupEventListeners() {
        // Salary Month Input Listener
        const monthPart = document.getElementById("monthPart");
        const yearPart = document.getElementById("yearPart");
        if (monthPart && yearPart) {
            monthPart.addEventListener("input", function() {
                if (this.value.length === 3) yearPart.focus();
            });
            yearPart.addEventListener("input", debounce(handleSalaryDateInput, 300));
        }

        // Salary Form Submission
        const salForm = document.getElementById("salaryForm");
        if (salForm) {
            salForm.addEventListener("submit", async function(e) {
                e.preventDefault();
                const mPart = (document.getElementById("monthPart").value || "").toUpperCase().trim();
                const yPart = (document.getElementById("yearPart").value || "").trim();
                const combinedMonthYear = `${mPart}-${yPart}`;
                const parsed = FinMath.parseDateInfo(combinedMonthYear);
                const isoMonth = `${parsed.y}-${String(parsed.m).padStart(2, '0')}`;

                const salaries = FinDB.getState('Salary');
                if (salaries.some(row => row.monthYear && FinMath.getSortValue(row.monthYear) === FinMath.getSortValue(combinedMonthYear))) {
                    hapticError();
                    alert(`Record for ${combinedMonthYear} already exists!`);
                    return;
                }

                const btn = document.getElementById("submitBtn");
                const orig = btn.innerHTML;
                btn.innerHTML = `<span class="material-icons me-2" style="font-size: 20px; animation: spin 1s linear infinite;">sync</span> Saving...`;

                const payload = {
                    monthYear: combinedMonthYear,
                    isoMonth: isoMonth,
                    sortKey: (parsed.y * 100) + parsed.m,
                    bankName: document.getElementById("bankName").value.trim(),
                    bankAccount: document.getElementById("bankAccount").value.trim(),
                    empNumber: document.getElementById("empNumber").value.trim(),
                    grade: document.getElementById("grade").value.trim(),
                    uan: document.getElementById("uan").value.trim(),
                    taxRegime: document.getElementById("taxRegime").value,
                    totalEarnings: Number(document.getElementById("totalEarnings").value) || 0,
                    totalDeductions: Number(document.getElementById("totalDeductions").value) || 0,
                    employeePF: Number(document.getElementById("employeePF").value) || 0,
                    taxDeduction: Number(document.getElementById("taxDeduction").value) || 0,
                    gratuity: Number(document.getElementById("gratuity").value) || 0
                };

                await FinDB.setItem('Salary', isoMonth, payload);
                hapticSuccess();
                btn.innerHTML = `<span class="material-icons me-2">check_circle</span> Saved!`; showToast("Salary Logged to Cloud", "account_balance");
                btn.style.backgroundColor = "#10b981";

                renderSalaryInsights();
                setTimeout(() => {
                    btn.innerHTML = orig;
                    btn.style.backgroundColor = "";
                    resetSalaryForm();
                }, 1500);
            });
        }

        // Fuel Form Submission (Guarantees actual Refuel Year, not active Month-Nav year)
        const fuelForm = document.getElementById("fuelForm");
        if (fuelForm) {
            fuelForm.addEventListener("submit", async function(e) {
                e.preventDefault();
                const btn = document.getElementById("saveFuelBtn");
                const orig = btn.innerHTML;

                const fuelDateInput = document.getElementById('fuelDate').value.trim();
                if (fuelDateInput.length < 5) {
                    alert("Please enter a valid Refuel Date (e.g. 05-OCT)");
                    return;
                }

                // Parse accurate year from current calendar date
                const actualCalendarYear = new Date().getFullYear();
                const payloadDate = `${fuelDateInput}-${actualCalendarYear}`;
                const payloadOdo = parseFloat(document.getElementById('fuelOdo').value);
                const fuelData = FinDB.getState('Fuel');

                if (fuelData.some(f => f.odo === payloadOdo)) {
                    hapticError();
                    alert(`Duplicate Blocked: Fuel entry for ${payloadOdo} km already exists!`);
                    return;
                }

                btn.innerHTML = `<span class="material-icons me-2" style="font-size: 20px; animation: spin 1s linear infinite;">sync</span> Saving...`;

                const fTrip = parseFloat(document.getElementById('fuelFTrip').value) || 0;
                const amt = parseFloat(document.getElementById('fuelAmount').value) || 0;
                const rate = parseFloat(document.getElementById('fuelRate').value) || 0;
                const lit = rate > 0 ? Number((amt / rate).toFixed(2)) : 0;
                const activeLegacy = getActiveLegacyMonthYear();

                const payload = {
                    date: payloadDate,
                    monthYear: activeLegacy,
                    odo: payloadOdo,
                    fTrip: fTrip,
                    trueReserveOdo: payloadOdo - fTrip,
                    amount: amt,
                    rate: rate,
                    liters: lit,
                    sortOrder: fuelData.length + 1
                };

                const docId = `fuel_${Math.round(payloadOdo)}`;
                await FinDB.setItem('Fuel', docId, payload);

                hapticSuccess();
                btn.innerHTML = `<span class="material-icons me-2">check_circle</span> Logged!`; showToast("Fuel Refill Logged", "local_gas_station");
                btn.style.backgroundColor = "#10b981";

                setTimeout(() => {
                    btn.innerHTML = orig;
                    btn.style.backgroundColor = "";
                    resetFuelForm();
                    prepareFuelUI();
                    calcFuelLive();
                }, 1500);
            });
        }
    }

    return {
        init,
        toggleTheme,
        toggleSalarySubTab,
        toggleExpenseSubTab,
        handleInsightsFilterChange,
        changeExpMonth,
        resetSalaryForm,
        resetFuelForm,
        debouncedCalcFuelLive,
        handleDateOnlyFormat,
        handleDateAutoFormat,
        checkDuplicateRow,
        smartUncheck,
        toggleExpDone,
        toggleOblDone,
        openSettleModal,
        confirmSettlement,
        calcExpenseTotal,
        calcObligationTotal,
        debouncedAutoSaveExpenses,
        debouncedAutoSaveObligations,
        syncExpensesToCloud: autoSaveExpenses,
        syncObligationsToCloud: autoSaveObligations,
        forceSyncAll,
        forceAppUpdate
    };
})();

// Auto-boot on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    FinApp.init();
});
