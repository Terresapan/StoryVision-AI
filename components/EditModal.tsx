import React, { useState } from 'react';
import { StoryboardFrame } from '../types';
import { Button } from './Button';
import { X, Wand2, ArrowRight } from 'lucide-react';

interface EditModalProps {
  frame: StoryboardFrame;
  onClose: () => void;
  onGenerateEdit: (frameId: string, prompt: string) => Promise<void>;
}

export const EditModal: React.FC<EditModalProps> = ({ frame, onClose, onGenerateEdit }) => {
  const [prompt, setPrompt] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsSubmitting(true);
    await onGenerateEdit(frame.id, prompt);
    setIsSubmitting(false);
    setPrompt(''); // Clear prompt after submission (modal might stay open or close depending on UX preference, here we keep it open to see result)
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
      <div className="bg-[#18181b] border border-white/10 rounded-xl w-full max-w-4xl shadow-2xl shadow-purple-900/20 flex flex-col md:flex-row overflow-hidden max-h-[90vh]">
        
        {/* Image Preview Side */}
        <div className="md:w-1/2 bg-black flex items-center justify-center p-6 relative">
          {frame.imageData ? (
            <img 
              src={`data:image/png;base64,${frame.imageData}`} 
              alt={frame.description}
              className="max-w-full max-h-[60vh] object-contain rounded-lg shadow-lg border border-white/5"
            />
          ) : (
             <div className="text-gray-500">No image available</div>
          )}
          
          <div className="absolute top-4 left-4 bg-black/60 px-3 py-1 rounded text-xs text-white backdrop-blur border border-white/10">
            {frame.shotType}
          </div>
        </div>

        {/* Controls Side */}
        <div className="md:w-1/2 p-6 flex flex-col relative bg-[#18181b]">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
          >
            <X size={24} />
          </button>

          <h2 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
             <Wand2 size={20} className="text-fuchsia-500"/> Edit Frame
          </h2>
          <p className="text-gray-400 text-sm mb-6">
            Use natural language to modify this shot. The AI will regenerate the image based on your instructions while keeping the composition similar.
          </p>

          <div className="mb-6 bg-[#27272a] p-4 rounded-lg border border-white/5">
            <h3 className="text-xs font-semibold text-fuchsia-400 uppercase tracking-wider mb-2">Current Context</h3>
            <p className="text-gray-300 text-sm italic">"{frame.description}"</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-auto">
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Edit Instruction
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="E.g., 'Make it look like a vintage film', 'Add a cat in the foreground', 'Change the lighting to sunset'"
              className="w-full bg-[#0b0a10] border border-gray-700 rounded-lg p-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-fuchsia-500 focus:border-transparent resize-none h-32 mb-4"
              autoFocus
            />

            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="primary" 
                disabled={!prompt.trim() || isSubmitting}
                isLoading={isSubmitting}
                icon={<Wand2 size={16} />}
              >
                Generate Edit
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};