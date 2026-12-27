// mushroomGeminiV1: identify via gemini-api-server backend, no key in app.
import * as FileSystem from 'expo-file-system/legacy';

const IDENTIFY_API_URL = 'https://gemini-api-server-production-30c3c206.up.railway.app/identify-mushroom';

export interface GeminiSuggestion {
  name: string;
  scientificName: string;
  confidence: number;
  description?: string;
  edibility?: string;
}

export class GeminiService {
  static async identifyMushroom(imageUri: string, language: string = 'en'): Promise<GeminiSuggestion[]> {
    const imageBase64 = await FileSystem.readAsStringAsync(imageUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const mimeType = imageUri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    const res = await fetch(IDENTIFY_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, mimeType, language }),
    });
    if (!res.ok) throw new Error(`identify server ${res.status}`);
    const data = await res.json();
    if (data.provider !== 'gemini' || !Array.isArray(data.suggestions)) {
      throw new Error(data.errors?.[0] || 'identification failed');
    }
    return data.suggestions.map((s: any) => ({
      name: s.commonName || s.scientificName || 'Unknown',
      scientificName: s.scientificName || 'Unknown',
      confidence: Number(s.confidence) || 0,
      description: s.description || '',
      edibility: s.edibility || 'unknown',
    }));
  }
}
