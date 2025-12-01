import React, { useState, useRef } from 'react';
import { analyzeScript, generateFrameImage, editFrameImage, generateLinkedInPost } from './services/geminiService';
import { extractTextFromFile } from './services/fileService';
import { StoryboardFrame, GeneratorStatus, AppMode, VisualStyle, AspectRatio } from './types';
import { StoryboardCard } from './components/StoryboardCard';
import { EditModal } from './components/EditModal';
import { LinkedInModal } from './components/LinkedInModal';
import { Button } from './components/Button';
import { Select } from './components/Select';
import { Clapperboard, Film, Sparkles, Download, Upload, FileText, AlertCircle, Linkedin, Link as LinkIcon, Trash2, RotateCcw } from 'lucide-react';
import { jsPDF } from 'jspdf';

const App: React.FC = () => {
  const [script, setScript] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [pdfContext, setPdfContext] = useState<{ name: string; data: string } | null>(null);
  
  const [frames, setFrames] = useState<StoryboardFrame[]>([]);
  const [status, setStatus] = useState<GeneratorStatus>(GeneratorStatus.IDLE);
  const [editingFrame, setEditingFrame] = useState<StoryboardFrame | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfContextInputRef = useRef<HTMLInputElement>(null);

  // Configuration State
  const [mode, setMode] = useState<AppMode>('infographic');
  const [style, setStyle] = useState<VisualStyle>('Colored Sketch');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('3:4');
  const [frameCount, setFrameCount] = useState<number>(6);
  const [isExporting, setIsExporting] = useState(false);

  // LinkedIn State
  const [showLinkedInModal, setShowLinkedInModal] = useState(false);
  const [linkedInContent, setLinkedInContent] = useState('');
  const [isGeneratingLinkedIn, setIsGeneratingLinkedIn] = useState(false);

  // Handle file text extraction (Client-side)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setStatus(GeneratorStatus.ANALYZING);
      const text = await extractTextFromFile(file);
      setScript(text);
      setStatus(GeneratorStatus.IDLE);
    } catch (error) {
      console.error("File upload error:", error);
      alert("Failed to read file. Please try a different file.");
      setStatus(GeneratorStatus.IDLE);
    }
  };

  // Handle PDF Context upload (Base64 for Model)
  const handlePdfContextUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert("Please upload a valid PDF file.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      // Remove data URL prefix to get raw base64
      const base64String = result.split(',')[1];
      setPdfContext({ name: file.name, data: base64String });
    };
    reader.readAsDataURL(file);
  };

  const removePdfContext = () => {
    setPdfContext(null);
    if (pdfContextInputRef.current) {
      pdfContextInputRef.current.value = '';
    }
  };

  const handleExportPdf = () => {
    const framesWithImages = frames.filter(f => f.imageData);
    
    if (framesWithImages.length === 0) {
      alert("No images generated yet to export.");
      return;
    }
    
    setIsExporting(true);

    try {
      const [w, h] = aspectRatio.split(':').map(Number);
      const ratio = w / h;
      
      const pdfWidth = 200; 
      const pdfHeight = pdfWidth / ratio;
      const orientation = pdfWidth > pdfHeight ? 'l' : 'p';

      const doc = new jsPDF({
        orientation,
        unit: 'mm',
        format: [pdfWidth, pdfHeight]
      });

      framesWithImages.forEach((frame, index) => {
        if (index > 0) {
          doc.addPage([pdfWidth, pdfHeight], orientation);
        }

        doc.addImage(
          `data:image/png;base64,${frame.imageData}`, 
          'PNG', 
          0, 
          0, 
          pdfWidth, 
          pdfHeight
        );
      });

      doc.save(`StoryVision-Carousel-${Date.now()}.pdf`);
    } catch (error) {
      console.error("PDF Export failed:", error);
      alert("Failed to export PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleGenerate = async () => {
    if (!script.trim() && !urlInput.trim() && !pdfContext) return;

    setStatus(GeneratorStatus.ANALYZING);
    setFrames([]);

    try {
      // Pass URL input and PDF context to analysis
      const shots = await analyzeScript(
        script, 
        mode, 
        style, 
        frameCount, 
        urlInput, 
        pdfContext?.data
      );
      
      const newFrames: StoryboardFrame[] = shots.map((shot, index) => ({
        id: (index + 1).toString().padStart(2, '0'),
        ...shot,
        isLoading: true,
      }));

      setFrames(newFrames);
      setStatus(GeneratorStatus.GENERATING);

      await processBatches(newFrames);

    } catch (error) {
      console.error("Analysis failed:", error);
      setStatus(GeneratorStatus.ERROR);
    }
  };

  const processBatches = async (allFrames: StoryboardFrame[]) => {
    const BATCH_SIZE = 6;
    
    for (let i = 0; i < allFrames.length; i += BATCH_SIZE) {
      const batch = allFrames.slice(i, i + BATCH_SIZE);
      await Promise.all(batch.map(frame => triggerImageGeneration(frame.id, frame.visualPrompt)));
    }
    
    setStatus(GeneratorStatus.COMPLETE);
  };

  const triggerImageGeneration = async (id: string, prompt: string) => {
    try {
      const base64Data = await generateFrameImage(prompt, aspectRatio);
      
      setFrames(prev => prev.map(f => {
        if (f.id === id) {
          return { ...f, isLoading: false, imageData: base64Data };
        }
        return f;
      }));
    } catch (error) {
      console.error(`Failed to generate frame ${id}:`, error);
      setFrames(prev => prev.map(f => {
        if (f.id === id) {
          return { ...f, isLoading: false, error: "Generation failed" };
        }
        return f;
      }));
    }
  };

  const handleEditGenerate = async (frameId: string, prompt: string) => {
    const frame = frames.find(f => f.id === frameId);
    if (!frame || !frame.imageData) return;

    setFrames(prev => prev.map(f => f.id === frameId ? { ...f, isLoading: true } : f));

    try {
      const newImageData = await editFrameImage(frame.imageData, prompt);
      
      setFrames(prev => prev.map(f => {
        if (f.id === frameId) {
          return { ...f, isLoading: false, imageData: newImageData };
        }
        return f;
      }));
    } catch (error) {
      console.error("Edit failed:", error);
      setFrames(prev => prev.map(f => f.id === frameId ? { ...f, isLoading: false, error: "Edit failed" } : f));
    }
  };

  const handleRegenerate = (frame: StoryboardFrame) => {
    setFrames(prev => prev.map(f => f.id === frame.id ? { ...f, isLoading: true, error: undefined } : f));
    triggerImageGeneration(frame.id, frame.visualPrompt);
  };

  const handleGenerateLinkedIn = async () => {
    if (!script.trim() && !urlInput.trim() && !pdfContext) return;
    
    setShowLinkedInModal(true);
    setIsGeneratingLinkedIn(true);
    
    try {
      let promptText = script;
      if (urlInput.trim()) {
        promptText += `\n\nContext URL: ${urlInput}`;
      }
      if (pdfContext) {
        promptText += `\n\n[PDF Document Attached: ${pdfContext.name}]`;
      }
      
      const post = await generateLinkedInPost(promptText);
      setLinkedInContent(post);
    } catch (error) {
      console.error("LinkedIn generation failed:", error);
      setLinkedInContent("Failed to generate LinkedIn post. Please try again.");
    } finally {
      setIsGeneratingLinkedIn(false);
    }
  };

  const resetProject = () => {
    // Reset Content State
    setScript('');
    setUrlInput('');
    setPdfContext(null);
    setFrames([]);
    setStatus(GeneratorStatus.IDLE);
    setEditingFrame(null);
    setLinkedInContent('');
    setShowLinkedInModal(false);
    
    // Reset Configuration to Defaults
    setMode('infographic');
    setStyle('Colored Sketch');
    setAspectRatio('3:4');
    setFrameCount(6);
    setIsExporting(false);
    setIsGeneratingLinkedIn(false);
    
    // Clear file inputs DOM elements
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (pdfContextInputRef.current) pdfContextInputRef.current.value = '';

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClear = () => {
    const hasContent = script.trim().length > 0 || 
                       urlInput.trim().length > 0 || 
                       pdfContext !== null || 
                       frames.length > 0;
    
    if (hasContent) {
      if (window.confirm("Start a new project? This will clear all current progress.")) {
        resetProject();
      }
    } else {
      resetProject();
    }
  };

  const completedFramesCount = frames.filter(f => !f.isLoading && f.imageData).length;
  
  return (
    <div className="min-h-screen bg-[#0b0a10] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-purple-900/20 via-gray-900/40 to-black text-gray-200 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0b0a10]/80 backdrop-blur-md border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-fuchsia-500 via-purple-500 to-indigo-500 rounded-lg flex items-center justify-center shadow-lg shadow-purple-500/20">
              <Film size={18} className="text-white" />
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-fuchsia-200 via-purple-200 to-indigo-200">
              StoryVision AI
            </h1>
          </div>
          <div className="flex items-center gap-3">
             {frames.length > 0 && (
               <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-gray-800/50 rounded-full border border-gray-700 mr-2">
                 <div className="w-2 h-2 rounded-full bg-fuchsia-500 animate-pulse"></div>
                 <span className="text-xs text-gray-400 font-medium">
                   {completedFramesCount} / {frames.length} Ready
                 </span>
               </div>
             )}

            <Button 
              type="button"
              variant="ghost" 
              onClick={handleClear}
              title="Start New Project"
              className="text-gray-400 hover:text-white"
              icon={<RotateCcw size={16} />}
            >
              <span className="hidden sm:inline">New</span>
            </Button>

            <div className="h-6 w-px bg-white/10 mx-1 hidden sm:block"></div>

            <Button 
              type="button"
              variant="secondary" 
              disabled={!script.trim() && !urlInput.trim() && !pdfContext}
              icon={<Linkedin size={16}/>}
              onClick={handleGenerateLinkedIn}
              title="Generate LinkedIn Post"
            >
              <span className="hidden sm:inline">LinkedIn Post</span>
            </Button>
            <Button 
              type="button"
              variant="secondary" 
              disabled={frames.length === 0 || isExporting}
              icon={<Download size={16}/>}
              isLoading={isExporting}
              onClick={handleExportPdf}
            >
              <span className="hidden sm:inline">Export PDF</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          
          {/* Input Section - Left */}
          <div className="lg:w-1/3 flex flex-col gap-6">
            
            {/* Main Input Card */}
            <div className="bg-[#18181b] rounded-xl p-6 border border-white/5 shadow-2xl shadow-black/50">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-fuchsia-400">
                  <Clapperboard size={20} />
                  <h2 className="font-semibold uppercase tracking-wider text-sm">Input & Config</h2>
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  className="hidden" 
                  accept=".txt,.pdf"
                  onChange={handleFileUpload}
                />
                <Button 
                  type="button"
                  variant="ghost" 
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs px-2 py-1 h-8 opacity-60 hover:opacity-100 hover:bg-white/5 hover:text-fuchsia-300"
                  icon={<Upload size={14} />}
                >
                  Text Extract
                </Button>
              </div>

              {/* Settings Grid */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <Select
                  label="Mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as AppMode)}
                  options={[
                    { value: 'storyboard', label: 'Storyboard' },
                    { value: 'infographic', label: 'Infographic' },
                    { value: 'slide', label: 'Slide Deck' },
                  ]}
                />
                <Select
                  label="Frame Count"
                  value={frameCount}
                  onChange={(e) => setFrameCount(Number(e.target.value))}
                  options={[
                    { value: '3', label: '3 Frames' },
                    { value: '6', label: '6 Frames' },
                    { value: '9', label: '9 Frames' },
                    { value: '12', label: '12 Frames' },
                  ]}
                />
                <Select
                  label="Aspect Ratio"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  options={[
                    { value: '16:9', label: '16:9 Landscape' },
                    { value: '9:16', label: '9:16 Portrait' },
                    { value: '3:4', label: '3:4 Portrait' },
                    { value: '1:1', label: '1:1 Square' },
                  ]}
                />
                <Select
                  label="Visual Style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as VisualStyle)}
                  options={[
                    { value: 'Cinematic', label: 'Cinematic (Default)' },
                    { value: '3D Render', label: '3D Render' },
                    { value: 'Digital Art', label: 'Digital Art' },
                    { value: 'Anime', label: 'Anime / Manga' },
                    { value: 'Cyberpunk', label: 'Cyberpunk' },
                    { value: 'Art Deco', label: 'Art Deco (Poster)' },
                    { value: 'Pastel Painting', label: 'Pastel Painting' },
                    { value: 'Watercolor', label: 'Watercolor' },
                    { value: 'Impressionism', label: 'Impressionism' },
                    { value: 'Colored Sketch', label: 'Colored Sketch' },
                    { value: 'Paper Cut', label: 'Paper Cut' },
                  ]}
                />
              </div>

              {/* URL Input */}
              <div className="mb-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
                    Reference URL (Optional)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com/article"
                      className="w-full bg-[#0b0a10] border border-gray-700 hover:border-fuchsia-500/50 rounded-lg pl-4 pr-10 py-2.5 text-sm text-gray-200 focus:outline-none focus:ring-2 focus:ring-fuchsia-500 focus:border-transparent transition-all placeholder-gray-600 shadow-sm"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                      <LinkIcon size={14} />
                    </div>
                  </div>
                </div>
              </div>

              {/* PDF Context Input */}
              <div className="mb-5">
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide block mb-1.5">
                  Document Context (PDF)
                </label>
                <input 
                  type="file" 
                  ref={pdfContextInputRef}
                  className="hidden" 
                  accept=".pdf"
                  onChange={handlePdfContextUpload}
                />
                {!pdfContext ? (
                  <button 
                    onClick={() => pdfContextInputRef.current?.click()}
                    className="w-full border border-dashed border-gray-700 hover:border-fuchsia-500 rounded-lg py-3 px-4 flex items-center justify-center gap-2 text-sm text-gray-400 hover:text-fuchsia-300 hover:bg-gray-800/30 transition-all group"
                  >
                    <Upload size={16} className="group-hover:scale-110 transition-transform"/>
                    <span>Upload PDF for Context</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between bg-fuchsia-900/10 border border-fuchsia-500/30 rounded-lg p-3">
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className="w-8 h-8 rounded bg-fuchsia-500/20 flex items-center justify-center text-fuchsia-400 flex-shrink-0">
                        <FileText size={18} />
                      </div>
                      <div className="flex flex-col overflow-hidden">
                        <span className="text-sm font-medium text-gray-200 truncate">{pdfContext.name}</span>
                        <span className="text-xs text-fuchsia-400">Document Attached</span>
                      </div>
                    </div>
                    <button 
                      onClick={removePdfContext}
                      className="p-1.5 hover:bg-red-500/20 text-gray-400 hover:text-red-400 rounded-full transition-colors"
                      title="Remove PDF"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>

              {/* Text Area */}
              <div className="relative">
                <textarea
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  placeholder={
                    mode === 'storyboard' 
                      ? "INT. COFFEE SHOP - DAY\n\nJANE sits by the window..." 
                      : mode === 'infographic'
                        ? "Enter the topic, data points, or 'Analyze the PDF'..."
                        : "Outline your presentation topic or ask to analyze the document..."
                  }
                  className="w-full h-40 bg-[#0b0a10] border border-gray-700 rounded-lg p-4 text-gray-200 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-fuchsia-500 focus:border-transparent resize-none text-sm leading-relaxed shadow-inner"
                />
                {script && (
                  <div className="absolute bottom-3 right-3 text-xs text-gray-500 bg-black/80 px-2 py-1 rounded">
                    {script.length} chars
                  </div>
                )}
              </div>

              <div className="mt-4">
                <Button 
                  type="button"
                  onClick={handleGenerate} 
                  isLoading={status === GeneratorStatus.ANALYZING || status === GeneratorStatus.GENERATING}
                  disabled={!script.trim() && !urlInput.trim() && !pdfContext}
                  className="w-full"
                  icon={<Sparkles size={18} />}
                >
                  {status === GeneratorStatus.ANALYZING ? 'Analyzing Document...' : 
                   status === GeneratorStatus.GENERATING ? 'Generating Images...' : 
                   'Generate Visuals'}
                </Button>
              </div>
            </div>

            {/* Tips Section */}
            <div className="bg-gradient-to-br from-fuchsia-900/10 via-purple-900/10 to-indigo-900/10 rounded-xl p-6 border border-fuchsia-500/10">
              <h3 className="text-fuchsia-400 font-medium mb-3 text-sm flex items-center gap-2">
                <AlertCircle size={14} /> Tips
              </h3>
              <ul className="text-xs text-gray-400 space-y-2 list-disc list-inside">
                <li>Use <strong>Google Search</strong> by typing "Search for [topic]".</li>
                <li>Upload a <strong>PDF Document</strong> for deep visual analysis.</li>
                <li>Select <strong>Slide Deck</strong> to generate presentation visuals.</li>
                <li>Leave the text box empty if you just want to visualize the PDF.</li>
              </ul>
            </div>
          </div>

          {/* Results Section - Right */}
          <div className="lg:w-2/3">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                {mode === 'storyboard' ? 'Shot Sequence' : mode === 'infographic' ? 'Visual Panels' : 'Presentation Slides'}
                {frames.length > 0 && (
                   <span className="text-sm font-normal text-gray-400 bg-[#18181b] px-2 py-0.5 rounded-md border border-white/10">
                     {frames.length} Frames
                   </span>
                )}
              </h2>
            </div>

            {frames.length === 0 ? (
              <div className="h-96 border-2 border-dashed border-gray-800 rounded-xl flex flex-col items-center justify-center text-gray-600 gap-4 bg-[#18181b]/30">
                <FileText size={48} className="opacity-20" />
                <div className="text-center">
                  <p className="font-medium text-gray-500">Ready to Visualize</p>
                  <p className="text-sm opacity-60 mt-1">Enter text, upload a PDF context, or paste a URL to begin.</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-12">
                {frames.map((frame) => (
                  <StoryboardCard 
                    key={frame.id} 
                    frame={frame} 
                    onEdit={setEditingFrame}
                    onRegenerate={handleRegenerate}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Modals */}
      {editingFrame && (
        <EditModal 
          frame={editingFrame} 
          onClose={() => setEditingFrame(null)} 
          onGenerateEdit={handleEditGenerate}
        />
      )}
      
      {showLinkedInModal && (
        <LinkedInModal 
          content={linkedInContent}
          isLoading={isGeneratingLinkedIn}
          onClose={() => setShowLinkedInModal(false)}
          onRegenerate={handleGenerateLinkedIn}
        />
      )}
    </div>
  );
};

export default App;