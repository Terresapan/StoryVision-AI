
import { GoogleGenAI, Type } from "@google/genai";
import { StoryboardFrame, AppMode, VisualStyle, AspectRatio } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Models
const TEXT_MODEL = "gemini-2.5-flash"; // For script analysis
const IMAGE_MODEL = "gemini-2.5-flash-image"; // "Nano Banana" for generation and editing

/**
 * Analyzes a script/text and breaks it down into storyboard frames, infographic panels, or presentation slides.
 */
export const analyzeScript = async (
  script: string, 
  mode: AppMode,
  style: VisualStyle,
  frameCount: number,
  url?: string,
  pdfData?: string
): Promise<Omit<StoryboardFrame, 'id' | 'isLoading'>[]> => {
  
  // Common instructions for JSON output
  const jsonInstruction = `
    RETURN FORMAT:
    You must return a valid JSON array of objects.
    Each object must have 'shotType', 'description', and 'visualPrompt'.
    Do not use Markdown code blocks (like \`\`\`json). Just return the raw JSON string.
  `;
  
  let systemPrompt = "";
  
  const contextDescription = "text, reference URL, or PDF document";

  if (mode === 'infographic') {
    systemPrompt = `
      You are an expert information designer and data viz specialist.
      Analyze the provided ${contextDescription} and break it down into a logical sequence of exactly ${frameCount} visual panels for an Infographic.
      For each panel, provide:
      1. 'shotType': The type of visualization (e.g., Bar Chart, Iconography, Flowchart, Map, Character Illustration).
      2. 'description': A brief explanation of the data or concept being shown.
      3. 'visualPrompt': A highly detailed visual description optimized for an AI image generator to create this infographic panel.
      
      Style Requirement: Ensure the visual descriptions strictly adhere to a "${style}" aesthetic.
      ${jsonInstruction}
    `;
  } else if (mode === 'slide') {
    systemPrompt = `
      You are an expert presentation designer and visual storyteller.
      Analyze the provided ${contextDescription} and break it down into a logical sequence of exactly ${frameCount} slides for a presentation deck.
      For each slide, provide:
      1. 'shotType': The layout type (e.g., Title Slide, Bullet Points, Split Screen, Quote, Big Number).
      2. 'description': The content and key message of the slide.
      3. 'visualPrompt': A highly detailed visual description optimized for an AI image generator to create a background or visual asset for this slide.
      
      Style Requirement: Ensure the visual descriptions strictly adhere to a "${style}" aesthetic.
      ${jsonInstruction}
    `;
  } else {
    // Storyboard mode
    systemPrompt = `
      You are an expert film director and cinematographer. 
      Analyze the following script excerpt (and reference URL/Document if provided) and break it down into a sequence of exactly ${frameCount} key storyboard shots.
      For each shot, provide:
      1. 'shotType': The camera angle (e.g., Wide Shot, Close Up, Over the Shoulder).
      2. 'description': A brief narrative description of the action.
      3. 'visualPrompt': A highly detailed visual description optimized for an AI image generator. Include details about lighting, composition, mood, and subject appearance.
      
      Style Requirement: Ensure the visual descriptions strictly adhere to a "${style}" aesthetic.
      ${jsonInstruction}
    `;
  }

  // Construct the input prompt content
  let inputTextPart = "";
  if (script.trim()) {
    inputTextPart += `INPUT TEXT:\n${script}\n`;
  }
  if (url && url.trim()) {
    inputTextPart += `\nREFERENCE URL: ${url}\nPlease use the content from this URL to inform the content and visuals.\n`;
  }
  
  // If no text script provided but PDF is there, ensure we have some instruction
  if (!inputTextPart && pdfData) {
    inputTextPart = "Analyze the attached document and generate the visual plan based on its content.";
  }

  const userParts: any[] = [];
  if (inputTextPart) {
    userParts.push({ text: inputTextPart });
  }

  // Add PDF data if present
  if (pdfData) {
    userParts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: pdfData
      }
    });
  }

  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: [
      { role: "user", parts: [{ text: systemPrompt }] },
      { role: "user", parts: userParts }
    ],
    config: {
      // NOTE: responseMimeType and responseSchema cannot be used with tools.
      // We rely on the prompt to enforce JSON structure.
      // Enable Grounding Tools
      tools: [
        { googleSearch: {} },
        { urlContext: {} }
      ]
    }
  });

  let text = response.text;
  if (!text) throw new Error("No response from AI");
  
  // Clean up potential markdown
  text = text.replace(/```json\n?|```/g, "").trim();
  
  // Find array start/end if there's extra text
  const startIndex = text.indexOf('[');
  const endIndex = text.lastIndexOf(']');
  if (startIndex !== -1 && endIndex !== -1) {
    text = text.substring(startIndex, endIndex + 1);
  }
  
  try {
    return JSON.parse(text);
  } catch (e) {
    console.error("Failed to parse JSON response:", text);
    throw new Error("AI response was not valid JSON. Please try again.");
  }
};

/**
 * Generates an image for a single frame using Gemini 2.5 Flash Image.
 */
export const generateFrameImage = async (visualPrompt: string, aspectRatio: AspectRatio): Promise<string> => {
  const response = await ai.models.generateContent({
    model: IMAGE_MODEL,
    contents: [
      {
        parts: [{ text: visualPrompt }]
      }
    ],
    config: {
       imageConfig: {
         aspectRatio: aspectRatio
       }
    }
  });

  // Extract image from parts
  const parts = response.candidates?.[0]?.content?.parts;
  if (!parts) throw new Error("No content generated");

  for (const part of parts) {
    if (part.inlineData && part.inlineData.data) {
      return part.inlineData.data;
    }
  }

  throw new Error("No image data found in response");
};

/**
 * Edits an existing frame based on a text prompt using Gemini 2.5 Flash Image.
 */
export const editFrameImage = async (base64Image: string, editPrompt: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: IMAGE_MODEL,
    contents: {
      parts: [
        {
          text: editPrompt
        },
        {
          inlineData: {
            mimeType: "image/png", // Assuming PNG for simplicity, usually safe for output
            data: base64Image
          }
        }
      ]
    }
  });

  const parts = response.candidates?.[0]?.content?.parts;
  if (!parts) throw new Error("No content generated");

  for (const part of parts) {
    if (part.inlineData && part.inlineData.data) {
      return part.inlineData.data;
    }
  }

  throw new Error("No image data found in response");
};

/**
 * Generates a LinkedIn post based on the provided text.
 */
export const generateLinkedInPost = async (text: string): Promise<string> => {
  const prompt = `
    Write a Linkedin post based on the info below. 
    
    Instructions:
    1. Target Audience: Founders and Entrepreneurs
    2. First sentence should be hook driven
    3. Use short sentences, line by line
    4. Use emojis wisely
    5. CTA: read attached materials at the end
    6. DO NOT use markdown formatting (like **bold** or ## headers).
    7. For headlines and emphasis, use UPPERCASE LETTERS (e.g. "THE HEADLINE") instead of markdown asterisks.

    Style Reference (Do not copy content, only structure/tone):
    "CLAUDE OPUS 4.5 JUST BROKE THE RULES — literally.
    And it’s about to change how founders build AI-native products. ⚡️
    
    Let’s keep this tight. 👇
    
    🔥 THE “EFFORT” BUTTON IS THE REAL REVOLUTION
    High. Medium. Low.
    
    If you want the full breakdown...
    👉 Read the attached materials."

    INPUT INFO:
    ${text}
  `;

  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: [
      { role: "user", parts: [{ text: prompt }] }
    ]
  });

  return response.text || "Failed to generate post.";
};
