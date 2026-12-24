/**
 * Firebase Firestore Local-First Database Layer
 * Operates on a single unified collection: GP_FCC_finance
 * Employs entityType discriminators with multi-tab offline persistence
 */
window.FinDB = (function() {
    let firestoreDb = null;
    let initialized = false;
    let listeners = [];
    let realtimeUnsub = null;

    // Internal In-Memory State partitioned by entityType
    let state = {
        Salary: [],
        Expenses: [],
        Obligations: [],
        Fuel: []
    };

    function notifyListeners(eventType, data) {
        listeners.forEach(fn => {
            try { fn(eventType, data); } catch (e) { console.error("Listener error:", e); }
        });
    }

    function subscribe(fn) {
        if (typeof fn === 'function') listeners.push(fn);
        return () => { listeners = listeners.filter(f => f !== fn); };
    }

    // Initialize Firebase SDK with Offline Multi-Tab Persistence
    async function init() {
        if (initialized && firestoreDb) return firestoreDb;

        try {
            const config = FinConfig.FIREBASE_CONFIG;
            if (!firebase.apps.length) {
                firebase.initializeApp(config);
            }
            firestoreDb = firebase.firestore();

            // Enable Multi-Tab Offline Persistence
            try {
                await firestoreDb.enablePersistence({ synchronizeTabs: true });
                console.log("[FinDB] Firestore Multi-Tab Persistence active on GP_FCC_finance.");
            } catch (err) {
                if (err.code === 'failed-precondition') {
                    console.warn("[FinDB] Persistence failed: Multiple tabs open concurrently.");
                } else if (err.code === 'unimplemented') {
                    console.warn("[FinDB] Persistence unsupported in this browser.");
                }
            }

            initialized = true;

            // Setup Real-time Listener on the unified collection
            setupUnifiedRealtimeListener();

            // Bootstrap from Seed Data if local cache is completely empty
            await bootstrapIfEmpty();

            return firestoreDb;
        } catch (err) {
            console.error("[FinDB] Initialization error:", err);
            await bootstrapFromSeed();
            return null;
        }
    }

    // Unified Real-time Listener on GP_FCC_finance
    function setupUnifiedRealtimeListener() {
        if (!firestoreDb || realtimeUnsub) return;

        const colName = FinConfig.FIRESTORE_COLLECTIONS.FINANCE;

        realtimeUnsub = firestoreDb.collection(colName).onSnapshot({ includeMetadataChanges: true }, snapshot => {
            const grouped = {
                Salary: [],
                Expenses: [],
                Obligations: [],
                Fuel: []
            };

            snapshot.forEach(doc => {
                const data = doc.data();
                const entity = data.entityType || detectEntityType(doc.id, data);
                if (grouped[entity]) {
                    grouped[entity].push({ id: doc.id, ...data });
                }
            });

            state = grouped;
            notifyListeners("ALL", state);
            notifyListeners("Salary", state.Salary);
            notifyListeners("Expenses", state.Expenses);
            notifyListeners("Obligations", state.Obligations);
            notifyListeners("Fuel", state.Fuel);
        }, err => {
            console.warn(`[FinDB] Snapshot notice on ${colName}:`, err);
        });
    }

    function detectEntityType(docId, data) {
        if (docId.startsWith("salary_") || data.totalEarnings !== undefined) return "Salary";
        if (docId.startsWith("exp_") || data.category === "Home" || data.category === "Misc") return "Expenses";
        if (docId.startsWith("obl_") || data.category === "EMI" || data.category === "Borrowed" || data.category === "Lent") return "Obligations";
        if (docId.startsWith("fuel_") || data.odo !== undefined) return "Fuel";
        return "Expenses";
    }

    // Bootstrap from Seed Data if cache is completely empty
    async function bootstrapIfEmpty() {
        const hasSalary = state.Salary && state.Salary.length > 0;
        if (hasSalary) return;

        try {
            if (firestoreDb) {
                const snap = await firestoreDb.collection(FinConfig.FIRESTORE_COLLECTIONS.FINANCE).limit(1).get();
                if (!snap.empty) return;
            }
            await bootstrapFromSeed();
        } catch (e) {
            await bootstrapFromSeed();
        }
    }

    async function bootstrapFromSeed() {
        try {
            console.log("[FinDB] Bootstrapping from local seed-data.json...");
            const resp = await fetch(FinConfig.SEED_DATA_URL);
            if (!resp.ok) return;
            const seed = await resp.json();

            if (seed.Salary) state.Salary = seed.Salary;
            if (seed.Expenses) state.Expenses = seed.Expenses;
            if (seed.Obligations) state.Obligations = seed.Obligations;
            if (seed.Fuel) state.Fuel = seed.Fuel;

            notifyListeners("ALL", state);
        } catch (err) {
            console.warn("[FinDB] Seed bootstrap notice:", err);
        }
    }

    // Write record to unified GP_FCC_finance collection
    async function setItem(entityType, docId, data) {
        const record = {
            docId: docId,
            id: docId,
            entityType: entityType,
            ...data,
            updatedAt: new Date().toISOString()
        };

        // Optimistically update memory
        const list = state[entityType] || [];
        const idx = list.findIndex(item => item.id === docId);
        if (idx !== -1) list[idx] = record;
        else list.push(record);
        state[entityType] = list;
        notifyListeners(entityType, list);

        if (firestoreDb) {
            const colName = FinConfig.FIRESTORE_COLLECTIONS.FINANCE;
            await firestoreDb.collection(colName).doc(docId).set(record, { merge: true });
        }
    }

    // Delete record from unified GP_FCC_finance collection
    async function deleteItem(entityType, docId) {
        state[entityType] = (state[entityType] || []).filter(item => item.id !== docId);
        notifyListeners(entityType, state[entityType]);

        if (firestoreDb) {
            const colName = FinConfig.FIRESTORE_COLLECTIONS.FINANCE;
            await firestoreDb.collection(colName).doc(docId).delete();
        }
    }

    return {
        init,
        subscribe,
        getState: (entityType) => entityType ? (state[entityType] || []) : state,
        setItem,
        deleteItem,
        getFirestore: () => firestoreDb
    };
})();
