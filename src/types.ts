/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface WorkItem {
  quantity: number;
  rate: number;
}

export interface TileWork {
  enabled: boolean;
  oldTiles: WorkItem;
  newTiles: WorkItem;
}

export interface WorkEntry {
  id: string;
  date: string;
  siteName: string;
  oldBricks: WorkItem;
  newBricks: WorkItem;
  tileWork: TileWork;
  expense: number;
  totalWorkValue: number;
  netProfit: number;
  createdAt: number;
}

export interface LedgerRecord {
  id: string;
  userId: string;
  date: string;
  krishan: number;
  labour: number;
  createdAt: number;
}

export interface LabourRecord {
  id: string;
  userId: string;
  date: string;
  name: string;
  amount: number;
  createdAt: number;
}

export interface SavedName {
  id: string;
  userId: string;
  name: string;
  createdAt: number;
}

export interface ScheduledDate {
  id: string;
  userId: string;
  date: string;
  label?: string;
}

export interface AppSettings {
  defaultOldBrickRate: number;
  defaultNewBrickRate: number;
  defaultOldTileRate: number;
  defaultNewTileRate: number;
}
