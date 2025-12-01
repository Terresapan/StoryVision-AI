
export interface StoryboardFrame {
  id: string;
  description: string;
  visualPrompt: string;
  shotType: string;
  imageData?: string; // Base64 string
  isLoading: boolean;
  error?: string;
}

export enum GeneratorStatus {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  GENERATING = 'GENERATING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR'
}

export interface EditRequest {
  frameId: string;
  prompt: string;
}

export type AppMode = 'storyboard' | 'infographic' | 'slide';

export type VisualStyle = 
  | 'Cinematic' 
  | '3D Render' 
  | 'Digital Art' 
  | 'Anime' 
  | 'Cyberpunk' 
  | 'Art Deco' 
  | 'Pastel Painting' 
  | 'Watercolor' 
  | 'Impressionism' 
  | 'Colored Sketch' 
  | 'Paper Cut';

export type AspectRatio = '16:9' | '9:16' | '1:1' | '3:4';