import React, { useState } from 'react';
import { Button } from './Button';
import { X, Copy, Check, Linkedin, RefreshCw } from 'lucide-react';

interface LinkedInModalProps {
  content: string;
  isLoading: boolean;
  onClose: () => void;
  onRegenerate: () => void;
}

export const LinkedInModal: React.FC<LinkedInModalProps> = ({ 
  content, 
  isLoading, 
  onClose,
  onRegenerate 
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
      <div className="bg-[#18181b] border border-white/10 rounded-xl w-full max-w-2xl shadow-2xl shadow-purple-900/10 flex flex-col overflow-hidden max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 border-b border-white/5 flex items-center justify-between bg-[#0b0a10]">
          <div className="flex items-center gap-2 text-fuchsia-400">
            <Linkedin size={20} />
            <h2 className="font-bold text-gray-200">LinkedIn Post Generator</h2>
          </div>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-grow bg-[#18181b]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-48 gap-4 text-gray-400">
              <div className="w-8 h-8 border-4 border-fuchsia-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="animate-pulse text-fuchsia-400/80">Crafting viral hook...</p>
            </div>
          ) : (
            <div className="relative">
              <textarea
                readOnly
                value={content}
                className="w-full h-[400px] bg-[#0b0a10] border border-gray-700 rounded-lg p-4 text-gray-200 focus:outline-none focus:ring-1 focus:ring-fuchsia-500 resize-none font-sans leading-relaxed text-sm whitespace-pre-wrap"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/5 bg-[#0b0a10] flex justify-between items-center">
          <Button
            variant="ghost"
            onClick={onRegenerate}
            disabled={isLoading}
            className="text-gray-400 hover:text-white"
            icon={<RefreshCw size={14} />}
          >
            Regenerate
          </Button>
          
          <div className="flex gap-3">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button 
              variant="primary" 
              onClick={handleCopy}
              disabled={isLoading || !content}
              icon={copied ? <Check size={16} /> : <Copy size={16} />}
              className={copied ? "bg-green-600 hover:bg-green-700 border-none" : ""}
            >
              {copied ? "Copied!" : "Copy Post"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};