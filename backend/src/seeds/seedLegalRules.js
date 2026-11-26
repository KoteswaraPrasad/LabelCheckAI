import mongoose from "mongoose";
import dotenv from "dotenv";
import LegalRule from "../models/LegalRule.js";

dotenv.config();

/**
 * Standard statutory rules verified directly against:
 * Legal Metrology (Packaged Commodities) Rules, 2011 — Chapter II, Rule 6(1)
 */
export const verifiedLegalRules = [
    {
        ruleCode: "LMR-2011-R6-1-A",
        title: "Manufacturer / Packer / Importer Details",
        description: "The name and complete postal address of the manufacturer, or where the manufacturer is not the packer, the name and address of the manufacturer and packer, or in case of imported packages, the name and address of the importer.",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — Rule 6(1)(a)",
        applicableCategories: ["all"],
        fieldToCheck: "manufacturerDetails",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: false,
        explanationTemplate: "Rule 6(1)(a) requires every packaged commodity to declare the complete name and address of the manufacturer, packer, or importer."
    },
    {
        ruleCode: "LMR-2011-R6-1-B",
        title: "Generic or Common Commodity Name",
        description: "The common or generic name of the commodity contained in the package must be clearly declared.",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — Rule 6(1)(b)",
        applicableCategories: ["all"],
        fieldToCheck: "productName",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: false,
        explanationTemplate: "Rule 6(1)(b) requires the common or generic name of the product to be declared on the package."
    },
    {
        ruleCode: "LMR-2011-R6-1-C",
        title: "Net Quantity Declaration",
        description: "The net quantity in terms of the standard unit of weight or measure of the commodity contained in the package.",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — Rule 6(1)(c)",
        applicableCategories: ["all"],
        fieldToCheck: "netQuantity",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: false,
        explanationTemplate: "Rule 6(1)(c) mandates net quantity declaration using standard SI units (g, kg, ml, l, or number)."
    },
    {
        ruleCode: "LMR-2011-R6-1-D",
        title: "Date of Manufacture / Packing / Import",
        description: "The month and year in which the commodity is manufactured, packed or imported, except for packages containing commodities specified in Rule 26.",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — Rule 6(1)(d)",
        applicableCategories: ["all"],
        fieldToCheck: "manufactureDate",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: false,
        explanationTemplate: "Rule 6(1)(d) mandates month and year of manufacture or packing."
    },
    {
        ruleCode: "LMR-2011-R6-1-E",
        title: "Maximum Retail Price (MRP)",
        description: "The retail sale price of the package clearly indicating Maximum Retail Price (MRP) inclusive of all taxes.",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — Rule 6(1)(e)",
        applicableCategories: ["all"],
        fieldToCheck: "mrp",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: false,
        explanationTemplate: "Rule 6(1)(e) requires retail sale price clearly stated as 'Maximum Retail Price' or 'MRP Rs. / ₹ ... inclusive of all taxes'."
    },
    {
        ruleCode: "LMR-2011-R6-1-F",
        title: "Consumer Care Contact Information",
        description: "The name, address, telephone number, and e-mail address of the person or office that can be contacted in case of consumer complaints.",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — Rule 6(1)(f)",
        applicableCategories: ["all"],
        fieldToCheck: "consumerCare",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: false,
        explanationTemplate: "Rule 6(1)(f) requires consumer care telephone number, email, and postal address for complaints."
    },
    {
        ruleCode: "LMR-2011-R6-1-M",
        title: "Country of Origin Declaration",
        description: "Declaration of the country of origin or manufacture on all packaged commodities.",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — Rule 6(1)(m)",
        applicableCategories: ["all"],
        fieldToCheck: "countryOfOrigin",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: false,
        explanationTemplate: "Rule 6(1)(m) mandates declaration of the country of origin on every package."
    },
    {
        ruleCode: "LMR-2011-PV-NET-WEIGHT",
        title: "Physical Net Weight and Actual Measure Verification",
        description: "Verification of actual commodity weight against the declared net quantity under maximum permissible error guidelines (First Schedule).",
        legalReference: "Legal Metrology (Packaged Commodities) Rules, 2011 — First Schedule & Rule 24",
        applicableCategories: ["all"],
        fieldToCheck: "netQuantity",
        ruleType: "presence",
        validationConfig: {},
        severity: "mandatory",
        isActive: true,
        isVerified: true,
        requiresPhysicalVerification: true,
        explanationTemplate: "Actual package weight cannot be verified from packaging images and requires physical weighment."
    }
];

export const seedLegalRules = async () => {
    try {
        const mongoUri = process.env.MONGODB_URI || "mongodb://localhost:27017/labelcheckai";
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(mongoUri);
            console.log("Connected to MongoDB for Legal Rules seeding.");
        }

        console.log(`Seeding ${verifiedLegalRules.length} verified statutory rules...`);

        for (const rule of verifiedLegalRules) {
            await LegalRule.findOneAndUpdate(
                { ruleCode: rule.ruleCode },
                {
                    $set: {
                        ...rule,
                        version: 1
                    }
                },
                { upsert: true, new: true, setDefaultsOnInsert: true }
            );
            console.log(`✓ Seeded rule: [${rule.ruleCode}] ${rule.title}`);
        }

        console.log("Legal rules seeding completed successfully.");
    } catch (error) {
        console.error("Error seeding legal rules:", error);
        throw error;
    }
};

// If run directly from CLI
if (process.argv[1]?.endsWith("seedLegalRules.js")) {
    seedLegalRules()
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
}
