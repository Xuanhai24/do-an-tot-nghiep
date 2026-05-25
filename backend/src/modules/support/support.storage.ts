import { db } from '../../config/db.js';

export type SupportRequestStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type SupportRequestRow = {
  id: bigint | number;
  fullName: string;
  email: string;
  phone: string;
  topic: string;
  orderCode: string | null;
  message: string;
  status: SupportRequestStatus;
  adminNote: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toTicketCode(id: bigint | number): string {
  const numeric = typeof id === 'bigint' ? id.toString() : String(id);
  return `SR-${numeric.padStart(6, '0')}`;
}

export async function ensureSupportRequestsTable(): Promise<void> {
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS support_requests (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      full_name VARCHAR(120) NOT NULL,
      email VARCHAR(190) NOT NULL,
      phone VARCHAR(25) NOT NULL,
      topic VARCHAR(80) NOT NULL,
      order_code VARCHAR(64) NULL,
      message TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'open',
      admin_note TEXT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      INDEX idx_support_requests_status (status),
      INDEX idx_support_requests_created_at (created_at),
      INDEX idx_support_requests_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}
