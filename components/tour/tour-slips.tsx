"use client";

import { createPortal } from "react-dom";
import dayjs from "dayjs";
import { staffLabel } from "@/components/common/user-avatar";
import { useMounted } from "@/hooks/use-mounted";
import { detailLabelEn, type TourGroup } from "@/components/tour/tour-data";
import { formatRupiah } from "@/lib/currency";
import type { DateRange } from "@/lib/date-presets";
import { tourBill, tourCommission } from "@/lib/tours";


/**
 * Phiếu tour tiếng Anh — mỗi KTV một trang. Ẩn trên màn hình, chỉ hiện khi in
 * (CSS `.tour-print` trong globals.css). Nút "Phiếu tour (PDF)" gọi window.print().
 */
export function TourSlips({ groups, range }: { groups: TourGroup[]; range: DateRange }) {
  const mounted = useMounted();
  if (!mounted) return null;
  // Trọn 1 tháng → "December 2026", còn lại → "01/12/2026 – 15/12/2026".
  const from = dayjs(range.from), to = dayjs(range.to);
  const period = from.date() === 1 && to.isSame(from.endOf("month"), "day") ? from.locale("en").format("MMMM YYYY")
    : from.isSame(to, "day") ? from.format("DD/MM/YYYY") : `${from.format("DD/MM/YYYY")} – ${to.format("DD/MM/YYYY")}`;
  const printed = dayjs().format("DD/MM/YYYY HH:mm");

  return createPortal(
    <div className="tour-print" lang="en">
      {groups.map((g) => (
        <section key={g.technician.id} className="tour-slip">
          <header className="tour-slip-head">
            <h1>TOUR SLIP</h1>
            <table className="tour-slip-meta">
              <tbody>
                <tr><th>Technician</th><td>{staffLabel(g.technician)}</td></tr>
                <tr><th>Period</th><td>{period}</td></tr>
                <tr><th>Printed</th><td>{printed}</td></tr>
              </tbody>
            </table>
          </header>

          <table className="tour-slip-table">
            <thead>
              <tr>
                <th>No.</th><th>Date</th><th>Customer</th><th>Service</th>
                <th className="num">Bill</th>
                <th className="num">Commission</th>
              </tr>
            </thead>
            <tbody>
              {[...g.rows].reverse().map((row, i) => (
                <tr key={row.id}>
                  <td>{i + 1}</td>
                  <td>{dayjs(row.tour_date).format("DD/MM/YYYY")}</td>
                  <td>{row.customer?.full_name ?? "—"}</td>
                  <td>{detailLabelEn(row) || "—"}</td>
                  <td className="num">{tourBill(row) == null ? "—" : formatRupiah(tourBill(row)!)}</td>
                  <td className="num">{formatRupiah(tourCommission(row))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4}>Total ({g.rows.length} tours)</td>
                <td className="num">{formatRupiah(g.bill)}</td>
                <td className="num">{formatRupiah(g.commission)}</td>
              </tr>
            </tfoot>
          </table>

          {g.missing ? (
            <p className="tour-slip-note">
              {g.missing} tour(s) have no bill yet.
            </p>
          ) : null}

          <div className="tour-slip-sign">
            <div><span>Technician</span><i />{g.technician.user_name}</div>
            <div><span>Approved by</span><i />Manager</div>
          </div>
        </section>
      ))}
    </div>,
    document.body,
  );
}
