import React, { useState, useEffect } from 'react';
import { DiffResult, DiffItem } from '../types';
import { PlusCircle, MinusCircle, AlertCircle, ArrowRight, ArrowLeft, Filter, CheckSquare, Square } from 'lucide-react';
import clsx from 'clsx';

interface DiffViewerProps {
  diffs: DiffResult | null;
  lang: 'en' | 'zh';
  onCopyRightToLeft: (item: DiffItem) => void;
  onCopyRightToLeftBatch: (items: DiffItem[]) => void;
  onCopyLeftToRight: (item: DiffItem) => void;
  onCopyLeftToRightBatch: (items: DiffItem[]) => void;
}

interface DiffRowProps {
  item: DiffItem;
  onCopyRightToLeft: (item: DiffItem) => void;
  onCopyLeftToRight: (item: DiffItem) => void;
  selected: boolean;
  onToggle: (path: string) => void;
  lang: 'en' | 'zh';
}

const DiffRow: React.FC<DiffRowProps> = ({ item, onCopyRightToLeft, onCopyLeftToRight, selected, onToggle, lang }) => {
  const { path, type, oldValue, newValue } = item;

  const formatValue = (val: any) => {
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  };

  return (
    <div className={clsx(
      "grid grid-cols-12 gap-2 p-3 text-sm border-b last:border-b-0 items-center font-mono group transition-colors",
      selected ? "bg-indigo-50/50 dark:bg-indigo-900/10" : "hover:bg-slate-50 dark:hover:bg-slate-700/30",
      !selected && type === 'added' && "bg-green-50/30 dark:bg-green-900/10 text-green-700 dark:text-green-300",
      !selected && type === 'removed' && "bg-red-50/30 dark:bg-red-900/10 text-red-700 dark:text-red-300",
      !selected && type === 'modified' && "bg-yellow-50/30 dark:bg-yellow-900/5 text-yellow-700 dark:text-yellow-300"
    )}>
      {/* Checkbox */}
      <div className="col-span-1 flex justify-center items-center">
        <button 
          onClick={() => onToggle(path)}
          className={clsx(
            "p-1 rounded transition-colors",
            selected ? "text-indigo-600 dark:text-indigo-400" : "text-slate-300 dark:text-slate-600 hover:text-slate-400"
          )}
        >
          {selected ? <CheckSquare size={18} /> : <Square size={18} />}
        </button>
      </div>

      {/* Type Icon */}
      <div className="col-span-1 flex justify-center text-slate-500 dark:text-slate-400">
        {type === 'added' && <PlusCircle size={16} className="text-green-600 dark:text-green-400" />}
        {type === 'removed' && <MinusCircle size={16} className="text-red-600 dark:text-red-400" />}
        {type === 'modified' && <AlertCircle size={16} className="text-yellow-600 dark:text-yellow-400" />}
      </div>
      
      {/* Path */}
      <div className="col-span-3 break-all font-semibold text-center flex justify-center items-center" title={path}>
        {path}
      </div>

      {/* Action Left: Copy Right to Left (<-) */}
      <div className="col-span-1 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={() => onCopyRightToLeft(item)}
          title={lang === 'zh' ? "应用到左侧 (<-)" : "Apply to Left (<-)"}
          className="p-1.5 rounded-full bg-white dark:bg-slate-700 shadow-sm border border-slate-200 dark:border-slate-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 hover:text-indigo-600 hover:border-indigo-200 transition-all transform hover:scale-110"
        >
          <ArrowLeft size={14} strokeWidth={2.5} />
        </button>
      </div>
      
      {/* Value Change */}
      <div className="col-span-5 flex items-center justify-center gap-2 break-all text-center">
        {type === 'removed' && (
           <span className="line-through opacity-70">{formatValue(oldValue)}</span>
        )}
        {type === 'added' && (
           <span>{formatValue(newValue)}</span>
        )}
        {type === 'modified' && (
          <>
            <span className="line-through opacity-60 text-xs">{formatValue(oldValue)}</span>
            <ArrowRight size={14} className="flex-shrink-0 opacity-50" />
            <span className="font-bold">{formatValue(newValue)}</span>
          </>
        )}
      </div>

      {/* Action Right: Copy Left to Right (->) */}
      <div className="col-span-1 flex justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={() => onCopyLeftToRight(item)}
          title={lang === 'zh' ? "复制到右侧 (->)" : "Copy to Right (->)"}
          className="p-1.5 rounded-full bg-white dark:bg-slate-700 shadow-sm border border-slate-200 dark:border-slate-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 hover:text-indigo-600 hover:border-indigo-200 transition-all transform hover:scale-110"
        >
          <ArrowRight size={14} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
};

type FilterType = 'all' | 'added' | 'removed' | 'modified';

export const DiffViewer: React.FC<DiffViewerProps> = ({ diffs, lang, onCopyRightToLeft, onCopyRightToLeftBatch, onCopyLeftToRight, onCopyLeftToRightBatch }) => {
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());

  // Clear selection when diffs reference changes
  useEffect(() => {
    setSelectedPaths(new Set());
  }, [diffs]);

  if (!diffs) return null;

  if (diffs.length === 0) {
    return (
      <div className="p-8 text-center text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
        {lang === 'zh' ? '没有发现差异。文件内容一致。' : 'No differences found. Files are identical.'}
      </div>
    );
  }

  const counts = {
    all: diffs.length,
    added: diffs.filter(d => d.type === 'added').length,
    removed: diffs.filter(d => d.type === 'removed').length,
    modified: diffs.filter(d => d.type === 'modified').length,
  };

  const filteredDiffs = diffs.filter(d => filter === 'all' || d.type === filter);

  const toggleSelect = (path: string) => {
    const next = new Set(selectedPaths);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    setSelectedPaths(next);
  };

  const toggleAll = () => {
    const allFilteredSelected = filteredDiffs.length > 0 && filteredDiffs.every(d => selectedPaths.has(d.path));
    const next = new Set(selectedPaths);
    
    if (allFilteredSelected) {
      filteredDiffs.forEach(d => next.delete(d.path));
    } else {
      filteredDiffs.forEach(d => next.add(d.path));
    }
    setSelectedPaths(next);
  };

  const handleBatchCopyRightToLeft = () => {
    const items = diffs.filter(d => selectedPaths.has(d.path));
    if (items.length > 0) {
      onCopyRightToLeftBatch(items);
    }
  };

  const handleBatchCopyLeftToRight = () => {
    const items = diffs.filter(d => selectedPaths.has(d.path));
    if (items.length > 0) {
      onCopyLeftToRightBatch(items);
    }
  };

  const getFilterButtonClass = (type: FilterType) => {
    const base = "px-3 py-1.5 rounded-lg text-sm font-medium border flex items-center gap-2 transition-all";
    const isActive = filter === type;

    if (!isActive) return `${base} bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-300`;

    switch (type) {
      case 'all': return `${base} bg-indigo-50 dark:bg-indigo-900/30 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/20`;
      case 'added': return `${base} bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 ring-1 ring-green-500/20`;
      case 'removed': return `${base} bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 ring-1 ring-red-500/20`;
      case 'modified': return `${base} bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800 text-yellow-700 dark:text-yellow-300 ring-1 ring-yellow-500/20`;
    }
  };

  const labels = {
    all: lang === 'zh' ? '全部' : 'All',
    added: lang === 'zh' ? '新增' : 'Added',
    removed: lang === 'zh' ? '删除' : 'Removed',
    modified: lang === 'zh' ? '修改' : 'Modified',
  };
  
  const text = {
    type: lang === 'zh' ? '类型' : 'Type',
    key: lang === 'zh' ? '键名' : 'Key',
    diff: lang === 'zh' ? '差异值' : 'Diff Value',
    selectAll: lang === 'zh' ? "全选/取消全选" : "Select All / Deselect All",
    noChanges: lang === 'zh' ? '此筛选条件下无差异' : 'No changes match this filter',
    filter: lang === 'zh' ? '筛选:' : 'Filter:',
    toLeft: lang === 'zh' ? '复制到左侧' : 'To Left',
    toRight: lang === 'zh' ? '复制到右侧' : 'To Right',
    batchToLeft: lang === 'zh' ? "将右侧变更应用到左侧" : "Copy changes from Right to Left",
    batchToRight: lang === 'zh' ? "将左侧内容同步到右侧" : "Copy content from Left to Right"
  };

  const isAllSelected = filteredDiffs.length > 0 && filteredDiffs.every(d => selectedPaths.has(d.path));
  const selectedCount = selectedPaths.size;

  return (
    <div className="space-y-4">
      {/* Filter and Batch Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
           <div className="text-sm text-slate-500 mr-2 flex items-center gap-1">
              <Filter size={16} />
              {text.filter}
           </div>
           {(['all', 'added', 'removed', 'modified'] as const).map(type => (
             <button
               key={type}
               onClick={() => setFilter(type)}
               className={getFilterButtonClass(type)}
             >
               {labels[type]}
               <span className={clsx(
                 "px-1.5 py-0.5 rounded text-xs font-bold",
                 filter === type 
                   ? "bg-white/50 dark:bg-black/20" 
                   : "bg-slate-100 dark:bg-slate-700 text-slate-500"
               )}>
                 {counts[type]}
               </span>
             </button>
           ))}
        </div>

        {selectedCount > 0 && (
          <div className="flex items-center gap-2">
             <button 
              onClick={handleBatchCopyRightToLeft}
              className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition-all animate-in fade-in slide-in-from-right-4 duration-300"
              title={text.batchToLeft}
            >
              <ArrowLeft size={16} />
              <span className="font-medium text-sm">
                {text.toLeft} ({selectedCount})
              </span>
            </button>
            <button 
              onClick={handleBatchCopyLeftToRight}
              className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition-all animate-in fade-in slide-in-from-right-4 duration-300"
              title={text.batchToRight}
            >
              <span className="font-medium text-sm">
                 {text.toRight} ({selectedCount})
              </span>
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Diff Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden shadow-sm">
        {/* Header - Fixed to use Grid to match rows and center text */}
        <div className="bg-slate-100 dark:bg-slate-900 px-4 py-2 border-b border-slate-200 dark:border-slate-700 grid grid-cols-12 gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider items-center text-center">
          <div className="col-span-1 flex justify-center">
             <button 
               onClick={toggleAll}
               className="p-1 text-slate-400 hover:text-indigo-600 transition-colors"
               title={text.selectAll}
             >
               {isAllSelected ? <CheckSquare size={18} className="text-indigo-600" /> : <Square size={18} />}
             </button>
          </div>
          <div className="col-span-1">{text.type}</div>
          <div className="col-span-3">{text.key}</div>
          <div className="col-span-1 text-transparent select-none">Ac</div>
          <div className="col-span-5">{text.diff}</div>
          <div className="col-span-1 text-transparent select-none">Ac</div>
        </div>
        
        <div className="overflow-y-auto max-h-[500px]">
          {filteredDiffs.length > 0 ? (
            filteredDiffs.map((diff, idx) => (
              <DiffRow 
                key={`${diff.path}-${diff.type}-${idx}`} 
                item={diff} 
                onCopyRightToLeft={onCopyRightToLeft}
                onCopyLeftToRight={onCopyLeftToRight}
                selected={selectedPaths.has(diff.path)}
                onToggle={toggleSelect}
                lang={lang} 
              />
            ))
          ) : (
             <div className="p-12 flex flex-col items-center justify-center text-slate-400 italic gap-2">
                <Filter size={24} className="opacity-20" />
                <span>{text.noChanges}</span>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};