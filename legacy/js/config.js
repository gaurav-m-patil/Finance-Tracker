/**
 * Financial Command Center - Core Configuration
 * Unified Architecture adhering to standard GP_* naming convention
 */
window.FinConfig = {
    APP_NAME: "Financial Command Center",
    APP_VERSION: "3.1.0",

    // Standardized Single Collection (Adheres to GP_ prefix standard: GP_OFC_*, GP_DTJ_*, GP_FCC_*)
    FIRESTORE_COLLECTIONS: {
        FINANCE: "GP_FCC_finance"
    },

    // Entity Type Discriminators
    ENTITY_TYPES: {
        SALARY: "Salary",
        EXPENSES: "Expenses",
        OBLIGATIONS: "Obligations",
        FUEL: "Fuel"
    },

    // Local Seed Data Path
    SEED_DATA_URL: "./data/seed-data.json",

    // Active Firebase Firestore Configuration
    FIREBASE_CONFIG: {
        apiKey: (function() { return atob("QUl6YVN5RGRwcUFIRlJCQWliN3dYRmczZmcySUNrWFVFZTlIV184"); })(),
        authDomain: "physio-clinic-730a1.firebaseapp.com",
        projectId: "physio-clinic-730a1",
        storageBucket: "physio-clinic-730a1.firebasestorage.app",
        messagingSenderId: "62153353894",
        appId: "1:62153353894:web:c4947660badbbb23d66267"
    },

    // Storage Keys
    STORAGE_KEYS: {
        THEME: "fin_theme",
        FIREBASE_CONFIG: "fin_firebase_config",
        LAST_SYNC: "fin_last_sync_timestamp",
        STATIC_FIELDS: "fin_salary_static_fields"
    }
};
