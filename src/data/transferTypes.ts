export type TransferOrderStatus = 'pending' | 'approved' | 'rejected';

export interface ManualTransferConfigDTO {
  bankName: string;
  accountHolder: string;
  iban: string;
  accountNumber: string;
  stcPay: string;
  instructions: string;
  updatedAt?: string;
}

export interface ManualTransferOrderDTO {
  id: string;
  userId: string;
  playerName: string;
  playerEmail: string;
  packageId: string;
  packageTitle: string;
  amountSar: number;
  givesGems: number;
  hasCargoShips: boolean;
  referenceNumber: string;
  senderName: string;
  proofNote: string;
  receiptUrl?: string;
  receiptSignedUrl?: string;
  status: TransferOrderStatus;
  reviewNote: string;
  reviewedBy: string;
  reviewedAt: string | null;
  creditedAt: string | null;
  createdAt: string;
}
