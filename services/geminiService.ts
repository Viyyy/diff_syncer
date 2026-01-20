import { GoogleGenAI } from "@google/genai";
import { DiffResult } from "../types";

const getClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("API Key not found");
    return new GoogleGenAI({ apiKey });
};

export const analyzeDiffWithAI = async (
    diffs: DiffResult, 
    leftYaml: string, 
    rightYaml: string,
    lang: 'en' | 'zh'
) => {
    try {
        const client = getClient();
        
        // Optimize payload: Only send the diff structure if possible, 
        // but for context, the full YAMLs might be needed if small.
        // Let's rely on the diff array primarily to save tokens.
        
        const prompt = `
        Act as a Senior DevOps Engineer. Analyze the following YAML configuration changes.
        
        Context:
        - The user is comparing two YAML configuration files.
        - Differences detected: ${JSON.stringify(diffs)}
        
        Task:
        1. Summarize the key changes in simple, human-readable language (${lang === 'zh' ? 'Chinese' : 'English'}).
        2. Highlight any potentially risky changes (e.g., deleted keys, significant value jumps).
        3. If there are new fields, explain what they likely represent based on their names.
        
        Output format: Markdown. Use bullet points. Be concise.
        `;

        const response = await client.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
            config: {
              thinkingConfig: { thinkingBudget: 0 } // Disable thinking for speed on simple summarization
            }
        });

        return response.text;
    } catch (error) {
        console.error("Gemini Analysis Error:", error);
        return lang === 'zh' ? "AI 分析服务暂时不可用。" : "AI Analysis service is temporarily unavailable.";
    }
};