import { DiffItem, DiffResult, FileFormat } from '../types';
import { parse, stringify, parseDocument } from 'yaml';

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
    .map(([key, val]) => {
        let v = String(val);
        if (v.includes(' ') && !v.startsWith('"') && !v.startsWith("'")) {
            v = `"${v}"`;
        }
        return `${key}=${v}`;
    })
    .join('\n');
};

const detectFormat = (content: string): FileFormat => {
  const trimmed = content.trim();
  if (trimmed.startsWith('{')) return 'json';
  try {
     const obj = parse(content);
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
    const obj = parse(content);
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
    return stringify(obj);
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

// --- Advanced Modification Logic (Preserves Comments/Layout) ---

const toPathArray = (pathStr: string): (string | number)[] => {
    return pathStr.split('.').map(p => {
        return /^\d+$/.test(p) ? parseInt(p, 10) : p;
    });
};

const applyYamlChanges = (content: string, diffs: DiffItem[], isRevert: boolean): string => {
    const doc = parseDocument(content);
    if (!doc.contents) {
        if (!isRevert) { 
            // Handle empty doc if needed, but usually parseDocument handles it
        }
    }

    for (const diff of diffs) {
        const path = toPathArray(diff.path);
        
        let shouldDelete = false;
        let valueToSet = undefined;

        if (!isRevert) {
            // Apply Right to Left
            if (diff.type === 'removed') {
                shouldDelete = true;
            } else {
                valueToSet = diff.newValue;
            }
        } else {
            // Revert (Left to Right)
            if (diff.type === 'added') {
                shouldDelete = true;
            } else {
                valueToSet = diff.oldValue;
            }
        }

        if (shouldDelete) {
            doc.deleteIn(path);
        } else {
            doc.setIn(path, valueToSet);
        }
    }
    return doc.toString();
};

const applyEnvChanges = (content: string, diffs: DiffItem[], isRevert: boolean): string => {
    let lines = content.split('\n');
    
    for (const diff of diffs) {
        const key = diff.path; // ENV keys are flat
        
        let shouldDelete = false;
        let valueToSet: any = undefined;

        if (!isRevert) {
            if (diff.type === 'removed') shouldDelete = true;
            else valueToSet = diff.newValue;
        } else {
            if (diff.type === 'added') shouldDelete = true;
            else valueToSet = diff.oldValue;
        }

        const keyRegex = new RegExp(`^(\\s*(?:export\\s+)?${key}\\s*=\\s*)(.*?)(\\s*(?:#.*)?)?$`);

        if (shouldDelete) {
            // Remove the line
            lines = lines.filter(line => !keyRegex.test(line));
        } else {
            // Format value: Quote if it has spaces
            let valStr = String(valueToSet);
            // Check if needs quoting
            if (valStr.includes(' ') && !valStr.startsWith('"') && !valStr.startsWith("'")) {
                valStr = `"${valStr.replace(/"/g, '\\"')}"`;
            }

            let found = false;
            lines = lines.map(line => {
                if (found) return line;
                const match = line.match(keyRegex);
                if (match) {
                    found = true;
                    const prefix = match[1];
                    const comment = match[3] || '';
                    return `${prefix}${valStr}${comment}`;
                }
                return line;
            });

            if (!found) {
                // Append
                lines.push(`${key}=${valStr}`);
            }
        }
    }
    
    return lines.join('\n');
};

const applyJsonChanges = (content: string, diffs: DiffItem[], isRevert: boolean): string => {
    let obj = content.trim() ? JSON.parse(content) : {};
    
    const setDeep = (obj: any, path: string[], value: any) => {
        let current = obj;
        for (let i = 0; i < path.length - 1; i++) {
            const part = path[i];
            if (!(part in current)) current[part] = {};
            current = current[part];
        }
        current[path[path.length - 1]] = value;
    };

    const deleteDeep = (obj: any, path: string[]) => {
        let current = obj;
        for (let i = 0; i < path.length - 1; i++) {
            const part = path[i];
            if (!(part in current)) return;
            current = current[part];
        }
        if (Array.isArray(current)) {
            const index = parseInt(path[path.length-1]);
            if (!isNaN(index) && current.length > index) current.splice(index, 1);
            else delete current[path[path.length - 1]];
        } else {
            delete current[path[path.length - 1]];
        }
    };

    // Clone to ensure we don't mutate input if it was cached (not case here)
    obj = JSON.parse(JSON.stringify(obj));

    for (const diff of diffs) {
        const path = diff.path.split('.'); 
        
        if (!isRevert) {
            if (diff.type === 'removed') deleteDeep(obj, path);
            else setDeep(obj, path, diff.newValue);
        } else {
            if (diff.type === 'added') deleteDeep(obj, path);
            else setDeep(obj, path, diff.oldValue);
        }
    }
    return JSON.stringify(obj, null, 2);
};

export const applyChange = (originalContent: string, diff: DiffItem): string => {
  return applyChanges(originalContent, [diff]);
};

export const applyChanges = (originalContent: string, diffs: DiffItem[]): string => {
    const format = detectFormat(originalContent);
    if (format === 'env') {
        return applyEnvChanges(originalContent, diffs, false);
    } else if (format === 'json') {
        return applyJsonChanges(originalContent, diffs, false);
    } else {
        return applyYamlChanges(originalContent, diffs, false);
    }
};

export const revertChange = (currentContent: string, diff: DiffItem): string => {
  return revertChanges(currentContent, [diff]);
};

export const revertChanges = (currentContent: string, diffs: DiffItem[]): string => {
    const format = detectFormat(currentContent);
    if (format === 'env') {
        return applyEnvChanges(currentContent, diffs, true);
    } else if (format === 'json') {
        return applyJsonChanges(currentContent, diffs, true);
    } else {
        return applyYamlChanges(currentContent, diffs, true);
    }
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
