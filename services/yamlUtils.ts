import { DiffItem, DiffResult, FileFormat } from '../types';

// We access the global jsyaml object loaded via CDN
declare const jsyaml: any;

// --- ENV Parsing Logic ---
const parseEnv = (content: string): any => {
  const result: any = {};
  const lines = content.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    
    const idx = trimmed.indexOf('=');
    if (idx !== -1) {
      const key = trimmed.substring(0, idx).trim();
      let val = trimmed.substring(idx + 1).trim();
      // Remove quotes if present
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  }
  return result;
};

const dumpEnv = (obj: any): string => {
  return Object.entries(obj)
    .map(([key, val]) => `${key}=${String(val)}`)
    .join('\n');
};

const detectFormat = (content: string): FileFormat => {
  const trimmed = content.trim();
  if (trimmed.startsWith('{')) return 'json';
  try {
     const obj = jsyaml.load(content);
     if (typeof obj === 'string') {
        if (content.includes('=')) return 'env';
     }
     return 'yaml';
  } catch {
     return 'env';
  }
};

export const parseContent = (content: string): any => {
  try {
    const obj = jsyaml.load(content);
    if (typeof obj === 'string' && content.includes('\n') && content.includes('=')) {
        return parseEnv(content);
    }
    return obj;
  } catch (e) {
    try {
      return parseEnv(content);
    } catch (e2) {
      throw new Error("Could not parse content as YAML, JSON, or ENV");
    }
  }
};

export const formatContent = (obj: any, originalFormat: FileFormat = 'yaml'): string => {
  if (originalFormat === 'env') {
    return dumpEnv(obj);
  }
  if (originalFormat === 'json') {
    return JSON.stringify(obj, null, 2);
  }
  try {
    return jsyaml.dump(obj);
  } catch (e: any) {
    return String(obj);
  }
};

const isObject = (val: any) => val !== null && typeof val === 'object';

// Recursive function to generate flat diffs
const generateDiffs = (
  obj1: any,
  obj2: any,
  path: string = '',
  acc: DiffItem[] = []
): DiffItem[] => {
  if (obj1 === obj2) return acc;

  if (!isObject(obj1) || !isObject(obj2)) {
    acc.push({
      path: path,
      type: 'modified',
      oldValue: obj1,
      newValue: obj2,
    });
    return acc;
  }

  if (Array.isArray(obj1) && Array.isArray(obj2)) {
    if (JSON.stringify(obj1) !== JSON.stringify(obj2)) {
       acc.push({
        path: path,
        type: 'modified',
        oldValue: obj1,
        newValue: obj2,
      });
    }
    return acc;
  }

  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);
  const allKeys = new Set([...keys1, ...keys2]);

  allKeys.forEach((key) => {
    const newPath = path ? `${path}.${key}` : key;
    
    if (!keys1.includes(key)) {
      acc.push({ path: newPath, type: 'added', newValue: obj2[key] });
    } else if (!keys2.includes(key)) {
      acc.push({ path: newPath, type: 'removed', oldValue: obj1[key] });
    } else {
      generateDiffs(obj1[key], obj2[key], newPath, acc);
    }
  });

  return acc;
};

export const compareYaml = (yaml1: string, yaml2: string): DiffResult => {
  if (!yaml1 && !yaml2) return [];
  
  let obj1, obj2;
  
  try {
    obj1 = yaml1.trim() ? parseContent(yaml1) : {};
  } catch (e) {
    obj1 = null; 
  }

  try {
    obj2 = yaml2.trim() ? parseContent(yaml2) : {};
  } catch (e) {
    obj2 = null;
  }

  if (obj1 === null && obj2 === null) return [];

  if (obj1 === undefined || obj2 === undefined) {
      throw new Error("Invalid content format");
  }

  return generateDiffs(obj1, obj2);
};

// Helper to set value deep in object
const setDeep = (obj: any, path: string, value: any) => {
  const parts = path.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!(part in current)) {
      current[part] = {};
    }
    current = current[part];
  }
  current[parts[parts.length - 1]] = value;
};

// Helper to delete value deep in object
const deleteDeep = (obj: any, path: string) => {
  const parts = path.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!(part in current)) return; // Path doesn't exist
    current = current[part];
  }
  delete current[parts[parts.length - 1]];
};

// Applies changes from Source (Left) to Target (Right) logic? 
// No, current implementation is: Diff = (Right - Left).
// applyChange means "Make Left look like Right" for that item.
export const applyChange = (
  originalContent: string, 
  diff: DiffItem
): string => {
  return applyChanges(originalContent, [diff]);
};

export const applyChanges = (
  originalContent: string, 
  diffs: DiffItem[]
): string => {
  let obj = originalContent.trim() ? parseContent(originalContent) : {};
  const format = detectFormat(originalContent);
  
  // Clone to avoid mutation issues
  obj = JSON.parse(JSON.stringify(obj));

  diffs.forEach(diff => {
    if (diff.type === 'removed') {
      deleteDeep(obj, diff.path);
    } else {
      // For 'added' or 'modified'
      setDeep(obj, diff.path, diff.newValue);
    }
  });

  return formatContent(obj, format);
};

// New Function: Revert/Reject changes
// This takes the Right content and modifies it to match the Left content for the specific diff items.
export const revertChange = (
  currentContent: string, 
  diff: DiffItem
): string => {
  return revertChanges(currentContent, [diff]);
};

export const revertChanges = (
  currentContent: string, 
  diffs: DiffItem[]
): string => {
  let obj = currentContent.trim() ? parseContent(currentContent) : {};
  const format = detectFormat(currentContent);
  
  // Clone
  obj = JSON.parse(JSON.stringify(obj));

  diffs.forEach(diff => {
    if (diff.type === 'added') {
      // It was added in Right, so to revert, we remove it
      deleteDeep(obj, diff.path);
    } else if (diff.type === 'removed') {
      // It was removed in Right (exists in Left), so to revert, we add it back (oldValue)
      setDeep(obj, diff.path, diff.oldValue);
    } else if (diff.type === 'modified') {
      // It was modified in Right, so to revert, we set it back to oldValue
      setDeep(obj, diff.path, diff.oldValue);
    }
  });

  return formatContent(obj, format);
};

export const exportFile = (content: string, prefix: string) => {
  const format = detectFormat(content);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  
  link.href = url;
  link.download = `${prefix}_${timestamp}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};