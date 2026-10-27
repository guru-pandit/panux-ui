export declare const MEASURED_EXTENSIONS: string[];
export declare function budgetKey(fileName: string): string;
export declare function isMeasuredFile(fileName: string): boolean;
export declare function listMeasuredFiles(distDir: string): string[];
export declare function budgetWithHeadroom(measuredBytes: number): number;
export declare function assertBudgetsComplete(
  fileNames: string[],
  budgets: Record<string, number>,
  options?: { extensions?: string[] },
): void;
