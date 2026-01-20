import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  ArrowLeftRight, 
  Download, 
  Upload,
  Trash2, 
  Moon, 
  Sun, 
  Languages, 
  Copy,
  ChevronRight,
  FileCode,
  FileInput
} from 'lucide-react';
import { DiffResult, DiffItem, Language } from './types';
import { compareYaml, exportFile, applyChange, applyChanges, revertChange, revertChanges } from './services/yamlUtils';
import { DiffViewer } from './components/DiffViewer';
import clsx from 'clsx';

// Placeholder content
const DEFAULT_LEFT = `version: 1.0.0
app:
  name: "MyApp"
  timeout: 5000
  features:
    - logging
    - metrics
server:
  port: 8080
  host: "localhost"`;

const DEFAULT_RIGHT = `version: 1.1.0
app:
  name: "MyApp-Pro"
  timeout: 10000
  features:
    - logging
    - metrics
    - tracing
  new_feature_flag: true
server:
  port: 9090
  host: "0.0.0.0"`;

const App: React.FC = () => {
  const [leftYaml, setLeftYaml] = useState(DEFAULT_LEFT);
  const [rightYaml, setRightYaml] = useState(DEFAULT_RIGHT);
  const [diffs, setDiffs] = useState<DiffResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<Language>('zh');
  const [darkMode, setDarkMode] = useState(false);
  
  // Drag states
  const [dragLeft, setDragLeft] = useState(false);
  const [dragRight, setDragRight] = useState(false);

  // Refs for file inputs
  const fileInputLeftRef = useRef<HTMLInputElement>(null);
  const fileInputRightRef = useRef<HTMLInputElement>(null);

  // Initialize theme
  useEffect(() => {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setDarkMode(true);
    }
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const handleCompare = useCallback(() => {
    setError(null);
    try {
      const result = compareYaml(leftYaml, rightYaml);
      setDiffs(result);
    } catch (e: any) {
      setError(e.message);
      setDiffs(null);
    }
  }, [leftYaml, rightYaml]);

  // Re-run comparison when content changes if diffs are already active
  useEffect(() => {
     if (diffs && diffs.length > 0) {
        try {
            const result = compareYaml(leftYaml, rightYaml);
            setDiffs(result);
        } catch (e) {
            // Ignore parse errors during typing until manual compare
        }
     }
  }, [leftYaml]); 
  
  useEffect(() => {
    if (diffs && diffs.length > 0) {
       try {
           const result = compareYaml(leftYaml, rightYaml);
           setDiffs(result);
       } catch (e) {
           // Ignore
       }
    }
 }, [rightYaml]);

  const handleExport = (content: string, prefix: string) => {
    exportFile(content, prefix);
  };

  const copyLeftToRight = () => {
    setRightYaml(leftYaml);
    setDiffs(null);
  };
  
  const copyRightToLeft = () => {
    setLeftYaml(rightYaml);
    setDiffs(null);
  };

  const t = {
    title: lang === 'zh' ? 'YAML/ENV 智能对比工具' : 'YAML/ENV Smart Diff',
    compare: lang === 'zh' ? '开始对比' : 'Compare',
    leftLabel: lang === 'zh' ? '原文件 (Source)' : 'Original (Source)',
    rightLabel: lang === 'zh' ? '新文件 (Target)' : 'New (Target)',
    export: lang === 'zh' ? '导出' : 'Export',
    upload: lang === 'zh' ? '上传' : 'Upload',
    clear: lang === 'zh' ? '清空' : 'Clear',
    copyAll: lang === 'zh' ? '覆盖全部' : 'Overwrite',
    dropZone: lang === 'zh' ? '拖拽文件以上传' : 'Drop file here',
    formatHint: lang === 'zh' ? '支持 YAML, JSON, ENV' : 'Supports YAML, JSON, ENV',
    diffResults: lang === 'zh' ? '对比结果' : 'Diff Results',
    changesCount: lang === 'zh' ? '处变更' : 'changes',
    errorLabel: lang === 'zh' ? '错误:' : 'Error:',
    applyError: lang === 'zh' ? '应用变更失败' : 'Failed to apply change',
    revertError: lang === 'zh' ? '拒绝变更失败' : 'Failed to reject change',
  };

  // Right to Left (Previously Accept)
  const handleCopyRightToLeft = (item: DiffItem) => {
    try {
      const newContent = applyChange(leftYaml, item);
      setLeftYaml(newContent);
    } catch (e: any) {
      setError(`${t.applyError}: ${e.message}`);
    }
  };

  const handleBatchCopyRightToLeft = (items: DiffItem[]) => {
    try {
      const newContent = applyChanges(leftYaml, items);
      setLeftYaml(newContent);
    } catch (e: any) {
      setError(`${t.applyError}: ${e.message}`);
    }
  };

  // Left to Right (Previously Reject/Revert)
  const handleCopyLeftToRight = (item: DiffItem) => {
    try {
      const newContent = revertChange(rightYaml, item);
      setRightYaml(newContent);
    } catch (e: any) {
      setError(`${t.revertError}: ${e.message}`);
    }
  };

  const handleBatchCopyLeftToRight = (items: DiffItem[]) => {
    try {
      const newContent = revertChanges(rightYaml, items);
      setRightYaml(newContent);
    } catch (e: any) {
      setError(`${t.revertError}: ${e.message}`);
    }
  };

  const processFile = (file: File, setYaml: (val: string) => void) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setYaml(event.target.result as string);
        setDiffs(null);
      }
    };
    reader.readAsText(file);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, setYaml: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (file) processFile(file, setYaml);
    e.target.value = '';
  };

  // Drag and Drop Handlers
  const handleDragEnter = (e: React.DragEvent, setDragState: (v: boolean) => void) => {
    e.preventDefault();
    e.stopPropagation();
    setDragState(true);
  };

  const handleDragLeave = (e: React.DragEvent, setDragState: (v: boolean) => void) => {
    e.preventDefault();
    e.stopPropagation();
    setDragState(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent, setYaml: (val: string) => void, setDragState: (v: boolean) => void) => {
    e.preventDefault();
    e.stopPropagation();
    setDragState(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0], setYaml);
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans selection:bg-indigo-100 selection:text-indigo-900 dark:selection:bg-indigo-900 dark:selection:text-indigo-100">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg text-white shadow-indigo-500/20 shadow-lg">
              <FileCode size={20} />
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
              {t.title}
            </h1>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setLang(l => l === 'en' ? 'zh' : 'en')}
              className="p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors"
              title="Switch Language"
            >
              <Languages size={18} />
            </button>
            <button 
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors"
              title="Toggle Theme"
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 space-y-6">
        
        {/* Editor Section */}
        <div className="grid md:grid-cols-2 gap-6">
          
          {/* Left Editor */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center text-sm font-medium text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                 <span>{t.leftLabel}</span>
                 <span className="text-xs px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700">Base</span>
              </div>
              <div className="flex gap-1">
                 <button onClick={copyRightToLeft} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-xs flex items-center gap-1" title="Copy from Right">
                    <Copy size={12} /> ←
                 </button>
                 <button onClick={() => fileInputLeftRef.current?.click()} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-xs flex items-center gap-1" title={t.upload}>
                    <Upload size={12} />
                 </button>
                 <input 
                    type="file" 
                    ref={fileInputLeftRef} 
                    className="hidden" 
                    accept=".yaml,.yml,.json,.env,*" 
                    onChange={(e) => handleFileUpload(e, setLeftYaml)} 
                 />
                 <button onClick={() => handleExport(leftYaml, 'source')} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-xs flex items-center gap-1">
                    <Download size={12} />
                 </button>
                 <button onClick={() => setLeftYaml('')} className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-600 rounded text-xs">
                    <Trash2 size={12} />
                 </button>
              </div>
            </div>
            
            {/* Left Drop Zone Container */}
            <div 
              className="relative group"
              onDragEnter={(e) => handleDragEnter(e, setDragLeft)}
              onDragLeave={(e) => handleDragLeave(e, setDragLeft)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, setLeftYaml, setDragLeft)}
            >
                <textarea 
                  value={leftYaml}
                  onChange={(e) => setLeftYaml(e.target.value)}
                  className="w-full h-[400px] p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none font-mono text-sm leading-6 shadow-sm transition-all"
                  spellCheck={false}
                  placeholder="# Paste Source YAML/ENV here or Drop file"
                />
                
                {/* Drag Overlay */}
                <div className={clsx(
                  "absolute inset-0 bg-indigo-50/90 dark:bg-indigo-900/80 backdrop-blur-sm rounded-xl border-2 border-dashed border-indigo-500 flex flex-col items-center justify-center text-indigo-600 dark:text-indigo-300 pointer-events-none transition-opacity duration-200",
                  dragLeft ? "opacity-100" : "opacity-0"
                )}>
                   <Upload size={48} className="mb-2 animate-bounce" />
                   <span className="font-semibold text-lg">{t.dropZone}</span>
                </div>
            </div>
          </div>

          {/* Right Editor */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center text-sm font-medium text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                 <span>{t.rightLabel}</span>
                 <span className="text-xs px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400">New</span>
              </div>
              <div className="flex gap-1">
                 <button onClick={copyLeftToRight} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-xs flex items-center gap-1" title="Copy from Left">
                    <Copy size={12} /> →
                 </button>
                 <button onClick={() => fileInputRightRef.current?.click()} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-xs flex items-center gap-1" title={t.upload}>
                    <Upload size={12} />
                 </button>
                 <input 
                    type="file" 
                    ref={fileInputRightRef} 
                    className="hidden" 
                    accept=".yaml,.yml,.json,.env,*" 
                    onChange={(e) => handleFileUpload(e, setRightYaml)} 
                 />
                 <button onClick={() => handleExport(rightYaml, 'target')} className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded text-xs flex items-center gap-1">
                    <Download size={12} />
                 </button>
                 <button onClick={() => setRightYaml('')} className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 hover:text-red-600 rounded text-xs">
                    <Trash2 size={12} />
                 </button>
              </div>
            </div>

             {/* Right Drop Zone Container */}
             <div 
              className="relative group"
              onDragEnter={(e) => handleDragEnter(e, setDragRight)}
              onDragLeave={(e) => handleDragLeave(e, setDragRight)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, setRightYaml, setDragRight)}
            >
                <textarea 
                  value={rightYaml}
                  onChange={(e) => setRightYaml(e.target.value)}
                  className="w-full h-[400px] p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none font-mono text-sm leading-6 shadow-sm transition-all"
                  spellCheck={false}
                  placeholder="# Paste Target YAML/ENV here or Drop file"
                />

                 {/* Drag Overlay */}
                 <div className={clsx(
                  "absolute inset-0 bg-indigo-50/90 dark:bg-indigo-900/80 backdrop-blur-sm rounded-xl border-2 border-dashed border-indigo-500 flex flex-col items-center justify-center text-indigo-600 dark:text-indigo-300 pointer-events-none transition-opacity duration-200",
                  dragRight ? "opacity-100" : "opacity-0"
                )}>
                   <Upload size={48} className="mb-2 animate-bounce" />
                   <span className="font-semibold text-lg">{t.dropZone}</span>
                </div>
            </div>
          </div>
        </div>

        {/* Main Action Bar - Moved to Bottom */}
        <div className="flex justify-center py-6 relative">
            <button 
               onClick={handleCompare}
               className="flex items-center gap-2 px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg hover:shadow-indigo-500/30 transition-all transform hover:scale-105 active:scale-95 font-medium text-lg z-10"
             >
               <ArrowLeftRight size={20} />
               {t.compare}
             </button>
             <div className="absolute right-0 top-1/2 -translate-y-1/2 text-xs text-slate-400 hidden md:block">
                {t.formatHint}
             </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 flex items-center gap-2">
            <div className="font-bold">{t.errorLabel}</div>
            {error}
          </div>
        )}

        {/* Results Section */}
        {diffs && (
          <div className="animate-fade-in space-y-6 pb-20">
             
             {/* Action Bar for Results */}
             <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <ChevronRight size={20} className="text-indigo-500" />
                  {t.diffResults}
                  <span className="text-sm font-normal text-slate-500 ml-2 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                    {diffs.length} {t.changesCount}
                  </span>
                </h2>
             </div>

            {/* Diff Viewer */}
            <DiffViewer 
              diffs={diffs} 
              lang={lang} 
              onCopyRightToLeft={handleCopyRightToLeft}
              onCopyRightToLeftBatch={handleBatchCopyRightToLeft}
              onCopyLeftToRight={handleCopyLeftToRight}
              onCopyLeftToRightBatch={handleBatchCopyLeftToRight}
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;