import React from 'react';
import { StoryboardFrame } from '../types';
import { Edit2, RefreshCw, AlertCircle, Download } from 'lucide-react';

interface StoryboardCardProps {
  frame: StoryboardFrame;
  onEdit: (frame: StoryboardFrame) => void;
  onRegenerate: (frame: StoryboardFrame) => void;
}

export const StoryboardCard: React.FC<StoryboardCardProps> = ({ frame, onEdit, onRegenerate }) => {
  
  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!frame.imageData) return;

    const link = document.createElement('a');
    link.href = `data:image/png;base64,${frame.imageData}`;
    link.download = `storyvision-frame-${frame.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="group bg-[#18181b] rounded-xl overflow-hidden border border-white/5 hover:border-fuchsia-500/50 transition-all duration-300 hover:shadow-2xl hover:shadow-purple-900/20 flex flex-col h-full">
      {/* Image Container */}
      <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
        {frame.isLoading ? (
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-fuchsia-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-xs text-fuchsia-400 font-medium animate-pulse">Generating Shot...</span>
          </div>
        ) : frame.error ? (
          <div className="flex flex-col items-center gap-2 text-red-400 px-4 text-center">
            <AlertCircle size={24} />
            <span className="text-xs">{frame.error}</span>
            <button 
              onClick={() => onRegenerate(frame)}
              className="text-xs underline hover:text-red-300 mt-1"
            >
              Try Again
            </button>
          </div>
        ) : frame.imageData ? (
          <>
            <img 
              src={`data:image/png;base64,${frame.imageData}`} 
              alt={frame.description}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            {/* Overlay Actions */}
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-3 backdrop-blur-[2px]">
              <button 
                onClick={() => onEdit(frame)}
                className="bg-white text-black px-4 py-2 rounded-full font-medium text-sm flex items-center gap-2 hover:bg-fuchsia-50 transform hover:scale-105 transition-all shadow-lg"
              >
                <Edit2 size={14} className="text-purple-600"/> Edit
              </button>
              <button 
                onClick={() => onRegenerate(frame)}
                className="bg-black/50 text-white border border-white/30 px-3 py-2 rounded-full hover:bg-black/80 hover:text-fuchsia-400 hover:border-fuchsia-400/50 transition-all"
                title="Regenerate Original"
              >
                <RefreshCw size={14} />
              </button>
              <button 
                onClick={handleDownload}
                className="bg-black/50 text-white border border-white/30 px-3 py-2 rounded-full hover:bg-black/80 hover:text-fuchsia-400 hover:border-fuchsia-400/50 transition-all"
                title="Download Image"
              >
                <Download size={14} />
              </button>
            </div>
          </>
        ) : (
          <div className="text-gray-600 text-sm">Waiting for data...</div>
        )}
        
        {/* Shot Type Badge */}
        <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-md text-[10px] font-bold text-gray-200 px-2 py-1 rounded border border-white/10 uppercase tracking-wide group-hover:border-fuchsia-500/30 transition-colors">
          {frame.shotType}
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-grow bg-[#18181b]">
        <div className="flex justify-between items-start mb-2">
          <span className="text-xs font-mono text-fuchsia-400 opacity-80 tracking-widest">SHOT {frame.id}</span>
        </div>
        <p className="text-sm text-gray-300 leading-relaxed line-clamp-3 group-hover:line-clamp-none transition-all duration-300">
          {frame.description}
        </p>
      </div>
    </div>
  );
};