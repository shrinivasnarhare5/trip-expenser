export type ExpenseCategory =
  | 'stay'
  | 'food'
  | 'transport'
  | 'activity'
  | 'tickets'
  | 'other';

export type SplitMode = 'equal' | 'exact' | 'shares';

export interface Member {
  id: string;
  name: string;
  color: string;
}

export interface PayerShare {
  memberId: string;
  /** Amount in major currency units (e.g. INR), stored rounded to 2 decimals */
  amount: number;
  /** Optional expression entered by user, e.g. "443+200+200+150" */
  expression?: string;
}

export interface DepositInfo {
  amount: number;
  paidByMemberId: string;
  status: 'held' | 'returned';
  /** Member who received the refund (if different from paidByMemberId, affects settlement) */
  returnedToMemberId?: string;
  note?: string;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  dayLabel?: string;
  notes?: string;
  createdAt: string;
  /** One or more people who paid for this expense */
  payers: PayerShare[];
  splitMode: SplitMode;
  /** Member IDs included in the split (used for 'equal' and ordering) */
  participantIds: string[];
  /** Used when splitMode === 'exact': memberId -> exact amount */
  exactAmounts?: Record<string, number>;
  /** Used when splitMode === 'shares': memberId -> weight (e.g. 1, 2) */
  shares?: Record<string, number>;
  /** Optional refundable security deposit (like Scooty deposit) */
  deposit?: DepositInfo;
}

export interface SettlementTransfer {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  note?: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  currencySymbol: string;
  createdAt: string;
  members: Member[];
  expenses: Expense[];
  settlements: SettlementTransfer[];
  /**
   * Short share code (e.g. "GOA-K7P2QX") used to join/sync this trip on
   * other devices via Supabase. Undefined for local-only trips.
   * Treat it like a password: anyone with the code can edit the trip.
   */
  shareCode?: string;
  /** ISO timestamp of the last local edit; used for last-write-wins sync. */
  updatedAt?: string;
}

export interface MemberBalance {
  memberId: string;
  name: string;
  color: string;
  totalPaid: number;
  totalShare: number;
  /** Deposits paid out minus deposits returned directly to this member */
  depositAdjustment: number;
  /** Direct settlements paid minus direct settlements received */
  settlementAdjustment: number;
  /** Positive = gets money back; Negative = owes money */
  netBalance: number;
}

export interface SuggestedTransfer {
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toName: string;
  amount: number;
}

export interface CategorySummary {
  category: ExpenseCategory;
  label: string;
  total: number;
  count: number;
  percentage: number;
  color: string;
}
