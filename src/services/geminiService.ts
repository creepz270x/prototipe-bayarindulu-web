import { GoogleGenAI, Type } from "@google/genai";

export interface ExtractedBillItem {
  name: string;
  price: number;
}

let aiInstance: any = null;

function getAI() {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("Gemini API Key is missing!");
    }
    aiInstance = new GoogleGenAI({ apiKey: key || "" });
  }
  return aiInstance;
}

export async function scanBillFromImage(base64Image: string, mimeType: string): Promise<ExtractedBillItem[]> {
  try {
    const ai = getAI();
    
    // Clean base64 string for mobile/webview compatibility
    let cleanBase64 = base64Image;
    if (base64Image.includes(',')) {
      cleanBase64 = base64Image.split(',')[1];
    }
    
    console.log(`Scanning bill. Image size: ${Math.round(cleanBase64.length / 1024)} KB. Mime: ${mimeType}`);
    
    const imagePart = {
      inlineData: {
        data: cleanBase64,
        mimeType: mimeType || 'image/jpeg',
      },
    };
    
    const textPart = {
      text: "Extract menu items and their prices from this receipt. Return as a clean JSON list of objects with 'name' and 'price' properties. Ignore taxes or totals.",
    };

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: {
                type: Type.STRING,
                description: "Name of the food or drink item",
              },
              price: {
                type: Type.NUMBER,
                description: "Price of the item",
              },
            },
            required: ["name", "price"],
          },
        },
      },
    });

    const text = response.text;
    if (!text) return [];
    
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return [];

    return parsed.map((item: any) => ({
      name: String(item.name || 'Item Luar').substring(0, 50),
      price: typeof item.price === 'number' ? item.price : Number(String(item.price || '0').replace(/[^0-9.-]+/g, "")) || 0
    }));
  } catch (error) {
    console.error("Error scanning bill:", error);
    throw error;
  }
}
