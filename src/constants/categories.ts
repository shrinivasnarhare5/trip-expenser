import { ExpenseCategory } from '../types/trip';

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  icon: string;
  color: string;
  bgColor: string;
}

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  {
    id: 'stay',
    label: 'Stay',
    icon: 'bed-outline',
    color: '#6366F1',
    bgColor: '#EEF2FF',
  },
  {
    id: 'food',
    label: 'Food & Drinks',
    icon: 'restaurant-outline',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
  },
  {
    id: 'transport',
    label: 'Transport',
    icon: 'car-sport-outline',
    color: '#0EA5E9',
    bgColor: '#E0F2FE',
  },
  {
    id: 'activity',
    label: 'Activity',
    icon: 'sparkles-outline',
    color: '#EC4899',
    bgColor: '#FCE7F3',
  },
  {
    id: 'tickets',
    label: 'Tickets',
    icon: 'ticket-outline',
    color: '#10B981',
    bgColor: '#D1FAE5',
  },
  {
    id: 'other',
    label: 'Other',
    icon: 'receipt-outline',
    color: '#64748B',
    bgColor: '#F1F5F9',
  },
];

export const CATEGORY_MAP: Record<ExpenseCategory, CategoryMeta> =
  EXPENSE_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat.id] = cat;
      return acc;
    },
    {} as Record<ExpenseCategory, CategoryMeta>
  );

export const MEMBER_COLORS = [
  '#2563EB', // Blue
  '#059669', // Emerald
  '#D97706', // Amber
  '#DC2626', // Red
  '#7C3AED', // Violet
  '#DB2777', // Pink
  '#0891B2', // Cyan
  '#4F46E5', // Indigo
  '#65A30D', // Lime
  '#EA580C', // Orange
];
