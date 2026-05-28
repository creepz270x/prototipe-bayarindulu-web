/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Participant = {
  id: string;
  name: string;
  avatar?: string;
  paymentMethod?: string;
  userId?: string; // Linked Firebase Auth UID
  userName?: string; // Linked Firebase Auth Display Name
  userEmail?: string; // Linked Firebase Auth Email
  isActive?: boolean;
  kickedAt?: string;
};

export type SplitMode = 'equally' | 'itemized';

export type BillItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  participants: string[]; // participant IDs
  paidBy: string; // participant ID
  isEachMode?: boolean;
};

export type ActivityStatus = 'running' | 'waiting' | 'completed';

export type PaymentProof = {
  participantId: string;
  imageUrl: string;
  timestamp: string;
  status: 'pending' | 'verified' | 'rejected';
};

export type Activity = {
  id: string;
  projectId: string;
  title: string;
  date: string;
  status: ActivityStatus;
  items: BillItem[];
  totalAmount: number;
  participantIds: string[];
  settledParticipantIds?: string[]; // IDs of participants who settled their debt for this activity
  paymentProofs?: PaymentProof[];
  receiptUrl?: string;
  creatorId?: string;
};

export type Project = {
  id: string;
  title: string;
  date: string;
  status: 'running' | 'completed';
  participants: Participant[];
  activities: Activity[];
  creatorId: string;
  participantIds: string[];
};


export type PaymentRecord = {
  id: string;
  activityId: string;
  fromId: string;
  toId: string;
  amount: number;
  date: string;
  status: 'pending' | 'verified' | 'rejected';
  proofImage?: string;
};

export type NotificationModel = {
  id: string;
  title: string;
  message: string;
  type: string;
  projectId: string;
  projectTitle: string;
  activityId?: string;
  activityTitle?: string;
  senderId: string;
  senderName: string;
  createdAt: string;
  isRead: boolean;
  userId: string;
};
