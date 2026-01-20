export interface DiffItem {
  path: string;
  type: 'added' | 'removed' | 'modified' | 'unchanged';
  oldValue?: any;
  newValue?: any;
}

export type DiffResult = DiffItem[];

export interface AppState {
  leftYaml: string;
  rightYaml: string;
  diffs: DiffResult | null;
  error: string | null;
  aiAnalysis: string | null;
  isAnalyzing: boolean;
}

export type Language = 'en' | 'zh';

export type FileFormat = 'yaml' | 'json' | 'env';

export interface YamlFile {
  filename: string;
  content: string;
}