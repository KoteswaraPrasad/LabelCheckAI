
import axios from "axios";

const ML_URL = process.env.FASTAPI_ML_URL || "http://localhost:8000";
const ML_MODE = process.env.ML_SERVICE_MODE || "mock";

/**
 * Submit an extraction job to the ML service.
 */
export const submitToMlService = async (extraction, imageUrls) => {
    try {
        const response = await axios.post(
            `${ML_URL}/api/extract`,
            {
                imageUrls,
                extractionId: extraction._id.toString()
            },
            { timeout: 30000 }
        );

        return {
            success: true,
            data: {
                mlRequestId:
                    response.data.mlRequestId ||
                    response.data.requestId,
                status: response.data.status || "processing"
            }
        };
    } catch (error) {
        return {
            success: false,
            error:
                error.response?.data?.message ||
                error.message ||
                "Failed to submit to ML service"
        };
    }
};

/**
 * Check the status of an ML extraction job.
 */
export const checkMlJobStatus = async (mlRequestId) => {
    try {
        const response = await axios.get(
            `${ML_URL}/api/status/${encodeURIComponent(mlRequestId)}`,
            { timeout: 30000 }
        );

        return {
            success: true,
            data: {
                status: response.data.status,
                result: response.data.result || null
            }
        };
    } catch (error) {
        return {
            success: false,
            error:
                error.response?.data?.message ||
                error.message ||
                "Failed to check ML job status"
        };
    }
};

/**
 * Generate sample extraction data for development.
 * This is simulated data, not an actual ML result.
 */
export const getMockExtractionResult = async (imageUrls) => {
    try {
        await new Promise(resolve => setTimeout(resolve, 1500));

        return {
            success: true,
            data: {
                modelVersion: "mock-1.0.0",
                extractedFields: {
                    productName: {
                        value: "Whole Wheat Atta",
                        confidence: 0.95
                    },
                    brand: {
                        value: "Aashirvaad",
                        confidence: 0.97
                    },
                    netQuantity: {
                        value: "5",
                        unit: "kg",
                        confidence: 0.93
                    },
                    mrp: {
                        value: "295",
                        currency: "INR",
                        confidence: 0.91
                    },
                    mfgDate: {
                        value: "2026-08-15",
                        confidence: 0.88
                    },
                    expDate: {
                        value: "2027-02-15",
                        confidence: 0.87
                    },
                    ingredients: [
                        { value: "Whole Wheat Grain", confidence: 0.92 },
                        { value: "Fortified with Iron", confidence: 0.85 },
                        { value: "Folic Acid", confidence: 0.83 },
                        { value: "Vitamin B12", confidence: 0.81 }
                    ],
                    manufacturerName: {
                        value: "ITC Limited",
                        confidence: 0.96
                    },
                    manufacturerAddress: {
                        value:
                            "ITC Limited, Virginia House, 37 J.L. Nehru Road, Kolkata 700071",
                        confidence: 0.82
                    },
                    countryOfOrigin: {
                        value: "India",
                        confidence: 0.98
                    },
                    fssaiLicense: {
                        value: "10012011000125",
                        confidence: 0.89
                    },
                    nutritionalInfo: {
                        type: {
                            energy: "348 kcal",
                            protein: "12.1 g",
                            carbohydrates: "73.4 g",
                            totalFat: "1.7 g",
                            dietaryFibre: "11.4 g",
                            sodium: "4 mg"
                        },
                        confidence: 0.78
                    },
                    allergenInfo: {
                        value: "Contains: Wheat (Gluten)",
                        confidence: 0.86
                    },
                    vegetarianMark: {
                        value: "vegetarian",
                        confidence: 0.99
                    },
                    batchNumber: {
                        value: "B2026081500234",
                        confidence: 0.84
                    },
                    storageInstructions: {
                        value:
                            "Store in a cool and dry place. Keep away from direct sunlight.",
                        confidence: 0.79
                    },
                    customerCareInfo: {
                        value:
                            "Consumer Helpline: 1800-419-0202, Email: customercare@itc.in",
                        confidence: 0.77
                    },
                    declarations: {
                        value:
                            "This product is made from 100% whole wheat grain.",
                        confidence: 0.73
                    }
                },
                warnings: [
                    "Simulated extraction data. Not produced by an ML model."
                ],
                processingTimeMs: 1500,
                imagesProcessed: imageUrls?.length || 0
            }
        };
    } catch (error) {
        return {
            success: false,
            error: error.message || "Mock extraction failed"
        };
    }
};

export const isMockMode = () => ML_MODE === "mock";
