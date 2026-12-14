"use client";

import { addCustomerNote } from "@/app/(app)/customers/actions";
import { NotesDrawer } from "@/components/common/notes";
import { useCan } from "@/components/common/permissions";
import { SourceIcon } from "@/components/common/source-icon";
import type { StaffRef } from "@/components/common/user-avatar";
import { instagramUsername } from "@/lib/customer-options";
import { waNumber } from "@/lib/wa";
import type { AppointmentCustomer } from "@/types/appointment";
import type { CustomerNote } from "@/types/customer";

/**
 * Ô Nguồn (chỉ xem): icon nguồn + số WA nhận tin (WhatsApp) hoặc username IG (Instagram).
 * Khách có kênh thứ hai (`other_channel`, vd IG → WA) → 2 hàng, kênh nhắn trước ở trên.
 */
export function SourceCell({ customer: c }: {
  customer: Pick<AppointmentCustomer, "source" | "thread_link" | "instagram_username" | "other_channel">;
}) {
  const o = c.other_channel;
  const rows = [{ source: c.source, wa: waNumber(c.thread_link), ig: c.instagram_username }];
  if (o && o.source !== c.source) rows.push({ source: o.source, wa: waNumber(o.link), ig: instagramUsername(o.username) });
  return (
    <div className="flex flex-col gap-1">
      {rows.map((r) => (
        <div key={r.source ?? ""} className="flex items-center gap-1.5">
          <SourceIcon source={r.source} />
          {r.wa ? (
            <span className="tabular-nums">{r.wa}</span>
          ) : r.ig ? (
            <a href={`https://www.instagram.com/${r.ig}`} target="_blank" rel="noreferrer" className="truncate">
              {r.ig}
            </a>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** Ghi chú Telesales của 1 khách (customers.notes) trên drawer ghi chú dùng chung — chỉ thêm, không xoá. */
export function CustomerNotesDrawer({
  customer,
  staff,
  onClose,
}: {
  customer: { id: string; full_name: string; notes?: CustomerNote[] | null } | null;
  staff: StaffRef[];
  onClose: () => void;
}) {
  const canEdit = useCan()("customers.edit");
  return (
    <NotesDrawer
      open={customer !== null}
      notes={customer?.notes ?? []}
      staff={staff}
      onAdd={canEdit && customer ? (input) => addCustomerNote(customer.id, input) : undefined}
      onClose={onClose}
    />
  );
}
